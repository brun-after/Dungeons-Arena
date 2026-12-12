// Os monstros comuns na cena 3D (12/12/2026). Continuam no atlas pré-renderizado (em tempo real, 60 na vista pesavam
// mais que a cena 2D inteira, D-221), mas o quadro do atlas não é mais desenhado pelo Pixi por cima de tudo: vira uma
// placa no mundo 3D, voltada para a câmera, nos pés da criatura, com profundidade (a parede da frente a cobre) e
// iluminada pelas mesmas luzes (o sol, a noite, a tocha), como o resto da cena. A imagem é a mesma do atlas (a fonte da
// textura do Pixi, enviada à GPU uma vez por folha); cada placa só muda o recorte.

import * as THREE from 'three';
import type { Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { COS_ELEVACAO } from './escala';

/** Quadros sem pedido até a placa ser solta. */
const ESQUECER_APOS = 45;
/** A placa vem um pouco para a frente (unidades, na direção da câmera): o pé não some no chão logo à frente dele. */
const PARA_A_CAMERA = 0.35;

export interface PedidoDaPlaca {
  textura: Texture;
  ancoraX: number;
  ancoraY: number;
  /** Os px do atlas por px de mundo (a escala da figura na cena 2D). */
  escala: number;
  /** A posição contínua (células) e a altura do voo (px de tela). */
  x: number;
  y: number;
  alturaPx: number;
  tinta: number;
  alfa: number;
}

interface Placa {
  malha: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  semPedido: number;
}

/** A imagem do Pixi como textura do three, uma por folha do atlas. */
function imagemDe(t: Texture): TexImageSource | null {
  const r: unknown = t.source.resource;
  return r instanceof HTMLImageElement || r instanceof HTMLCanvasElement || r instanceof ImageBitmap || (typeof OffscreenCanvas !== 'undefined' && r instanceof OffscreenCanvas) ? r : null;
}

export class Placas3d {
  private readonly placas = new Map<string, Placa>();
  private readonly folhas = new WeakMap<object, THREE.Texture>();
  private readonly geometria = new THREE.PlaneGeometry(1, 1);
  private readonly direita = new THREE.Vector3();
  private readonly cima = new THREE.Vector3();
  private readonly frente = new THREE.Vector3();

  constructor(
    private readonly cena: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly altura: (x: number, y: number) => number,
  ) {}

  private folha(t: Texture): THREE.Texture | null {
    const fonte = t.source as object;
    const pronta = this.folhas.get(fonte);
    if (pronta) return pronta;
    const imagem = imagemDe(t);
    if (!imagem) return null;
    const tex = new THREE.Texture(imagem as HTMLImageElement);
    // O ImageBitmap não vira na subida para a GPU (o flipY não vale para ele): o recorte conta de cima.
    tex.flipY = !(imagem instanceof ImageBitmap);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    this.folhas.set(fonte, tex);
    return tex;
  }

  /** Põe a criatura na cena 3D; false quando não dá (a imagem ainda não é legível): o Pixi continua desenhando. */
  pedir(id: string, p: PedidoDaPlaca): boolean {
    const folha = this.folha(p.textura);
    if (!folha) return false;
    let placa = this.placas.get(id);
    if (!placa) {
      const material = new THREE.MeshLambertMaterial({ map: folha.clone(), alphaTest: 0.5, side: THREE.DoubleSide });
      const malha = new THREE.Mesh(this.geometria, material);
      malha.castShadow = false;
      malha.receiveShadow = false;
      this.cena.add(malha);
      placa = { malha, semPedido: 0 };
      this.placas.set(id, placa);
    }
    placa.semPedido = 0;
    const m = placa.malha.material;
    const mapa = m.map as THREE.Texture;
    if (mapa.source !== folha.source) {
      mapa.dispose();
      m.map = folha.clone();
    }
    const map = m.map as THREE.Texture;
    // O recorte do quadro na folha: virada na subida (o v conta de baixo) ou não (o ImageBitmap, o v conta de cima).
    const { x, y, width: w, height: h } = p.textura.frame;
    const largura = p.textura.source.width || 1;
    const alturaFolha = p.textura.source.height || 1;
    if (map.flipY) {
      map.repeat.set(w / largura, h / alturaFolha);
      map.offset.set(x / largura, 1 - (y + h) / alturaFolha);
    } else {
      map.repeat.set(w / largura, -h / alturaFolha);
      map.offset.set(x / largura, (y + h) / alturaFolha);
    }
    m.color.setHex(p.tinta);
    const translucida = p.alfa < 0.98;
    if (m.transparent !== translucida) {
      m.transparent = translucida;
      m.depthWrite = !translucida;
      m.alphaTest = translucida ? 0.05 : 0.5;
      m.needsUpdate = true;
    }
    m.opacity = p.alfa;
    placa.malha.visible = p.alfa > 0.02;
    // Voltada para a câmera, com o ponto de âncora nos pés.
    const wUn = (w * p.escala) / CELULA_PX;
    const hUn = (h * p.escala) / CELULA_PX;
    // Os eixos da câmera pela orientação dela (fixa na vista iso; a matriz do mundo só é refeita no desenho).
    this.direita.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.cima.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.frente.set(0, 0, 1).applyQuaternion(this.camera.quaternion);
    const malha = placa.malha;
    malha.quaternion.copy(this.camera.quaternion);
    malha.scale.set(wUn, hUn, 1);
    malha.position
      .set(p.x + 0.5, this.altura(p.x, p.y) + p.alturaPx / (CELULA_PX * COS_ELEVACAO), p.y + 0.5)
      .addScaledVector(this.direita, (0.5 - p.ancoraX) * wUn)
      .addScaledVector(this.cima, (p.ancoraY - 0.5) * hUn)
      .addScaledVector(this.frente, PARA_A_CAMERA);
    return true;
  }

  /** Antes do desenho: esconde as placas não pedidas neste quadro e solta as que sumiram há tempo. */
  antesDoQuadro(): void {
    for (const [id, p] of this.placas) {
      p.semPedido++;
      if (p.semPedido > 1) p.malha.visible = false;
      if (p.semPedido > ESQUECER_APOS) {
        this.cena.remove(p.malha);
        p.malha.material.map?.dispose();
        p.malha.material.dispose();
        this.placas.delete(id);
      }
    }
  }

  contagem(): number {
    let n = 0;
    for (const p of this.placas.values()) if (p.malha.visible) n++;
    return n;
  }

  destruir(): void {
    for (const p of this.placas.values()) {
      this.cena.remove(p.malha);
      p.malha.material.map?.dispose();
      p.malha.material.dispose();
    }
    this.placas.clear();
    this.geometria.dispose();
  }
}
