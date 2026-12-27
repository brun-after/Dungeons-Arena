// A aura da arma em voo (26/12/2026, D-251). Na mão do Arqueiro, a espada, a lança, o machado, as garras e o cajado seguem
// empunhados, e o que voa é a forma de luz da mesma peça que está na mão: a ponta vai na frente, no rumo do alvo, e a face
// fica virada para quem olha. Cada peça vira uma malha só (um lote por desenho), com o eco dela atrás. O programa é um para
// todas e é preparado com os outros da cena (programas3d.ts).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EstadoJogo, Projetil } from '../../core/estado';
import armas from '../../data/armas.json';
import { armaPorBasico } from '../../data/basicos-do-arsenal';
import { comprimentoDaAura, CORES_DO_ARSENAL, viradaDaAura } from '../arqueiro/arsenal';
import { ALTURA_DO_VOO } from '../arqueiro/base';
import { ARMAS_3D, Kit } from '../vivos/armas3d';
import { direcaoDaCamera } from './escala';

/** Quantas auras do mesmo desenho cabem no ar (o corpo e os ecos). */
const NO_LOTE = 96;
/** O corpo e o que ele deixa atrás: a distância (células) e a força de cada cópia. */
const COPIAS: readonly (readonly [number, number, number])[] = [[0, 1, 1], [0.2, 0.42, 0.97], [0.42, 0.2, 0.92]];
/** Quanto a ponta passa do ponto do projétil, em células. */
const ALEM = 0.16;

export function materialDaAura(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTempo: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vFace; varying vec3 vTinta; varying float vEixo;
      void main() {
        vec4 lugar = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          lugar = instanceMatrix * lugar;
          n = mat3(instanceMatrix) * n;
        #endif
        vTinta = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vTinta = instanceColor;
        #endif
        vFace = normalize(normalMatrix * n);
        vEixo = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * lugar;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      varying vec3 vFace; varying vec3 vTinta; varying float vEixo;
      void main() {
        // A beira acende e o miolo deixa ver através; ondas de luz correm do cabo para a ponta, que é a parte mais viva.
        float beira = pow(1.0 - abs(normalize(vFace).z), 1.4);
        float onda = 0.5 + 0.5 * sin(vEixo * 15.0 - uTempo * 19.0);
        float ponta = smoothstep(-1.0, 0.0, vEixo);
        float forca = 0.42 + 0.95 * beira + 0.34 * onda * ponta;
        float quente = clamp(beira * 0.55 + ponta * ponta * 0.4 + onda * ponta * 0.18, 0.0, 0.9);
        float peso = max(vTinta.r, max(vTinta.g, vTinta.b));
        vec3 cor = mix(vTinta, vec3(peso), quente) * forca * (0.35 + 0.65 * ponta);
        gl_FragColor = vec4(cor, clamp(0.5 * peso * (0.4 + 0.6 * ponta), 0.0, 0.8));
        #include <colorspace_fragment>
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true,
  });
}

/** A peça da mão numa malha só, no espaço dela (26/12/2026, D-254: a lâmina tomada do Guerreiro também sai daqui). */
export function pecaInteira(arma: THREE.Object3D): THREE.BufferGeometry | null {
  arma.updateMatrixWorld(true);
  const inverso = arma.matrixWorld.clone().invert(), partes: THREE.BufferGeometry[] = [];
  arma.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || !o.visible) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.hasAttribute('position')) return;
    const solta = g.index ? g.toNonIndexed() : g.clone();
    for (const nome of Object.keys(solta.attributes)) if (nome !== 'position' && nome !== 'normal') solta.deleteAttribute(nome);
    solta.morphAttributes = {};
    if (!solta.hasAttribute('normal')) solta.computeVertexNormals();
    solta.clearGroups();
    solta.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverso, o.matrixWorld));
    partes.push(solta);
  });
  const g = partes.length ? (mergeGeometries(partes, false) as THREE.BufferGeometry | null) : null;
  for (const p of partes) p.dispose();
  return g;
}

/** A mesma peça deitada no eixo do voo: a ponta na origem e o cabo para trás (-y), com um metro. */
function formaDe(arma: THREE.Object3D, virada: number): THREE.BufferGeometry | null {
  const g = pecaInteira(arma);
  if (!g) return null;
  g.rotateZ(virada);
  // A ponta é o ponto mais à frente: é ela que anda na linha do tiro.
  const pos = g.getAttribute('position');
  let topo = -Infinity, base = Infinity, x = 0, z = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > topo) { topo = y; x = pos.getX(i); z = pos.getZ(i); }
    if (y < base) base = y;
  }
  const comprimento = topo - base;
  if (!(comprimento > 1e-3)) { g.dispose(); return null; }
  g.translate(-x, -topo, -z);
  g.scale(1 / comprimento, 1 / comprimento, 1 / comprimento);
  return g;
}

interface Lote { malha: THREE.InstancedMesh; n: number }

/** Quem sabe qual peça está na mão de quem (vivos3d.ts): a chave do desenho e o objeto. */
export type ArmaNaMao = (id: string, esquerda: boolean) => { chave: string; objeto: THREE.Object3D } | null;

export class AurasDeArma3d {
  private readonly material = materialDaAura();
  private readonly lotes = new Map<string, Lote>();
  /** O desenho de cada aura fica com ela até o fim do voo, mesmo que o dono troque de arma. */
  private readonly emVoo = new Map<number, Lote>();
  private readonly matriz = new THREE.Matrix4();
  private readonly cor = new THREE.Color();
  private readonly frente = new THREE.Vector3();
  private readonly lado = new THREE.Vector3();
  private readonly face = new THREE.Vector3();

  constructor(private readonly cena: THREE.Scene, private readonly altura: (x: number, y: number) => number, private readonly naMao: ArmaNaMao) {}

  private lote(chave: string, id: string, peca: () => THREE.Object3D | null): Lote | null {
    const pronto = this.lotes.get(chave);
    if (pronto) return pronto;
    const objeto = peca(), g = objeto && formaDe(objeto, viradaDaAura(id));
    if (!g) return null;
    const malha = new THREE.InstancedMesh(g, this.material, NO_LOTE);
    malha.name = 'aura-da-arma';
    malha.setColorAt(0, this.cor.set(0xffffff));
    malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    malha.frustumCulled = false;
    malha.renderOrder = 6;
    malha.count = 0;
    malha.visible = false;
    this.cena.add(malha);
    const lote = { malha, n: 0 };
    this.lotes.set(chave, lote);
    return lote;
  }

  private loteDe(estado: EstadoJogo, p: Projetil, id: string): Lote | null {
    const dono = estado.entidades.find((e) => e.id === p.donoId), mao = this.naMao(p.donoId, !!dono && dono.ataqueBasico !== p.habilidadeId);
    if (mao) return this.lote(`${id}/${mao.chave}`, id, () => mao.objeto);
    // Sem o corpo à vista (ele atira de fora da tela), a peça simples do mesmo desenho.
    return this.lote(id, id, () => {
      const dados: { modelo?: string } | undefined = (armas.armas as Readonly<Record<string, { modelo?: string }>>)[id];
      const construir = ARMAS_3D[dados?.modelo ?? id];
      if (!construir) return null;
      const k = new Kit(0, 0x888888);
      construir(k);
      return k.g;
    });
  }

  quadro(estado: EstadoJogo, tempoMs: number, simples: boolean, naVista: (p: Projetil) => boolean): void {
    for (const l of this.lotes.values()) l.n = 0;
    const vistos = new Set<number>(), camera = direcaoDaCamera();
    for (const p of estado.projeteis) {
      const arma = armaPorBasico.get(p.habilidadeId);
      if (arma?.voo !== 'aura' || p.invisivel || (p.saiEm ?? 0) > estado.tick || (p.var?.esperaAte ?? 0) > estado.tick) continue;
      let lote = this.emVoo.get(p.id) ?? null;
      if (!lote) {
        lote = this.loteDe(estado, p, arma.id);
        if (!lote) continue;
        this.emVoo.set(p.id, lote);
      }
      vistos.add(p.id);
      if (!naVista(p)) continue;
      const n = Math.hypot(p.dirX, p.dirY) || 1, dx = p.dirX / n, dy = p.dirY / n;
      this.frente.set(dx, 0, dy);
      // A face larga da peça fica de frente para a câmera; a ponta não sai do rumo.
      this.face.set(camera.x, camera.y, camera.z).addScaledVector(this.frente, -(camera.x * dx + camera.z * dy)).normalize();
      this.lado.crossVectors(this.frente, this.face);
      const tamanho = comprimentoDaAura(arma.id), h = this.altura(p.x, p.y) + ALTURA_DO_VOO;
      for (const [atras, forca, escala] of simples ? COPIAS.slice(0, 1) : COPIAS) {
        if (lote.n >= NO_LOTE) break;
        const t = tamanho * escala, d = ALEM - atras;
        this.matriz.makeBasis(this.lado, this.frente, this.face).scale(this.face.clone().setScalar(t)).setPosition(p.x + 0.5 + dx * d, h, p.y + 0.5 + dy * d);
        lote.malha.setMatrixAt(lote.n, this.matriz);
        lote.malha.setColorAt(lote.n, this.cor.set(CORES_DO_ARSENAL[arma.id] ?? 0xdfe6ea).multiplyScalar(forca));
        lote.n++;
      }
    }
    for (const id of this.emVoo.keys()) if (!vistos.has(id)) this.emVoo.delete(id);
    const tempo = this.material.uniforms.uTempo;
    if (tempo) tempo.value = (tempoMs / 1000) % 1000;
    for (const { malha, n } of this.lotes.values()) {
      malha.count = n;
      malha.visible = n > 0;
      if (!n) continue;
      malha.instanceMatrix.needsUpdate = true;
      if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
    }
  }

  destruir(): void {
    for (const { malha } of this.lotes.values()) {
      malha.removeFromParent();
      malha.geometry.dispose();
      malha.dispose();
    }
    this.lotes.clear();
    this.emVoo.clear();
    this.material.dispose();
  }
}
