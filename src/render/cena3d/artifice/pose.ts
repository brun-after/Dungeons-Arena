// Marco 63 (23/12/2026, D-239): tudo o que um modelo da tecnomagia precisa saber para se pôr no lugar. A pose é pura:
// o mesmo valor dá sempre o mesmo desenho, então um esqueleto de moldes serve a todas as cópias da cena.

import * as THREE from 'three';
import { peca } from './assar';
import { Q, runaNa, V } from './materiais';

export interface Pose {
  /** O relógio, em segundos. */
  t: number;
  /** Quanto já andou, em células (as pernas pisam por ele), e a força do passo de 0 a 1. */
  anda: number;
  vel: number;
  /** A altura do salto, em células, e quanto se agacha antes e depois dele. */
  ar: number;
  agacha: number;
  /** O golpe em curso: 0 é o básico, 1 e 2 são as duas teclas. `k` vai de 0 a 1; em 1 não há golpe. */
  golpe: 0 | 1 | 2;
  k: number;
  /** A cota do golpe em segundos, para o que gira por tempo. */
  dur: number;
  /** A que distância está o alvo do golpe, em células. */
  longe: number;
  /** O tranco do último tiro ou acerto: 1 na hora, 0 depois. */
  tranco: number;
  /** Para onde a runa olha, no espaço do modelo. */
  olho: THREE.Quaternion | null;
  /** O ombro direito e as costas de quem veste, no espaço do modelo. */
  ombro: THREE.Vector3 | null;
  costas: THREE.Vector3 | null;
}
export const POSE: Readonly<Pose> = { t: 0, anda: 0, vel: 0, ar: 0, agacha: 0, golpe: 0, k: 1, dur: 1, longe: 3, tranco: 0, olho: null, ombro: null, costas: null };
export const pose = (p: Partial<Pose>): Pose => ({ ...POSE, ...p });

export type Onde = 'olho' | 'braco' | 'costas' | 'corpo' | 'chao';
export interface Modelo {
  raiz: THREE.Group;
  onde: Onde;
  /** De onde saem os tiros. */
  boca: THREE.Vector3;
  /** Até onde ele vai, em células: o nome e as barras ficam acima. */
  alto: number;
  mover: (p: Pose) => void;
}
/** Quem monta um modelo: as peças entram uma depois da outra. */
export class Montador {
  readonly raiz = new THREE.Group();
  private n = 0;
  constructor(private readonly passo = 0.05) {}
  peca(x: number, y: number, z: number, ...filhos: THREE.Object3D[]): THREE.Group {
    const g = peca(new THREE.Group(), Math.min(0.5, this.n++ * this.passo));
    g.position.set(x, y, z);
    if (filhos.length) g.add(...filhos);
    this.raiz.add(g);
    return g;
  }
  /** Só luz: aparece junto com o resto, sem vir de fora. */
  brilho<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T {
    o.position.set(x, y, z);
    this.raiz.add(o);
    return o;
  }
  /** A runa acesa no ar, sempre virada para quem olha. */
  selo(x: number, y: number, z: number, tamanho: number): THREE.Mesh {
    const r = runaNa(tamanho, x, y, z);
    r.name = 'selo';
    this.raiz.add(r);
    return r;
  }
  fim(onde: Onde, boca: THREE.Vector3, selo: THREE.Mesh, mover: (p: Pose) => void): Modelo {
    return { raiz: this.raiz, onde, boca, alto: selo.position.y + 0.2, mover: (p) => { mover(p); if (p.olho) selo.quaternion.copy(p.olho); else selo.rotation.set(0, 0, 0); } };
  }
}
/** Poses que, juntas, mexem tudo o que se mexe num modelo (o assador acha os ossos por elas). */
export function amostras(): Pose[] {
  const olho = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6, 0.7, 0)), l: Pose[] = [pose({ t: 0.37, olho })];
  for (let i = 0; i < 7; i++) l.push(pose({ t: 0.61 * i + 0.2, anda: 0.23 * i, vel: 1, ar: i % 3 ? 0 : 0.8, agacha: (i % 4) / 4, tranco: (i % 5) / 4, olho, ombro: V(-0.2, 0.9, 0.04), costas: V(0, 0.84, -0.05) }));
  for (const golpe of [0, 1, 2] as const) for (let i = 0; i < 14; i++) l.push(pose({ t: i * 0.19, golpe, k: (i + 0.5) / 14, longe: 2.4, olho }));
  return l;
}
export const deitar = <T extends THREE.Object3D>(o: T): T => { o.rotation.x = Q; return o; };
