// O Braço de Colosso (23/12/2026): o mesmo braço serve nele, onde é grande demais, e no exoesqueleto, que é o dono dele.
// Cada parte aponta para +Z e tem as costas para +Y; os dedos fecham para -Y. A pose sai de um ponto só: onde o punho está.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aro, caixa, cil, engrenagem, luz, M, malha, placa, tubo } from './materiais';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const junto = (...os: THREE.Object3D[]): THREE.Group => { const g = new THREE.Group(); g.add(...os); return g; };
const em = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const Q = Math.PI / 2;

/** Junta as malhas de cada material numa só: os exoesqueletos têm centenas de peças pequenas. */
export function fundir(raiz: THREE.Object3D): THREE.Group {
  const g = junto(raiz), por = new Map<THREE.Material, THREE.BufferGeometry[]>(), r = new THREE.Group();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a);
    q.applyMatrix4(m.matrixWorld);
    const l = por.get(m.material as THREE.Material);
    if (l) l.push(q); else por.set(m.material as THREE.Material, [q]);
    m.geometry.dispose();
  });
  for (const [m, l] of por) r.add(malha(mergeGeometries(l), m));
  return r;
}

export interface Braco { ombro: THREE.Group; alto: THREE.Group; cotovelo: THREE.Group; ante: THREE.Group; mao: THREE.Group; dedos: (k: number) => void; L1: number; L2: number; LM: number }
/** `lado`: -1 é o direito (o polegar fica para dentro). `cano`: o antebraço vira a culatra do Canhão, e o punho corre nela. */
export function fazerBraco(s: number, lado: 1 | -1 = -1, cano = false): Braco {
  const L1 = 0.52 * s, L2 = 0.6 * s, LM = 0.24 * s;
  const roda = (r: number, e: number, m: THREE.Material, x: number, furo = 0.5) => em(engrenagem(r * s, 16, e * s, m, furo), x * s, 0, 0, 0, Q);
  const eixo = (r: number, h: number, m: THREE.Material) => em(cil(r * s, r * s, h * s, m, 20), 0, 0, 0, 0, 0, Q);
  const deitado = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, n = 14) => em(cil(r0 * s, r1 * s, h * s, m, n), x * s, y * s, z * s, Q);
  const anel = (r: number, t: number, m: THREE.Material, z: number) => em(aro(r * s, t * s, m), 0, 0, z * s);
  // o ombro: a cúpula de chapa com a roda dentada do lado de fora
  const cupula = malha(new THREE.SphereGeometry(0.27 * s, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), M.chapa);
  const ombro = fundir(junto(em(cupula, 0, 0.02 * s, 0), em(aro(0.265 * s, 0.026 * s, M.latao), 0, -0.02 * s, 0, Q), roda(0.2, 0.06, M.latao, lado * 0.23), roda(0.16, 0.05, M.aco, -lado * 0.2), eixo(0.075, 0.56, M.escuro), em(aro(0.105 * s, 0.014 * s, luz), lado * 0.275 * s, 0, 0, 0, Q),
    ...[0.5, 1.6, 2.7, 3.8, 4.9, 6].map((a) => malha(new THREE.SphereGeometry(0.02 * s, 8, 6), M.cobre, Math.cos(a) * 0.235 * s, 0.13 * s, Math.sin(a) * 0.235 * s))));
  // o braço: dois pistões e a haste de luz que os segura
  const alto = fundir(junto(...[1, -1].flatMap((l) => [deitado(0.05, 0.05, 0.24, M.escuro, l * 0.1, 0, 0.2), deitado(0.03, 0.03, 0.44, M.aco, l * 0.1, 0, 0.28)]), deitado(0.024, 0.024, 0.42, luz, 0, 0, 0.27, 10), caixa(0.2 * s, 0.05 * s, 0.3 * s, M.chapa, 0, 0.1 * s, 0.27 * s), caixa(0.22 * s, 0.03 * s, 0.05 * s, M.latao, 0, 0.12 * s, 0.16 * s), caixa(0.22 * s, 0.03 * s, 0.05 * s, M.latao, 0, 0.12 * s, 0.38 * s), anel(0.1, 0.02, M.cobre, 0.12), anel(0.1, 0.02, M.cobre, 0.42)));
  const cotovelo = fundir(junto(roda(0.16, 0.07, M.latao, lado * 0.13), roda(0.13, 0.06, M.aco, -lado * 0.13), eixo(0.09, 0.3, M.escuro), em(aro(0.075 * s, 0.013 * s, luz), lado * 0.17 * s, 0, 0, 0, Q)));
  // o antebraço: um barril que engrossa até o pulso
  const chapas = (z: number, l: number, a: number, r: number) => [0, 2.1, -2.1].map((g) => { const p = junto(em(placa(l * s, a * s, 0.05 * s), 0, r * s, z * s, -Q)); p.rotation.z = g; return p; });
  const ante = cano
    ? fundir(junto(em(tubo([[0.1, 0.02], [0.19, 0.05], [0.2, 0.2], [0.17, 0.24], [0.17, 0.42], [0.21, 0.46], [0.22, 0.6], [0.16, 0.6], [0.15, 0.4]].map(([r, z]) => [r! * s, z! * s] as [number, number]), M.escuro), 0, 0, 0), ...chapas(0.33, 0.24, 0.42, 0.21), anel(0.215, 0.028, M.latao, 0.58), anel(0.2, 0.022, M.latao, 0.1), em(engrenagem(0.27 * s, 18, 0.05 * s, M.latao, 0.7), 0, 0, 0.23 * s), ...[1, -1].map((l) => caixa(0.012 * s, 0.03 * s, 0.3 * s, luz, l * 0.19 * s, -0.04 * s, 0.33 * s))))
    : fundir(junto(tubo([[0.08, 0.02], [0.13, 0.05], [0.17, 0.2], [0.21, 0.4], [0.2, 0.54], [0.15, 0.6]].map(([r, z]) => [r! * s, z! * s] as [number, number]), M.escuro), ...chapas(0.33, 0.27, 0.48, 0.2), anel(0.205, 0.026, M.latao, 0.53), anel(0.15, 0.022, M.latao, 0.09), ...[1.05, -1.05].map((g) => deitado(0.026, 0.026, 0.42, M.cobre, Math.sin(g) * 0.2, Math.cos(g) * 0.2, 0.32, 10)), ...[0.75, -0.75].map((g) => deitado(0.011, 0.011, 0.4, luz, Math.sin(g) * 0.225, Math.cos(g) * 0.225, 0.32, 8))));
  // a mão: a palma, três dedos grossos e o polegar
  const mao = new THREE.Group(), h = 1.24, juntas: { o: THREE.Object3D; q: number }[] = [];
  const palma = fundir(junto(deitado(0.12, 0.13, 0.1, M.escuro, 0, 0, 0.02, 20), caixa(0.44 * s, 0.17 * s, 0.24 * s, M.bruto, 0, 0, 0.18 * s), caixa(0.48 * s, 0.09 * s, 0.1 * s, M.latao, 0, 0.06 * s, 0.28 * s), caixa(0.34 * s, 0.03 * s, 0.13 * s, M.escuro, 0, 0.09 * s, 0.15 * s), em(aro(0.055 * s, 0.013 * s, luz), 0, 0.107 * s, 0.15 * s, Q), ...(cano ? [deitado(0.085, 0.085, 0.5, M.aco, 0, 0, -0.22, 18), anel(0.088, 0.012, luz, -0.05)] : [])));
  palma.children.forEach((o) => { (o as THREE.Mesh).geometry.scale(h, h, cano ? 1 : h); });
  mao.add(palma);
  const falange = (l: number, a: number, c: number, ponta: boolean) => fundir(junto(caixa(l, a, c * 0.94, M.bruto, 0, 0, c / 2), caixa(l * 1.08, a * 0.5, c * 0.3, ponta ? M.latao : M.cobre, 0, a * 0.32, c * 0.74), em(cil(a * 0.5, a * 0.5, l * 1.1, M.escuro, 12), 0, 0, 0, 0, 0, Q), ...(ponta ? [] : [caixa(l * 0.24, 0.01 * s, c * 0.5, luz, 0, a * 0.5, c * 0.36)])));
  for (const x of [-0.155, 0, 0.155]) {
    let pai: THREE.Object3D = mao;
    for (const [i, [c, q]] of ([[0.19, 1.45], [0.16, 1.7]] as const).entries()) { const n = new THREE.Group(); n.position.set(i ? 0 : x * s * h, i ? 0 : 0.01 * s, i ? 0.19 * s * h : 0.31 * s * (cano ? 1 : h)); n.add(falange(0.135 * s * h, (0.135 - i * 0.015) * s * h, c * s * h, !!i)); pai.add(n); juntas.push({ o: n, q }); pai = n; }
  }
  let pai: THREE.Object3D = mao;
  for (const [i, c] of [0.17, 0.14].entries()) { const n = new THREE.Group(); n.position.set(i ? 0 : -lado * 0.22 * s * h, i ? 0 : -0.07 * s * h, i ? 0.17 * s * h : 0.12 * s * h); if (!i) n.rotation.y = -lado * 0.85; n.add(falange(0.12 * s * h, (0.125 - i * 0.015) * s * h, c * s * h, !!i)); pai.add(n); juntas.push({ o: n, q: i ? 0.9 : 0.55 }); pai = n; }
  const giros = juntas.map((j) => j.o.rotation.y);
  const dedos = (k: number): void => juntas.forEach((j, i) => { j.o.rotation.set(j.q * k, (giros[i] as number) * (1 - k * 1.25), 0); });
  dedos(0.85);
  return { ombro, alto, cotovelo, ante, mao, dedos, L1, L2, LM };
}

const mz = new THREE.Matrix4(), ex = V(), ey = V();
/** Põe a parte em `pos`, com +Z em `z` e as costas o mais perto possível de `y`. */
export function rumo(o: THREE.Object3D, pos: THREE.Vector3, z: THREE.Vector3, y: THREE.Vector3): void {
  ex.crossVectors(y, z);
  if (ex.lengthSq() < 1e-6) ex.set(1, 0, 0);
  ex.normalize();
  ey.crossVectors(z, ex);
  o.quaternion.setFromRotationMatrix(mz.makeBasis(ex, ey, z));
  o.position.copy(pos);
}
export interface Dobra { meio: THREE.Vector3; fim: THREE.Vector3; d1: THREE.Vector3; d2: THREE.Vector3; costas: THREE.Vector3 }
/** Duas hastes entre `a` e `t`: onde fica a dobra, que aponta para `polo`. */
export function dobrar(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, polo: THREE.Vector3): Dobra {
  const d = t.clone().sub(a), L = Math.min(l1 + l2 - 0.004, Math.max(Math.abs(l1 - l2) + 0.03, d.length()));
  d.normalize();
  const costas = polo.clone().addScaledVector(d, -polo.dot(d));
  if (costas.lengthSq() < 1e-4) costas.set(0, 0.3, -1).addScaledVector(d, d.z - 0.3 * d.y);
  costas.normalize();
  const cos = Math.max(-1, Math.min(1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)));
  const meio = a.clone().addScaledVector(d, l1 * cos).addScaledVector(costas, l1 * Math.sqrt(1 - cos * cos)), fim = a.clone().addScaledVector(d, L);
  return { meio, fim, d1: meio.clone().sub(a).normalize(), d2: fim.clone().sub(meio).normalize(), costas };
}
/** O braço inteiro: do ombro `a` até o centro do punho em `t`. `fora` empurra a mão pelo pulso (o golpe do Bate-Estaca). */
export type Juntas = Record<'ombro' | 'alto' | 'cotovelo' | 'ante' | 'mao', THREE.Object3D>;
export function dispor(j: Juntas, b: Braco, a: THREE.Vector3, t: THREE.Vector3, polo: THREE.Vector3, esc = 1, fora = 0, rola = 0): Dobra {
  const q = dobrar(a, t, b.L1 * esc, (b.L2 + b.LM) * esc, polo);
  rumo(j.ombro, a, V(0, 0, 1), V(0, 1, 0));
  rumo(j.alto, a, q.d1, q.costas);
  rumo(j.cotovelo, q.meio, q.d2, q.costas);
  rumo(j.ante, q.meio, q.d2, q.costas);
  rumo(j.mao, q.meio.clone().addScaledVector(q.d2, b.L2 * esc + fora), q.d2, q.costas);
  if (rola) j.mao.rotateZ(rola);
  for (const o of [j.ombro, j.alto, j.cotovelo, j.ante, j.mao]) o.scale.setScalar(esc);
  return q;
}

/** Quadros-chave de uma pose: `bate` acelera até o fim, `solta` freia. */
export type Quadro = readonly [number, readonly number[], ('bate' | 'solta')?];
export function chave(c: number, qs: readonly Quadro[]): number[] {
  const pri = qs[0] as Quadro;
  if (c <= pri[0]) return [...pri[1]];
  for (let i = 1; i < qs.length; i++) {
    const a = qs[i - 1] as Quadro, b = qs[i] as Quadro;
    if (c > b[0]) continue;
    const k = (c - a[0]) / (b[0] - a[0]), e = b[2] === 'bate' ? k * k * k : b[2] === 'solta' ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k);
    return b[1].map((v, j) => (a[1][j] as number) + (v - (a[1][j] as number)) * e);
  }
  return [...(qs[qs.length - 1] as Quadro)[1]];
}
