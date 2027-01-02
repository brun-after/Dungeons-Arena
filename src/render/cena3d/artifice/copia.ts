// Uma cópia na cena de um modelo assado da tecnomagia (marco 63, 23/12/2026, D-239): duas malhas (o corpo e a luz) e um
// esqueleto de dados. A cópia guarda só o que é dela (o lugar, o passo, o golpe em curso) e pede a pose ao molde comum.

import * as THREE from 'three';
import { polir } from '../../metal-kingmachina';
import { escreverOssos } from './assar';
import type { Assado } from './forno';
import { materialDaLuz, materialDoCorpo, novosUniformesTecno, type UniformesTecno } from './tinta';
import { POSE, type Pose } from './pose';

const OSSO = new THREE.Bone(), IGUAL = new THREE.Matrix4();
/** Os ossos vêm escritos por `escreverOssos`: aqui não há árvore para percorrer. */
class EsqueletoDeDados extends THREE.Skeleton {
  constructor(n: number) {
    super(Array.from({ length: n }, () => OSSO), Array.from({ length: n }, () => IGUAL));
    this.computeBoneTexture();
  }
  override update(): void { /* os dados já estão na textura (`escrever`) */ }
}

const vira = (de: number, ate: number, k: number): number => { const d = Math.atan2(Math.sin(ate - de), Math.cos(ate - de)); return de + d * k; };
const REPOUSO_MS = 700;

export class Copia {
  readonly raiz = new THREE.Group();
  readonly u: UniformesTecno = novosUniformesTecno();
  readonly pose: Pose = { ...POSE };
  private readonly esq: EsqueletoDeDados;
  private readonly materiais: THREE.Material[] = [];
  private projecao?: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly olho = new THREE.Quaternion();
  /** O golpe em curso: qual, quanto dura a segunda metade e quando saiu. */
  private armando: number | string | null = null;
  private soltaMs = -Infinity;
  private duraMs = REPOUSO_MS;
  private trancoMs = -Infinity;
  private pousoMs = -Infinity;
  private noAr = false;
  private antes: { x: number; z: number; ms: number } | null = null;
  /** O quadro em que foi pedida pela última vez, e desde quando desaba. */
  visto = 0;
  caiMs: number | null = null;
  chave = '';
  giro: number | null = null;

  /** Os cabos de laser seguem as braçadeiras durante o voo. */
  ligarPlacas(ligar: (p:THREE.Vector3)=>void): void {
    const matrizes = this.esq.boneMatrices;
    if (!matrizes) return;
    this.assado.molde.nos.forEach((o,i)=>{
      if (o.userData.bracadeira) {
        const centro = new THREE.Vector3().fromArray(matrizes,i*16+12);
        ligar(centro.applyMatrix4(this.raiz.matrixWorld));
      }
    });
  }

  constructor(readonly id: string, readonly assado: Assado, cena: THREE.Scene) {
    const { molde } = assado;
    this.esq = new EsqueletoDeDados(molde.nos.length);
    for (const [g, m, ordem] of [[molde.corpo, materialDoCorpo, 0], [molde.veu, materialDaLuz, 4]] as const) {
      if (!g) continue;
      const mat = m(this.u), malha = new THREE.SkinnedMesh(g, mat);
      if (id.startsWith('king:') && mat instanceof THREE.MeshStandardMaterial) polir(mat, true);
      if (id.startsWith('king:ult_') && ordem === 0) mat.side = THREE.DoubleSide;
      malha.bindMode = THREE.DetachedBindMode;
      malha.bind(this.esq, IGUAL);
      malha.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
      malha.frustumCulled = false;
      malha.renderOrder = ordem;
      malha.receiveShadow = ordem === 0;
      this.materiais.push(mat);
      this.raiz.add(malha);
    }
    this.raiz.visible = false;
    cena.add(this.raiz);
  }
  /** Volta da piscina como nova. */
  recomecar(chave: string): void {
    this.chave = chave;
    Object.assign(this.pose, POSE);
    this.armando = null;
    this.soltaMs = this.trancoMs = this.pousoMs = -Infinity;
    this.noAr = false;
    this.antes = null;
    this.caiMs = this.giro = null;
    this.u.forca.value = this.u.vida.value = 1;
  }

  /** O lugar no chão e para onde olha (radianos, 0 = +Z). A distância andada move as pernas. */
  por(x: number, y: number, z: number, giro: number, agoraMs: number): void {
    const a = this.antes, dt = a ? Math.min(0.1, (agoraMs - a.ms) / 1000) : 0;
    this.giro = this.giro === null ? giro : vira(this.giro, giro, 1 - Math.exp(-14 * dt));
    if (a && dt > 0) {
      const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), frente = dx * Math.sin(this.giro) + dz * Math.cos(this.giro);
      if (d < 2) this.pose.anda += frente < -0.3 * d ? -d : d;
      this.pose.vel += (Math.min(1, d / dt / 2.4) - this.pose.vel) * (1 - Math.exp(-10 * dt));
    }
    this.antes = { x, z, ms: agoraMs };
    this.raiz.position.set(x, y, z);
    this.raiz.rotation.y = this.giro;
  }
  /** O golpe que se arma agora: `k` de 0 a 1 até sair. `quem` muda a cada golpe. */
  armar(quem: number | string, golpe: 0 | 1 | 2, k: number, longe: number, duraMs: number): void {
    this.armando = quem;
    this.duraMs = duraMs;
    this.pose.golpe = golpe;
    this.pose.k = 0.5 * Math.min(1, Math.max(0, k));
    this.pose.longe = longe;
    this.pose.dur = duraMs / 1000;
  }
  /** Não há golpe se armando: o que havia saiu neste quadro. */
  soltar(agoraMs: number): void {
    if (this.armando !== null) {
      this.armando = null;
      this.soltaMs = this.trancoMs = agoraMs;
    }
    const k = 0.5 + (0.5 * (agoraMs - this.soltaMs)) / this.duraMs;
    this.pose.k = k >= 1 || k < 0.5 ? 1 : k;
  }
  /** Um tranco sem golpe próprio (o básico de quem veste a peça). */
  tremer(agoraMs: number): void { this.trancoMs = agoraMs; }
  /** O salto: `f` de 0 a 1 no ar, ou null no chão. */
  saltar(f: number | null, alto: number, agoraMs: number): number {
    if (f !== null) {
      this.noAr = true;
      this.pose.ar = Math.sin(Math.min(1, Math.max(0, f)) * Math.PI) * alto;
      this.pose.agacha = f < 0.16 ? 1 - f / 0.16 : 0;
      return this.pose.ar;
    }
    if (this.noAr) { this.noAr = false; this.pousoMs = agoraMs; }
    this.pose.ar = 0;
    this.pose.agacha = Math.max(0, 1 - (agoraMs - this.pousoMs) / 220);
    return 0;
  }
  /** Só a pose, no molde comum: quem veste precisa dela para achar o assento. */
  posar(agoraMs: number, camera: THREE.Camera): void {
    this.pose.t = agoraMs / 1000;
    this.pose.tranco = Math.max(0, 1 - (agoraMs - this.trancoMs) / 260);
    this.pose.olho = this.olho.copy(this.raiz.quaternion).invert().multiply(camera.quaternion);
    this.assado.modelo.mover(this.pose);
  }
  /** Grava os ossos deste quadro. Vem sempre logo depois de `posar`: o molde é o mesmo para todas as cópias. */
  escrever(montaS: number | undefined, agoraMs: number, origem?: THREE.Vector3, placas?: readonly THREE.Matrix4[]): void {
    // A silhueta usa a pose final enquanto o metal viaja da mão até ela.
    // Só há um desenho extra durante a montagem e a geometria é a mesma.
    const { molde } = this.assado;
    if (this.projecao) this.projecao.visible = false;
    if (origem && montaS !== undefined && montaS < .85 && molde.corpo && !placas) {
      if (!this.projecao) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xe4b1d2, wireframe: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const g = new THREE.SkinnedMesh(molde.corpo, mat);
        g.bindMode = THREE.DetachedBindMode;
        g.bind(new EsqueletoDeDados(molde.nos.length), IGUAL);
        g.frustumCulled = false;
        g.renderOrder = 3;
        this.materiais.push(mat);
        this.projecao = g;
        this.raiz.add(g);
      }
      const h = this.projecao;
      h.visible = true;
      h.material.opacity = .135 * Math.max(0,1-montaS/.85);
      escreverOssos(molde, h.skeleton.boneMatrices as Float32Array);
      if (h.skeleton.boneTexture) h.skeleton.boneTexture.needsUpdate = true;
    }
    escreverOssos(this.assado.molde, this.esq.boneMatrices as Float32Array, { origem, placas, ...(montaS !== undefined && { monta: montaS }), ...(this.caiMs !== null && { cai: (agoraMs - this.caiMs) / 1000 }) });
    if (this.esq.boneTexture) this.esq.boneTexture.needsUpdate = true;
    this.u.tempo.value = this.pose.t % 1000;
  }
  destruir(): void {
    this.raiz.removeFromParent();
    for (const m of this.materiais) m.dispose();
    this.projecao?.skeleton.dispose();
    this.esq.dispose();
  }
}
