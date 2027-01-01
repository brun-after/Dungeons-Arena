// Monstros comuns usam placas voltadas para a câmera, com profundidade e iluminação do mundo 3D.
// Na medição com 60 monstros (D-221), os modelos em tempo real pesavam mais que a cena 2D inteira.
// As placas compartilham recortes na GPU para não transferir o atlas inteiro a cada nova espécie.

import * as THREE from 'three';
import type { Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { COS_ELEVACAO } from './escala';

/** Quadros sem pedido até a placa ser solta. */
const ESQUECER_APOS = 45;
/** Cerca de 24 MiB em RGBA, fora mipmaps. Os quadros em uso sempre têm prioridade. */
const LIMITE_PIXELS = 6 * 1024 * 1024;
/** A placa vem um pouco para a frente (unidades, na direção da câmera): o pé não some no chão logo à frente dele. */
const PARA_A_CAMERA = 0.35;

export interface PedidoDaPlaca {
  trevas?: boolean;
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
  x: number;
  y: number;
}

interface Recorte {
  mapa: THREE.CanvasTexture;
  pixels: number;
  ultimoUso: number;
}

function imagemDe(t: Texture): CanvasImageSource | null {
  const r: unknown = t.source.resource;
  return r instanceof HTMLImageElement || r instanceof HTMLCanvasElement || r instanceof ImageBitmap || (typeof OffscreenCanvas !== 'undefined' && r instanceof OffscreenCanvas) ? r : null;
}

export class Placas3d {
  private readonly placas = new Map<string, Placa>();
  private readonly recortes = new Map<Texture | symbol, Recorte>();
  private readonly contornos = new WeakMap<Texture, symbol>();
  private pixels = 0;
  private quadro = 0;
  private readonly geometria = new THREE.PlaneGeometry(1, 1);
  private readonly direita = new THREE.Vector3();
  private readonly cima = new THREE.Vector3();
  private readonly frente = new THREE.Vector3();
  /** A orientação da câmera de que saíram os três eixos (27/12/2026, D-257: a mesma para todas as placas do quadro). */
  private readonly giro = new THREE.Quaternion(0, 0, 0, 0);

  constructor(
    private readonly cena: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly altura: (x: number, y: number) => number,
  ) {}

  private mapaDoQuadro(t: Texture, trevas = false): THREE.CanvasTexture | null {
    // O catálogo devolve a mesma Texture para a espécie, direção e coluna da animação.
    // A mesma pose pode aparecer com e sem contorno no mesmo quadro.
    let chave: Texture | symbol = t;
    if (trevas) {
      const contorno = this.contornos.get(t);
      chave = contorno ?? Symbol();
      if (!contorno) this.contornos.set(t, chave);
    }
    const pronto = this.recortes.get(chave);
    if (pronto) {
      if (pronto.ultimoUso !== this.quadro) {
        pronto.ultimoUso = this.quadro;
        this.recortes.delete(chave);
        this.recortes.set(chave, pronto);
      }
      return pronto.mapa;
    }
    const imagem = imagemDe(t);
    if (!imagem) return null;
    const { x, y, width, height } = t.frame;
    const r = t.source.resolution;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * r);
    canvas.height = Math.round(height * r);
    const { width: w, height: h } = canvas;
    // Um canvas na CPU evita que o Chrome suba o atlas inteiro para fazer o recorte.
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g || !w || !h) return null;
    if (trevas) {
      // Dilata o alfa uma vez por recorte. A tinta nunca altera o atlas nem a placa de outro jogador.
      const camada = document.createElement('canvas');
      camada.width = w;
      camada.height = h;
      const tinta = camada.getContext('2d', { willReadFrequently: true });
      if (tinta) for (const [raio, cor] of [[0.04, '#763ac1'], [0.026, '#160922']] as const) {
        tinta.globalCompositeOperation = 'source-over';
        tinta.clearRect(0, 0, w, h);
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          tinta.drawImage(imagem, x * r, y * r, w, h, Math.cos(a) * h * raio, Math.sin(a) * h * raio, w, h);
        }
        tinta.globalCompositeOperation = 'source-in';
        tinta.fillStyle = cor;
        tinta.fillRect(0, 0, w, h);
        g.drawImage(camada, 0, 0);
      }
    }
    g.drawImage(imagem, x * r, y * r, w, h, 0, 0, w, h);
    const mapa = new THREE.CanvasTexture(canvas);
    mapa.colorSpace = THREE.SRGBColorSpace;
    this.recortes.set(chave, { mapa, pixels: w * h, ultimoUso: this.quadro });
    this.pixels += w * h;
    return mapa;
  }

  private acertarEixos(): void {
    this.giro.copy(this.camera.quaternion);
    this.direita.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.cima.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.frente.set(0, 0, 1).applyQuaternion(this.camera.quaternion);
  }

  /** Põe a criatura na cena 3D; false quando não dá (a imagem ainda não é legível): o Pixi continua desenhando. */
  pedir(id: string, p: PedidoDaPlaca): boolean {
    const mapa = this.mapaDoQuadro(p.textura, p.trevas);
    if (!mapa) return false;
    let placa = this.placas.get(id);
    if (!placa) {
      // 28/12/2026 (D-258): a placa olha sempre para a câmera, então o avesso nunca aparece: translúcida, um desenho basta.
      const material = new THREE.MeshLambertMaterial({ map: mapa, alphaTest: 0.5, side: THREE.DoubleSide, forceSinglePass: true });
      const malha = new THREE.Mesh(this.geometria, material);
      malha.castShadow = false;
      malha.receiveShadow = false;
      this.cena.add(malha);
      placa = { malha, semPedido: 0, x: p.x, y: p.y };
      this.placas.set(id, placa);
    }
    Object.assign(placa, { semPedido: 0, x: p.x, y: p.y });
    const m = placa.malha.material;
    m.map = mapa;
    const { width: w, height: h } = p.textura.frame;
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
    if (!this.giro.equals(this.camera.quaternion)) this.acertarEixos();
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

  /** 27/12/2026 (D-255): onde a criatura à vista está (células), no lugar já interpolado. */
  pes(id: string): { x: number; y: number } | undefined {
    const p = this.placas.get(id);
    return p?.malha.visible && p.semPedido <= 1 ? { x: p.x, y: p.y } : undefined;
  }

  /** Antes do desenho: esconde as placas não pedidas neste quadro e solta as que sumiram há tempo. */
  antesDoQuadro(): void {
    for (const [id, p] of this.placas) {
      p.semPedido++;
      if (p.semPedido === 2) {
        p.malha.visible = false;
        p.malha.material.map = null;
      }
      if (p.semPedido > ESQUECER_APOS) {
        this.cena.remove(p.malha);
        p.malha.material.dispose();
        this.placas.delete(id);
      }
    }
    // Do menos ao mais recente. Nunca descarte um recorte que o próximo desenho precisa.
    for (const [textura, recorte] of this.recortes) {
      const idade = this.quadro - recorte.ultimoUso;
      if (!idade || (this.pixels <= LIMITE_PIXELS && idade <= ESQUECER_APOS)) break;
      this.recortes.delete(textura);
      this.pixels -= recorte.pixels;
      recorte.mapa.dispose();
    }
    this.quadro++;
  }

  contagem(): number {
    let n = 0;
    for (const p of this.placas.values()) if (p.malha.visible) n++;
    return n;
  }

  destruir(): void {
    for (const p of this.placas.values()) {
      this.cena.remove(p.malha);
      p.malha.material.dispose();
    }
    this.placas.clear();
    for (const recorte of this.recortes.values()) recorte.mapa.dispose();
    this.recortes.clear();
    this.pixels = 0;
    this.geometria.dispose();
  }
}
