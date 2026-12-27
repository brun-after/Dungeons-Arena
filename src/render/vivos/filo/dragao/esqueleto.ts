// 27/12/2026 (D-256): os ossos dos dragões e o jeito de os dobrar. As patas têm lugar marcado no chão e a perna se resolve
// até ele (o corpo sobe, desce e gira sem a pata escorregar); a asa é dita pelas direções do braço e dos quatro dedos.
// Os ossos levam nome `f_…`, para o palco assar os clipes como os das outras criaturas de geometria.

import * as THREE from 'three';
import { V } from '../../sombrio-base';
import type { P3 } from './malha';

/** O que muda de um dragão para outro no corpo (1 = o porte comum). */
export interface Medidas {
  peito: number; ventre: number; pescoco: number; grossura: number; pernas: number; cabeca: number; asa: number; cauda: number;
}
export const LADOS = [-1, 1] as const;
export type Lado = (typeof LADOS)[number];
export const nomeDoLado = (l: Lado): string => (l > 0 ? 'd' : 'e');
export const NECK = 6, CAUDA = 8;

type Asa = { braco: P3; ante: P3; dedos: readonly [P3, P3, P3, P3] };
/** A asa do lado direito em cada jeito. `aberta` é a do molde. */
export const ASAS = {
  aberta: { braco: [0.74, 0.62, -0.12], ante: [0.86, 0.44, 0.3], dedos: [[0.95, 0.3, -0.05], [0.8, 0.0, -0.58], [0.45, -0.16, -0.88], [0.08, -0.22, -0.97]] },
  dobrada: { braco: [0.42, 0.62, -0.66], ante: [0.34, 0.86, 0.38], dedos: [[0.3, 0.12, -0.95], [0.3, -0.16, -0.94], [0.25, -0.42, -0.87], [0.16, -0.66, -0.73]] },
  erguida: { braco: [0.5, 0.86, -0.1], ante: [0.42, 0.9, 0.12], dedos: [[0.5, 0.85, -0.16], [0.66, 0.5, -0.56], [0.56, 0.1, -0.82], [0.28, -0.2, -0.94]] },
  baixa: { braco: [0.92, 0.28, 0.1], ante: [0.95, 0.02, 0.3], dedos: [[0.92, -0.32, 0.2], [0.84, -0.42, -0.34], [0.55, -0.42, -0.72], [0.18, -0.36, -0.92]] },
} as const satisfies Record<string, Asa>;
export type JeitoDaAsa = Partial<Record<keyof typeof ASAS, number>>;
export const COMPR_DOS_DEDOS = [1.62, 1.48, 1.2, 0.98] as const;
const BRACO = 0.62, ANTE = 0.78;

export interface Pata { raiz: THREE.Vector3; meio: THREE.Vector3; fim: THREE.Vector3; chao: THREE.Vector3 }
export interface Pontos {
  apoio: THREE.Vector3; peito: THREE.Vector3; pescoco: THREE.Vector3[]; cabeca: THREE.Vector3; cauda: THREE.Vector3[];
  frente: Record<Lado, Pata>; tras: Record<Lado, Pata>; asa: Record<Lado, { ombro: THREE.Vector3; cotovelo: THREE.Vector3; punho: THREE.Vector3; dedos: THREE.Vector3[] }>;
}

export function pontosDe(m: Medidas): Pontos {
  const apoio = V(0, 1.06, -0.46), peito = V(0, 1.12, 0.05);
  const base = V(0, 1.3, 0.7), s: P3[] = [[0, 0, 0], [0, 0.2, 0.22], [0, 0.44, 0.36], [0, 0.68, 0.42], [0, 0.9, 0.47], [0, 1.08, 0.6], [0, 1.16, 0.78]];
  const nk = s.map(([, y, z]) => base.clone().add(V(0, y * m.pescoco, z * (0.55 + 0.45 * m.pescoco))));
  const c: P3[] = [[0, 1.05, -0.76], [0, 0.96, -1.06], [0, 0.81, -1.35], [0, 0.63, -1.63], [0, 0.46, -1.92], [0, 0.33, -2.23], [0, 0.26, -2.55], [0, 0.25, -2.87], [0, 0.29, -3.2]];
  const lar = 0.6 + 0.4 * m.peito;
  const pata = (l: Lado, pts: readonly [P3, P3, P3, P3]): Pata => {
    const [a, b, d, e] = pts.map(([x, y, z]) => V(l * x * lar, y, z)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    return { raiz: a, meio: b, fim: d, chao: e };
  };
  const dir = (x: P3, l: Lado, k: number) => V(l * x[0], x[1], x[2]).normalize().multiplyScalar(k * m.asa);
  const asa = (l: Lado) => {
    const ombro = V(l * 0.27 * lar, 1.44, 0.3), cotovelo = ombro.clone().add(dir(ASAS.aberta.braco, l, BRACO)), punho = cotovelo.clone().add(dir(ASAS.aberta.ante, l, ANTE));
    return { ombro, cotovelo, punho, dedos: ASAS.aberta.dedos.map((d, i) => punho.clone().add(dir(d, l, COMPR_DOS_DEDOS[i] ?? 1))) };
  };
  const por = <T>(f: (l: Lado) => T): Record<Lado, T> => ({ [-1]: f(-1), 1: f(1) }) as Record<Lado, T>;
  return {
    apoio, peito, pescoco: nk.slice(0, NECK), cabeca: nk[NECK] ?? base, cauda: c.map((p) => V(...p)),
    frente: por((l) => pata(l, [[0.42, 1.06, 0.42], [0.58, 0.68, 0.2], [0.55, 0.22, 0.44], [0.57, 0, 0.6]])),
    tras: por((l) => pata(l, [[0.36, 1.02, -0.5], [0.56, 0.68, -0.14], [0.52, 0.36, -0.7], [0.55, 0, -0.48]])),
    asa: por(asa),
  };
}

export class Esqueleto {
  readonly ossos: THREE.Bone[] = [];
  readonly indice = new Map<string, number>();
  constructor(readonly raiz: THREE.Group, readonly pontos: Pontos) {
    const p = pontos;
    this.osso('apoio', null, p.apoio);
    this.osso('peito', 'apoio', p.peito);
    this.osso('folego', 'peito', V(0, 1.02, 0.12));
    p.pescoco.forEach((x, i) => { this.osso(`pescoco${String(i)}`, i ? `pescoco${String(i - 1)}` : 'peito', x); });
    this.osso('cabeca', `pescoco${String(NECK - 1)}`, p.cabeca);
    this.osso('mandibula', 'cabeca', p.cabeca.clone().add(V(0, -0.05, 0.02)));
    this.osso('bafo', 'cabeca', p.cabeca.clone().add(V(0, -0.06, 0.22)));
    p.cauda.slice(0, CAUDA).forEach((x, i) => { this.osso(`cauda${String(i)}`, i ? `cauda${String(i - 1)}` : 'apoio', x); });
    for (const l of LADOS) {
      const n = nomeDoLado(l);
      this.osso(`braco_${n}`, 'peito', p.frente[l].raiz);
      this.osso(`ante_${n}`, `braco_${n}`, p.frente[l].meio);
      this.osso(`mao_${n}`, `ante_${n}`, p.frente[l].fim);
      this.osso(`coxa_${n}`, 'apoio', p.tras[l].raiz);
      this.osso(`canela_${n}`, `coxa_${n}`, p.tras[l].meio);
      this.osso(`pe_${n}`, `canela_${n}`, p.tras[l].fim);
      this.osso(`asa_${n}`, 'peito', p.asa[l].ombro);
      this.osso(`asaante_${n}`, `asa_${n}`, p.asa[l].cotovelo);
      for (let i = 0; i < 4; i++) this.osso(`dedo${String(i)}_${n}`, `asaante_${n}`, p.asa[l].punho);
    }
  }

  private readonly molde = new Map<string, THREE.Vector3>();
  private osso(nome: string, pai: string | null, em: THREE.Vector3): void {
    const b = new THREE.Bone();
    b.name = `f_${nome}`;
    b.position.copy(em);
    if (pai) b.position.sub(this.noMolde(pai));
    (pai ? this.get(pai) : this.raiz).add(b);
    this.molde.set(nome, em.clone());
    this.indice.set(nome, this.ossos.length);
    this.ossos.push(b);
  }

  get(nome: string): THREE.Bone {
    const b = this.ossos[this.indice.get(nome) ?? -1];
    if (!b) throw new Error(`dragão sem o osso ${nome}`);
    return b;
  }
  private noMolde(nome: string): THREE.Vector3 { return this.molde.get(nome) ?? V(); }

  /** Volta tudo ao molde (o corpo de pé, a asa aberta). */
  repouso(): void {
    this.raiz.position.set(0, 0, 0);
    this.raiz.rotation.set(0, 0, 0);
    for (const [nome, i] of this.indice) {
      const b = this.ossos[i], pai = b?.parent;
      if (!b || !pai) continue;
      b.position.copy(this.noMolde(nome));
      if (pai !== this.raiz) b.position.sub(this.noMolde(pai.name.slice(2)));
      b.quaternion.identity();
      b.scale.setScalar(1);
    }
  }

  /** O giro e o lugar do osso no espaço da raiz, com a pose de agora. */
  private agora(b: THREE.Object3D): { p: THREE.Vector3; q: THREE.Quaternion } {
    const p = V(), q = new THREE.Quaternion();
    for (let o: THREE.Object3D | null = b; o && o !== this.raiz; o = o.parent) {
      p.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
      q.premultiply(o.quaternion);
    }
    return { p, q };
  }

  private girar(b: THREE.Bone, noCorpo: THREE.Quaternion): void {
    const pai = b.parent && b.parent !== this.raiz ? this.agora(b.parent).q : new THREE.Quaternion();
    b.quaternion.copy(pai.invert().multiply(noCorpo));
  }

  /** Leva a pata `chao` ao lugar dela mais `desvio`; `calcanhar` ergue o calcanhar (giro para a frente, na ponta dos dedos). */
  pata(nomes: readonly [string, string, string], molde: Pata, desvio: THREE.Vector3, calcanhar: number, joelhoAFrente: boolean): void {
    const [a, b, c] = nomes, chao = molde.chao.clone().add(desvio);
    const giro = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), calcanhar);
    const alvo = molde.fim.clone().sub(molde.chao).applyQuaternion(giro).add(chao);
    const de = this.agora(this.get(a)).p, l1 = molde.meio.distanceTo(molde.raiz), l2 = molde.fim.distanceTo(molde.meio);
    const reto = alvo.clone().sub(de), d = Math.min(l1 + l2 - 0.004, Math.max(Math.abs(l1 - l2) + 0.02, reto.length()));
    reto.normalize();
    const polo = V(molde.meio.x > 0 ? 0.3 : -0.3, 0, joelhoAFrente ? 1 : -1);
    polo.addScaledVector(reto, -polo.dot(reto)).normalize();
    const co = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), joelho = de.clone().addScaledVector(reto, co * l1).addScaledVector(polo, Math.sqrt(Math.max(0, 1 - co * co)) * l1);
    const fim = de.clone().addScaledVector(reto, d);
    const base = (x: THREE.Vector3, p: THREE.Vector3) => {
      const y = x.clone().normalize(), z = p.clone().addScaledVector(y, -p.dot(y)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    };
    const m1 = molde.meio.clone().sub(molde.raiz), m2 = molde.fim.clone().sub(molde.meio);
    this.girar(this.get(a), base(joelho.clone().sub(de), polo).multiply(base(m1, polo).invert()));
    this.girar(this.get(b), base(fim.sub(joelho), polo).multiply(base(m2, polo).invert()));
    this.girar(this.get(c), giro);
  }

  /** Põe a asa na mistura dos jeitos (os pesos não precisam somar 1). As direções são as do peito, para a asa ir com ele. */
  asa(l: Lado, jeito: JeitoDaAsa): void {
    const n = nomeDoLado(l), lista = Object.entries(jeito) as [keyof typeof ASAS, number][];
    const de = (f: (a: Asa) => P3): THREE.Vector3 => {
      const s = V();
      for (const [k, peso] of lista) s.add(V(...f(ASAS[k])).normalize().multiplyScalar(peso));
      return s.set(s.x * l, s.y, s.z).normalize();
    };
    const doPeito = (f: (a: Asa) => P3) => new THREE.Quaternion().setFromUnitVectors(V(...f(ASAS.aberta)).multiply(V(l, 1, 1)).normalize(), de(f));
    const braco = doPeito((a) => a.braco), ante = doPeito((a) => a.ante);
    this.get(`asa_${n}`).quaternion.copy(braco);
    this.get(`asaante_${n}`).quaternion.copy(braco.clone().invert().multiply(ante));
    for (let i = 0; i < 4; i++) this.get(`dedo${String(i)}_${n}`).quaternion.copy(ante.clone().invert().multiply(doPeito((a) => a.dedos[i] ?? [1, 0, 0])));
  }
}
