// Marco 63 (23/12/2026, D-239): o assador da tecnomagia. Um construto tem dezenas de peças pequenas e uma máquina passa de
// cem; soltas na cena, cada uma seria um desenho, e três Artífices juntos derrubariam o quadro de todo mundo em volta.
// Aqui o modelo inteiro vira uma malha opaca e uma de luz, com um osso rígido por peça que se mexe: dois desenhos por
// modelo, de qualquer tamanho. Os ossos são achados sozinhos: a pose corre por várias amostras e quem muda de lugar
// ganha o dele. O esqueleto de moldes (`raiz`) é um só por modelo e serve a todas as cópias da cena, uma de cada vez.

import * as THREE from 'three';
import { marcaDe, type Marca } from './materiais';

export interface Molde<P> {
  readonly raiz: THREE.Object3D;
  /** Os ossos, com o pai sempre antes do filho. */
  readonly nos: readonly THREE.Object3D[];
  /** Quando cada osso entra na montagem (s) e de onde ele vem; `peca` marca o que cai quando ela desaba. */
  readonly nasce: readonly number[];
  readonly corpo: THREE.BufferGeometry | null;
  readonly veu: THREE.BufferGeometry | null;
  readonly mover: (p: P) => void;
  readonly triangulos: number;
}

/** Marca um nó como peça: entra na montagem no tempo dado e cai sozinho no desmonte. */
export function peca<T extends THREE.Object3D>(o: T, nasce = 0): T {
  o.userData.nasce = nasce;
  return o;
}

interface Local { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; v: boolean }
const localDe = (o: THREE.Object3D): Local => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible });
const mudou = (o: THREE.Object3D, l: Local): boolean => o.visible !== l.v || o.position.distanceToSquared(l.p) > 1e-9 || o.scale.distanceToSquared(l.s) > 1e-9 || Math.abs(o.quaternion.dot(l.q)) < 1 - 1e-8;

/** Os ossos do molde: a raiz, as peças e tudo o que se mexe em alguma amostra. */
function* acharOssos<P>(raiz: THREE.Object3D, mover: (p: P) => void, amostras: readonly P[]): Generator<void, THREE.Object3D[]> {
  const nos: THREE.Object3D[] = [];
  raiz.traverse((o) => { nos.push(o); });
  const antes = nos.map(localDe), move = new Set<THREE.Object3D>([raiz]);
  for (const p of amostras) {
    mover(p);
    nos.forEach((o, i) => { if (mudou(o, antes[i] as Local)) move.add(o); });
    yield;
  }
  for (const o of nos) if (o.userData.nasce !== undefined) move.add(o);
  return nos.filter((o) => move.has(o));
}

const TIPO: Record<NonNullable<Marca['veu']>['tipo'], number> = { liso: 0, casca: 1, runa: 2, facho: 3, laser: 4 };

interface Lote { pos: number[]; nor: number[]; uv: number[]; cor: number[]; mat: number[]; osso: number[]; idx: number[] }
const lote = (): Lote => ({ pos: [], nor: [], uv: [], cor: [], mat: [], osso: [], idx: [] });
const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), tinta = new THREE.Color();
/** Um gasto pequeno por vértice: o metal não fica liso como plástico. */
const gasto = (x: number, y: number, z: number): number => { const s = Math.sin(x * 91.7 + y * 47.3 + z * 73.1) * 43758.5; return 0.86 + 0.2 * (s - Math.floor(s)); };

function incluir(l: Lote, g: THREE.BufferGeometry, m: Marca, para: THREE.Matrix4, osso: number): void {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined, base = l.pos.length / 3;
  nm.getNormalMatrix(para);
  tinta.setHex(m.cor);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(para);
    n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
    l.pos.push(p.x, p.y, p.z);
    l.nor.push(n.x, n.y, n.z);
    l.osso.push(osso);
    if (m.veu) {
      l.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      // Na runa, a metade da direita (no espaço da face) é da segunda peça do par.
      l.mat.push(TIPO[m.veu.tipo], m.veu.a, m.veu.b, m.veu.cor);
    } else {
      const k = m.luz ? 1 : gasto(p.x, p.y, p.z);
      l.cor.push(tinta.r * k, tinta.g * k, tinta.b * k);
      l.mat.push(m.metal, m.rugoso, m.luz === 1 ? 1 : 0, m.luz === 2 ? 1 : 0);
    }
  }
  const direto = para.determinant() >= 0, total = g.index ? g.index.count : pos.count;
  for (let i = 0; i + 2 < total; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => base + (g.index ? g.index.getX(i + j) : i + j)) as [number, number, number];
    if (direto) l.idx.push(a, b, c); else l.idx.push(a, c, b);
  }
}

/** De 0 a 1 para inteiros de 8 bits, sem alocar por número (um modelo grande tem mais de cem mil). */
function inteiros<T extends Int8Array | Uint8Array>(para: T, de: readonly number[], vezes: number): T {
  for (let i = 0; i < de.length; i++) para[i] = Math.round(Math.min(1, de[i] as number) * vezes);
  return para;
}
function* geometria(l: Lote, veu: boolean): Generator<void, THREE.BufferGeometry | null> {
  const total = l.pos.length / 3;
  if (!total) return null;
  const g = new THREE.BufferGeometry(), ossos = new Uint16Array(total * 4), pesos = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) { ossos[i * 4] = l.osso[i] as number; pesos[i * 4] = 255; }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.pos), 3));
  yield;
  g.setAttribute('normal', new THREE.BufferAttribute(inteiros(new Int8Array(l.nor.length), l.nor, 127), 3, true));
  yield;
  if (veu) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(l.uv), 2));
  else g.setAttribute('color', new THREE.BufferAttribute(inteiros(new Uint8Array(l.cor.length), l.cor, 255), 3, true));
  yield;
  g.setAttribute('tecMat', veu ? new THREE.BufferAttribute(new Float32Array(l.mat), 4) : new THREE.BufferAttribute(inteiros(new Uint8Array(l.mat.length), l.mat, 255), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ossos, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(pesos, 4, true));
  g.setIndex(new THREE.BufferAttribute(total > 65535 ? new Uint32Array(l.idx) : new Uint16Array(l.idx), 1));
  return g;
}

/** Assa o modelo de uma vez. `amostras` são poses que, juntas, mexem tudo o que se mexe. */
export function assar<P>(raiz: THREE.Object3D, mover: (p: P) => void, amostras: readonly P[]): Molde<P> {
  const passos = assarAosPoucos(raiz, mover, amostras);
  for (;;) { const r = passos.next(); if (r.done) return r.value; }
}
/** O mesmo, em passos curtos: durante o jogo, o forno (forno.ts) dá uns poucos por quadro. */
export function* assarAosPoucos<P>(raiz: THREE.Object3D, mover: (p: P) => void, amostras: readonly P[]): Generator<void, Molde<P>> {
  const nos = yield* acharOssos(raiz, mover, amostras), indice = new Map(nos.map((o, i) => [o, i])), corpo = lote(), veu = lote(), rel = new THREE.Matrix4(), malhas: THREE.Mesh[] = [];
  raiz.traverse((o) => { if (o instanceof THREE.Mesh) malhas.push(o as THREE.Mesh); });
  for (const o of malhas) {
    // Do osso mais perto até a malha, multiplicando os lugares do caminho (o osso pode estar encolhido na amostra).
    rel.identity();
    let q: THREE.Object3D = o;
    while (!indice.has(q)) {
      q.updateMatrix();
      rel.premultiply(q.matrix);
      q = q.parent ?? raiz;
    }
    const m = marcaDe(o.material as THREE.Material), osso = indice.get(q) as number;
    const g = o.userData.faz ? (o.userData.faz as () => THREE.BufferGeometry)() : o.geometry;
    incluir(m.veu ? veu : corpo, g, m, rel, osso);
    g.dispose();
    yield;
  }
  // Sobra só o esqueleto: o que não é osso nem caminho até um osso sai, para mover custar pouco.
  const fica = new Set<THREE.Object3D>();
  raiz.traverse((o) => { if (indice.has(o) || o.userData.fica) for (let q: THREE.Object3D | null = o; q && !fica.has(q); q = q.parent) fica.add(q); });
  for (const o of [...fica]) for (const f of [...o.children]) if (!fica.has(f)) o.remove(f);
  const nasce = nos.map((o) => { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.nasce !== undefined) return q.userData.nasce as number; return -1; });
  yield;
  const doCorpo = yield* geometria(corpo, false);
  yield;
  const daLuz = yield* geometria(veu, true);
  return { raiz, nos, nasce, mover, corpo: doCorpo, veu: daLuz, triangulos: (corpo.idx.length + veu.idx.length) / 3 };
}

const v = new THREE.Vector3(), s = new THREE.Vector3(), giro = new THREE.Quaternion(), euler = new THREE.Euler(), m4 = new THREE.Matrix4();
const acaso = (i: number, k: number): number => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Como o modelo está neste quadro, além da pose: montando-se (s desde o começo) ou desabando (s desde a queda). */
export interface Montagem {
  origem?: THREE.Vector3 | undefined;
  placas?: readonly THREE.Matrix4[] | undefined;
  monta?: number | undefined;
  cai?: number | undefined;
  aberto?: number | undefined;
}
const pontoInicial = new THREE.Vector3(), giroInicial = new THREE.Quaternion(), escalaInicial = new THREE.Vector3();
const escalaFinal = new THREE.Vector3();

/**
 * Escreve nas matrizes `para` (16 por osso, no espaço do modelo) a pose que o molde tem agora. Na montagem, cada peça
 * chega de fora girando; na queda, cada uma cai para um lado, quica e some.
 */
export function escreverOssos(molde: Molde<never>, para: Float32Array, q: Montagem = {}): void {
  const { nos, nasce, raiz } = molde;
  raiz.updateMatrixWorld(true);
  const escondido = new Set<THREE.Object3D>();
  nos.forEach((o, i) => {
    let some = !o.visible;
    for (let a = o.parent; a && !some; a = a.parent) some = !a.visible || escondido.has(a);
    if (some) {
      escondido.add(o);
      para.fill(0, i * 16, i * 16 + 15);
      para[i * 16 + 15] = 1;
      return;
    }
    m4.copy(o.matrixWorld);
    const n0 = nasce[i] as number;
    const de = q.placas && q.placas[o.userData.placa as number];
    if (q.monta !== undefined && de) {
      // O primeiro quadro reproduz a transformação da própria placa no rig.
      // Ela se solta para fora, gira e trava na armação da máquina.
      const t = Math.max(0,Math.min(1,(q.monta-n0)/.74)), k=t*t*(3-2*t);
      de.decompose(pontoInicial,giroInicial,escalaInicial);
      m4.decompose(v,giro,escalaFinal);
      const arco = Math.sin(t*Math.PI), lado = Math.sign(v.x);
      pontoInicial.lerp(v,k);
      pontoInicial.x += lado*arco*.33;
      pontoInicial.y += arco*.23;
      pontoInicial.z += arco*.34;
      m4.compose(pontoInicial,giroInicial.slerp(giro,k),escalaInicial.lerp(escalaFinal,k));
    } else if (q.monta !== undefined && (n0 >= 0 || q.placas)) {
      const k = saidaDaPeca((q.monta - (n0>=0 ? n0 : .28)) / 0.42);
      if (k < 1) {
        v.setFromMatrixPosition(m4);
        const fora = Math.max(0.2, Math.hypot(v.x, v.z)), longe = (1 - k) * 0.9;
        s.set((v.x / fora) * longe, (0.5 + v.y * 0.4) * longe, (v.z / fora) * longe).add(v);
        if (q.origem) {
          s.copy(q.origem).lerp(v,k);
          s.y += k * (1-k) * 1.3;
        }
        girarEm(m4, v, s, euler.set(0, (1 - k) * 2.4, 0), Math.max(0.001, k));
      }
    }
    if (q.cai !== undefined && i > 0) {
      const t = q.cai, r = (k: number) => acaso(i, k) - 0.5;
      v.setFromMatrixPosition(m4);
      const h = v.y, vy = 0.6 + acaso(i, 3) * 1.4, chao = Math.min(h, 0.08), some2 = Math.max(0, 1 - Math.max(0, t - 0.5) / 0.5);
      let y = h + vy * t - 5.5 * t * t;
      if (y < chao) y = chao + Math.abs(Math.sin(t * 9 + i)) * 0.08 * Math.max(0, 1 - t);
      s.set(v.x + (v.x * 0.9 + r(1) * 1.4) * Math.min(t, 0.7), y, v.z + (v.z * 0.9 + r(2) * 1.4) * Math.min(t, 0.7));
      girarEm(m4, v, s, euler.set(r(4) * 6 * t, r(5) * 4 * t, r(6) * 6 * t), Math.max(0.0001, some2));
    }
    m4.toArray(para, i * 16);
  });
}
const saidaDaPeca = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const ida = new THREE.Matrix4(), volta = new THREE.Matrix4();
/** Gira e encolhe `m` em volta de `de` e leva esse ponto até `ate`. */
function girarEm(m: THREE.Matrix4, de: THREE.Vector3, ate: THREE.Vector3, e: THREE.Euler, escala: number): void {
  volta.makeTranslation(-de.x, -de.y, -de.z);
  ida.compose(ate, giro.setFromEuler(e), s2.setScalar(escala));
  m.premultiply(volta).premultiply(ida);
}
const s2 = new THREE.Vector3();
