// As peças grandes que mais de uma ultimate usa.
import * as THREE from 'three';
import { aro, caixa, cil, engrenagem, extrudar, facho, luz, luz2, M, malha, type Facho } from './materiais';
import { gravada } from './selos';
import { TAU, V } from './obras';

export const junto = (...os: THREE.Object3D[]): THREE.Group => { const g = new THREE.Group(); g.add(...os); return g; };
export const em = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
/** A runa da obra gravada numa face virada para +Z. */
export const marca = (q: number, x = 0, y = 0, z = 0): THREE.Mesh => malha(new THREE.PlaneGeometry(q, q), gravada(), x, y, z);
/** Uma parede de cofre: chapa com moldura, rebites e a runa dos dois lados. A base fica em y = 0. */
export function parede(l: number, a: number, esp = 0.12): THREE.Group {
  const g = junto(caixa(l, a, esp, M.chapa, 0, a / 2, 0));
  for (const s of [1, -1]) {
    g.add(caixa(0.1, a + 0.06, esp + 0.06, M.latao, (s * l) / 2, a / 2, 0), caixa(l + 0.1, 0.1, esp + 0.06, M.latao, 0, a / 2 + (s * a) / 2, 0));
    const m = marca(Math.min(l, a) * 0.62, 0, a * 0.52, s * (esp / 2 + 0.006));
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
    for (const x of [-1, 1]) g.add(caixa(0.02, a * 0.7, 0.012, s > 0 ? luz : luz2, x * l * 0.4, a / 2, s * (esp / 2 + 0.004)));
    for (let i = 0; i < 6; i++) for (const y of [0.12, a - 0.12]) g.add(malha(new THREE.SphereGeometry(0.03, 8, 6), M.cobre, -l / 2 + 0.16 + (i * (l - 0.32)) / 5, y, (s * esp) / 2));
  }
  return g;
}
/** Um cano curvo por pontos. */
export const curvo = (pts: readonly (readonly [number, number, number])[], r: number, m: THREE.Material, n = 24): THREE.Mesh => malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 10), m);
/** Um cone de luz com a ponta na origem, aberto para +X. */
export function coneDeLuz(r: number, L: number, o: Facho = {}): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, L, 48, 1, true);
  g.translate(0, -L / 2, 0); g.rotateZ(Math.PI / 2);
  return new THREE.Mesh(g, facho({ deitado: true, some: 0.7, miolo: 0, ...o }));
}
/** A pétala dentada: nasce em y = 0 e termina em ponta. */
export function petala(l: number, a: number): THREE.Group {
  const lado: [number, number][] = [];
  const larg = (k: number) => (l / 2) * (0.42 + 0.58 * Math.sin(Math.min(1, k * 1.45) * Math.PI * 0.5)) * (k > 0.55 ? Math.sqrt(Math.max(0, 1 - ((k - 0.55) / 0.45) ** 2)) : 1);
  for (let i = 0; i <= 11; i++) { const k = i / 12; lado.push([larg(k), k * a]); if (k > 0.12) lado.push([larg(k + 0.05) + 0.075, (k + 0.075) * a]); }
  const s = new THREE.Shape(), t = new THREE.Shape();
  s.moveTo(-(lado[0] as [number, number])[0], 0);
  for (const [x, y] of lado) s.lineTo(x, y);
  s.lineTo(0, a);
  for (const [x, y] of [...lado].reverse()) s.lineTo(-x, y);
  t.moveTo(-larg(0) * 0.7, 0.06);
  for (let i = 0; i <= 14; i++) t.lineTo(larg(i / 14) * 0.74, 0.06 + (i / 14) * a * 0.86);
  for (let i = 14; i >= 0; i--) t.lineTo(-larg(i / 14) * 0.74, 0.06 + (i / 14) * a * 0.86);
  const g = junto(malha(extrudar(s, 0.04, 0.008), M.aco), malha(extrudar(t, 0.075, 0.01), M.latao));
  for (const f of [1, -1]) { const m = marca(l * 0.62, 0, a * 0.5, f * 0.05); if (f < 0) m.rotation.y = Math.PI; g.add(m, caixa(0.016, a * 0.26, 0.01, luz, 0, a * 0.16, f * 0.048)); }
  return g;
}
/** Uma sucata qualquer: engrenagem, chapa torta, parafuso ou mola. */
export function sucata(i: number): THREE.Object3D {
  const r = 0.09 + (i % 4) * 0.03;
  if (i % 4 === 1) return caixa(r * 2.2, 0.03, r * 1.5, M.chapa);
  if (i % 4 === 2) return junto(cil(0.03, 0.03, r * 2.4, M.aco, 8), em(cil(0.07, 0.07, 0.05, M.cobre, 6), 0, r * 1.2, 0));
  if (i % 4 === 3) return aro(r, 0.022, M.cobre);
  return engrenagem(r, 12, 0.04, i % 8 ? M.latao : M.aco, 0.5);
}
export const pernas = (n: number, faz: () => THREE.Object3D, giro = 0): THREE.Group => junto(...Array.from({ length: n }, (_, i) => { const g = faz(); g.rotation.y = giro + (i * TAU) / n; return g; }));
