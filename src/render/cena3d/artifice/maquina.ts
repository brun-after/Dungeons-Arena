// O que as 21 máquinas das ultimates têm em comum (marco 63, 23/12/2026, D-239): o corpo que balança sobre o passo, as
// pernas que pisam sem escorregar, o assento de quem veste e as peças que trocam de lugar no golpe. Um golpe vai de k = 0
// a k = 1 e sai em k = 0,5, o mesmo instante em que a simulação o lança. A frente é +Z e o lado direito é -X.

import * as THREE from 'three';
import { peca } from './assar';
import { dobrar, rumo } from './braco';
import { aro, caixa, cil, cone, curvo, em, engrenagem, junto, luz, M, pedra, Q, runaNa, suave, V, type Ponto3 } from './materiais';
import type { Modelo, Pose } from './pose';

export interface Medida {
  /** A altura do corpo e quanto ela afunda ao saltar. */
  base: number;
  mola?: number;
  /** Ela flutua em vez de pisar. */
  flutua?: number;
  /** Os pés de quem veste e o lugar do Núcleo, a partir do corpo. */
  lugar: Ponto3;
  coracao: Ponto3;
  /** Quem veste anda com os próprios pés, ou não gira junto com o corpo. */
  aPe?: boolean;
  reto?: boolean;
  montado?: boolean;
  /** A runa acesa no ar: onde fica e o tamanho. */
  selo: readonly [number, number, number, number];
}
/** Onde e como fica quem veste. */
export interface Assento { no: THREE.Object3D; coracao: THREE.Object3D; aPe: boolean; reto: boolean; montado: boolean }
export interface ModeloDeMaquina extends Modelo { assento: Assento }

/** De 0 a 1 enquanto k vai de a até b. */
export const faixa = (k: number, a: number, b: number): number => suave((k - a) / (b - a));
/** Sobe de a até b e desce de c até d. */
export const monte = (k: number, a: number, b: number, c: number, d: number): number => faixa(k, a, b) - faixa(k, c, d);
/** O andamento de um golpe: 1 (parado) quando a máquina faz outra coisa. */
export const golpe = (p: Pose, n: 0 | 1 | 2): number => (p.golpe === n ? p.k : 1);
/** O golpe está acontecendo (já saiu e ainda não acabou)? */
export const batendo = (p: Pose, n: 0 | 1 | 2): boolean => p.golpe === n && p.k >= 0.5 && p.k < 1;

export class Maquina {
  readonly raiz = new THREE.Group();
  readonly T = new THREE.Group();
  /** O corpo inclina, gira e baixa por cima do passo. */
  inclina = 0;
  gira = 0;
  baixa = 0;
  private readonly assento: Assento;
  constructor(readonly m: Medida) {
    this.T.position.y = m.base;
    this.T.rotation.order = 'YXZ';
    this.raiz.add(this.T);
    this.assento = { no: this.casa(...m.lugar), coracao: this.casa(...m.coracao), aPe: !!m.aPe, reto: !!m.reto, montado: !!m.montado };
  }
  private casa(x: number, y: number, z: number): THREE.Object3D { const o = em(new THREE.Object3D(), x, y, z); o.userData.fica = true; this.T.add(o); return o; }
  /** Uma peça parada do corpo. `nasce` é quando ela chega, em segundos do círculo (ela se monta depois de 0,9). */
  chapa(nasce: number, ...os: THREE.Object3D[]): THREE.Group { return this.parte(0, 0, 0, nasce, this.T, ...os); }
  /** O mesmo, com lugar próprio (para o que se move). */
  parte(x: number, y: number, z: number, nasce: number, pai: THREE.Object3D, ...os: THREE.Object3D[]): THREE.Group {
    const g = peca(junto(...os), Math.max(0, nasce - 0.9));
    g.position.set(x, y, z);
    pai.add(g);
    return g;
  }
  grupo(x: number, y: number, z: number, pai: THREE.Object3D = this.raiz): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); return g; }
  /** Só luz: não vem de fora nem cai. */
  brilho<T extends THREE.Object3D>(o: T, pai: THREE.Object3D = this.raiz): T { pai.add(o); return o; }
  fim(boca: THREE.Vector3, mover: (p: Pose) => void): ModeloDeMaquina {
    const { m, T } = this, selo = runaNa(m.selo[3], m.selo[0], m.selo[1], m.selo[2]);
    this.raiz.add(selo);
    return { raiz: this.raiz, onde: 'chao', boca, alto: m.selo[1] + 0.2, assento: this.assento, mover: (p) => {
      T.position.y = m.base - this.baixa - p.agacha * (m.mola ?? 0.16) + (m.flutua ? Math.sin(p.t * 2.3) * m.flutua : Math.sin(p.t * 2.1) * 0.008);
      T.rotation.set(this.inclina + p.vel * (m.flutua ? 0.14 : 0.05), this.gira, 0);
      T.updateMatrix();
      mover(p);
      if (p.olho) selo.quaternion.copy(p.olho); else selo.rotation.set(0, 0, 0);
    } };
  }
}

export interface Pata { q: Ponto3; pe: readonly [number, number] }
/** Pernas que pisam: o pé que está no chão não escorrega. Com `roda`, ele acompanha sem pisar. */
export class Patas {
  readonly l: { d: Pata; coxa: THREE.Group; canela: THREE.Group; pe: THREE.Group; fase: number }[];
  constructor(private readonly m: Maquina, defs: readonly Pata[], private readonly f: { l1: number; l2: number; e: number; nasce: number; roda?: number; passo?: number; polo?: number }) {
    const dz = (r0: number, r1: number, h: number, mt: THREE.Material, x: number, y: number, z: number) => em(cil(r0, r1, h, mt, 7), x, y, z, Q);
    this.l = defs.map((d, i) => {
      const [coxa, canela, pe] = [0, 1, 2].map(() => m.grupo(0, 0, 0)) as [THREE.Group, THREE.Group, THREE.Group], n = f.nasce + i * 0.05, { l1, l2, e } = f;
      m.parte(0, 0, 0, n, coxa, dz(0.07 * e, 0.085 * e, l1 * 0.9, M.escuro, 0, 0, l1 * 0.5), caixa(0.17 * e, 0.04, l1 * 0.66, M.bruto, 0, 0.085 * e, l1 * 0.5), caixa(0.19 * e, 0.03, 0.045, M.latao, 0, 0.1 * e, l1 * 0.22), caixa(0.19 * e, 0.03, 0.045, M.latao, 0, 0.1 * e, l1 * 0.78), dz(0.022, 0.022, l1 * 0.72, luz, 0, -0.09 * e, l1 * 0.5), pedra(0.11 * e, M.latao));
      m.parte(0, 0, 0, n + 0.05, canela, em(engrenagem(0.12 * e, 10, 0.06, M.latao, 0.5), 0, 0, 0, 0, Q), em(cil(0.075 * e, 0.075 * e, 0.17 * e, M.escuro, 8), 0, 0, 0, 0, 0, Q), dz(0.1 * e, 0.04 * e, l2 * 0.92, M.escuro, 0, 0, l2 * 0.5), caixa(0.14 * e, 0.035, l2 * 0.5, M.bruto, 0, 0.085 * e, l2 * 0.42), dz(0.016, 0.016, l2 * 0.5, M.cobre, 0.05 * e, -0.08 * e, l2 * 0.4));
      if (!f.roda) m.parte(0, 0, 0, n + 0.1, pe, em(cil(0.115 * e, 0.05 * e, 0.09, M.fosco, 8), 0, 0.045, 0), ...[0, 2.1, 4.2].map((a) => { const u = junto(em(cone(0.035 * e, 0.17 * e, M.latao, 4), 0, 0.03, 0.1 * e, Q + 0.25)); u.rotation.y = a; return u; }));
      return { d, coxa, canela, pe, fase: defs.length % 3 === 0 ? (i % 3) / 3 + (i > 2 ? 0.5 : 0) : i % 2 ? 0.5 : 0 };
    });
  }
  passo(p: Pose): void {
    const { f, m } = this, R = f.roda ?? 0, P = f.passo ?? 0.55, ar = Math.min(1, p.ar / 0.14);
    for (const l of this.l) {
      const [x, z] = l.d.pe, u = p.anda / P + l.fase, q = u - Math.floor(u), solto = q > 0.5 ? (q - 0.5) * 2 : 0, k = R ? 0 : p.vel * (1 - ar), junta = 1 - ar * (R ? 0.15 : 0.22);
      const pe = V(x * junta, Math.sin(solto * Math.PI) * 0.17 * k + (R ? 0 : ar * 0.06), z * junta + (0.25 - q + suave(solto)) * P * k);
      const h = V(...l.d.q).applyMatrix4(m.T.matrix), topo = pe.clone().add(V(0, R || 0.09, 0));
      const d = dobrar(h, topo, f.l1, f.l2, V(x * 0.7, f.polo ?? 1.4, z * 0.7).normalize());
      rumo(l.coxa, h, d.d1, d.costas);
      rumo(l.canela, d.meio, d.d2, d.costas);
      l.pe.position.copy(R ? topo : pe);
      l.pe.rotation.set(0, R ? 0 : Math.atan2(x, z), 0);
    }
  }
}

/** Uma peça com duas casas: o lugar dela na máquina e o lugar no golpe. `k` leva de uma à outra pelo ar. */
export class Voa {
  private readonly p1 = V(); private readonly p2 = V(); private readonly q1 = new THREE.Quaternion(); private readonly q2 = new THREE.Quaternion(); private readonly s1 = V(); private readonly s2 = V();
  constructor(readonly o: THREE.Object3D, readonly casa: THREE.Object3D, readonly fora: THREE.Object3D) {}
  por(k: number, arco = 0.7, giro = 0): void {
    this.casa.updateWorldMatrix(true, false);
    this.casa.matrixWorld.decompose(this.p1, this.q1, this.s1);
    this.fora.updateWorldMatrix(true, false);
    this.fora.matrixWorld.decompose(this.p2, this.q2, this.s2);
    const e = suave(k);
    this.o.position.lerpVectors(this.p1, this.p2, e);
    this.o.position.y += Math.sin(e * Math.PI) * arco;
    this.o.quaternion.slerpQuaternions(this.q1, this.q2, e);
    if (giro) this.o.rotateY(Math.sin(e * Math.PI) * giro);
    this.o.scale.copy(this.s1).lerp(this.s2, e);
  }
}
/** Uma casa: um ponto preso à máquina, com giro e tamanho. */
export const casa = (pai: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, esc = 1): THREE.Object3D => { const c = new THREE.Object3D(); c.position.set(x, y, z); c.rotation.set(rx, ry, rz, 'YXZ'); c.scale.setScalar(esc); c.userData.fica = true; pai.add(c); return c; };
/** A espinha que liga o prato dos pés ao arreio das costas: é ela que segura a máquina vazia. */
export function haste(m: Maquina): void {
  m.chapa(1.25, curvo([[0, -0.03, -0.16], [0, 0.25, -0.24], [0, 0.55, -0.26], [0, 0.86, -0.24]], 0.04, M.escuro), ...[0.14, 0.4, 0.66].map((y) => em(aro(0.06, 0.018, y > 0.4 ? M.latao : M.cobre), 0, y, -0.22 - y * 0.04, Q)));
}
/** O prato em que ela flutua e os arreios de quem fica de pé nele. */
export function prato(m: Maquina, r: number, luzDoPrato: THREE.Material): void {
  m.parte(0, -0.06, 0, 1.2, m.T, em(engrenagem(r, 18, 0.06, M.latao, 0.72), 0, 0, 0, Q), cil(r * 0.76, r * 0.58, 0.07, M.bruto, 14), em(aro(r * 0.68, 0.022, luzDoPrato), 0, -0.05, 0, Q));
}
export const arreios = (r = 0.022): THREE.Object3D[] => [1, -1].map((s) => curvo([[s * 0.13, 0.94, -0.19], [s * 0.19, 1, 0.02], [s * 0.145, 0.77, 0.15], [s * 0.11, 0.6, 0.12]], r, M.latao));
