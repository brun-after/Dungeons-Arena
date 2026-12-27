// 27/12/2026 (D-256): o que cresce nos dragões: lascas de vidro, cristais de gelo, engrenagens e bobinas, cogumelos e sacos
// de esporo, colunas e ameias. Todas nascem de pé (+y), com a frente em +z, para `Pele.cravar` as pôr no couro.

import * as THREE from 'three';
import { anel, caixa, esfera, seg, sorteio, torno, V } from '../../sombrio-base';
import { espora } from './corpo';

type M = THREE.Material;
export const escalado = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.scale.set(x, y, z); return o; };
export const por = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

/** Uma prisma de faces retas, lascado na ponta (vidro, gelo, ametista). `deita` verga a ponta para trás. */
export function lasca(altura: number, raio: number, m: M, r: () => number, o: { lados?: number; achata?: number; deita?: number; ombro?: number } = {}): THREE.Mesh {
  const n = o.lados ?? 5, ombro = o.ombro ?? 0.62, achata = o.achata ?? 1, deita = o.deita ?? 0;
  const aneis = [[0, 0.72], [0.3, 1], [ombro, 0.72 + r() * 0.12]] as const, pos: number[] = [], uv: number[] = [];
  const giro = r() * 6, tortos = Array.from({ length: n }, () => 0.82 + r() * 0.36), pico = V((r() - 0.5) * raio * 0.6, altura, -deita * altura);
  const no = (k: number, j: number) => { const [t, f] = aneis[k] ?? [0, 1], a = giro + (j % n) / n * Math.PI * 2, q = raio * f * (tortos[j % n] ?? 1); return V(Math.cos(a) * q * achata, t * altura, Math.sin(a) * q - deita * altura * t * t); };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => { for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); uv.push(p.x * 2 + p.z, p.y * 2); } };
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < 2; k++) { tri(no(k, j), no(k + 1, j), no(k, j + 1)); tri(no(k, j + 1), no(k + 1, j), no(k + 1, j + 1)); }
    tri(no(2, j), pico, no(2, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

/** Um tufo de lascas abertas em leque, a do meio mais alta. */
export function tufo(n: number, altura: number, raio: number, m: M, semente: number, abre = 0.55, achata = 1): THREE.Group {
  const g = new THREE.Group(), r = sorteio(semente);
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n - 1)) * Math.PI * 2 + r(), f = i ? 0.45 + r() * 0.35 : 1, k = i ? abre * (0.7 + r() * 0.6) : 0;
    g.add(por(lasca(altura * f, raio * (0.6 + 0.4 * f), m, r, { achata }), Math.cos(a) * raio * (i ? 0.8 : 0), 0, Math.sin(a) * raio * (i ? 0.8 : 0), Math.sin(a) * k, 0, -Math.cos(a) * k));
  }
  return g;
}

/** A placa do dorso: uma lâmina larga e curva, de gume para a frente e ponta para trás. */
export function lamina(altura: number, largura: number, m: M, grossura = 0.18, curva = 0.55): THREE.Mesh {
  return espora(V(0, -0.02, 0), V(0, altura * 0.72, largura * 0.1), V(0, altura, -altura * curva), largura, m, 8, grossura, 6);
}

/** A engrenagem deitada (o eixo em +y): o aro, os dentes, os raios e o cubo. */
export function engrenagem(r: number, m: M, cubo: M, dentes = 10): THREE.Group {
  const g = new THREE.Group(), a = r * 0.2;
  g.add(torno([[r * 0.68, -a / 2], [r, -a / 2], [r, a / 2], [r * 0.68, a / 2], [r * 0.68, -a / 2]], m, 24));
  for (let i = 0; i < dentes; i++) { const t = (i / dentes) * Math.PI * 2; g.add(por(caixa(r * 0.26, a * 0.92, r * 0.3, m), Math.cos(t) * r * 1.1, 0, Math.sin(t) * r * 1.1, 0, -t, 0)); }
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2; g.add(por(caixa(r * 0.7, a * 0.6, r * 0.15, m), Math.cos(t) * r * 0.38, 0, Math.sin(t) * r * 0.38, 0, -t, 0)); }
  g.add(escalado(torno([[0, -0.6], [0.24, -0.6], [0.24, 0.5], [0.12, 0.7], [0, 0.7]], cubo, 12), r, a * 1.3, r));
  return g;
}

/** A bobina: o poste isolado, as voltas de cobre e a esfera que solta o raio. */
export function bobina(altura: number, r: number, ferro: M, cobre: M, luz: M): THREE.Group {
  const g = new THREE.Group();
  g.add(escalado(torno([[1.5, 0], [1.5, 0.08], [0.8, 0.13], [0.62, 0.8], [0.9, 0.84], [0, 0.86]], ferro, 12), r, altura, r));
  for (let i = 0; i < 5; i++) g.add(por(anel(r * 1.12, r * 0.24, cobre), 0, altura * (0.2 + i * 0.12), 0, Math.PI / 2));
  g.add(por(new THREE.Mesh(esfera(r * 0.95, 12, 8), luz), 0, altura * 0.98, 0));
  return g;
}

/** O cogumelo: o pé torto, o chapéu de aba virada com as pintas e as lamelas. */
export function chapeu(r: number, topo: M, pe: M, pinta: M, semente: number): THREE.Group {
  const g = new THREE.Group(), s = sorteio(semente), h = r * (0.9 + s() * 0.7), dx = (s() - 0.5) * r * 0.6;
  g.add(por(escalado(torno([[0.42, -0.5], [0.27, -0.1], [0.24, 0.3], [0.36, 0.5]], pe, 9), r, h * 1.15, r), dx * 0.4, h * 0.45, 0, 0, 0, -dx * 0.4));
  const c = new THREE.Group();
  c.add(escalado(torno([[0.02, 0.5], [0.42, 0.44], [0.78, 0.2], [1, -0.14], [0.98, -0.26], [0.86, -0.22]], topo, 18), r, r * 1.05, r), escalado(torno([[0.86, -0.22], [0.5, -0.06], [0.2, -0.04]], pe, 18), r, r * 1.05, r));
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + s(), k = 0.3 + 0.42 * ((i * 0.37) % 1); c.add(por(escalado(new THREE.Mesh(esfera(r * (0.09 + s() * 0.07), 8, 6), pinta), 1, 0.55, 1), Math.cos(a) * r * k, r * (0.5 - 0.42 * k * k - 0.02), Math.sin(a) * r * k)); }
  g.add(por(c, dx, h, 0, (s() - 0.5) * 0.5, 0, (s() - 0.5) * 0.5));
  return g;
}

/** A coluna canelada, partida no alto, com a base e o capitel. */
export function coluna(altura: number, r: number, m: M, quebrada: boolean, semente = 1): THREE.Group {
  const g = new THREE.Group(), n = seg(24, 12), pos: number[] = [], idx: number[] = [], uv: number[] = [], s = sorteio(semente);
  const altos = Array.from({ length: n }, (_, j) => (quebrada ? 0.86 + 0.14 * Math.sin(j * 0.8 + semente) * s() - (j % 5 === 0 ? 0.08 : 0) : 1));
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= n; j++) {
    const a = (j / n) * Math.PI * 2, q = r * (j % 2 ? 0.88 : 1) * (1 - 0.12 * i / 3) * (i === 3 ? 0.98 : 1);
    pos.push(Math.cos(a) * q, altura * (i / 3) * (i === 3 ? altos[j % n] ?? 1 : 1), Math.sin(a) * q);
    uv.push(j / n * 2, i / 3 * 2);
    if (i < 3 && j < n) { const k = i * (n + 1) + j, w = k + n + 1; idx.push(k, w, k + 1, k + 1, w, w + 1); }
  }
  const topo = pos.length / 3;
  pos.push(0, altura * 0.84, 0); uv.push(0.5, 0.5);
  for (let j = 0; j < n; j++) idx.push(topo, 3 * (n + 1) + j + 1, 3 * (n + 1) + j);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, m));
  g.add(escalado(torno([[0, 0], [1.4, 0], [1.4, 0.4], [1.22, 0.5], [1.3, 0.8], [1.02, 1]], m, 16), r, r * 0.6, r));
  if (!quebrada) g.add(por(escalado(torno([[0.86, 0], [1, 0.3], [1.35, 0.7], [1.35, 1], [0, 1]], m, 16), r, r * 0.6, r), 0, altura - r * 0.1, 0), por(caixa(r * 3, r * 0.34, r * 3, m), 0, altura + r * 0.62, 0));
  return g;
}

/** Um pano de muralha: as fiadas de pedra desencontradas e duas ameias, com uma faltando. */
export function ameia(largura: number, altura: number, fundo: number, m: M, semente: number): THREE.Group {
  const g = new THREE.Group(), s = sorteio(semente), fiadas = 3, a = altura * 0.62 / fiadas;
  for (let i = 0; i < fiadas; i++) for (let j = 0; j < 3; j++) {
    const l = largura / 3, x = (j - 1) * l + (i % 2 ? l * 0.22 : 0) * (j === 2 ? 0 : 1);
    g.add(por(caixa(l * 0.95, a * 0.92, fundo * (0.9 + s() * 0.16), m), x, a * (i + 0.5) - altura * 0.08, 0, 0, (s() - 0.5) * 0.12, (s() - 0.5) * 0.05));
  }
  for (const j of [-1, 0, 1]) if (j || semente % 2) g.add(por(caixa(largura * 0.26, altura * (0.32 - (j === 1 ? 0.1 : 0) * s()), fundo * 0.94, m), j * largura * 0.36, altura * 0.72, 0, (s() - 0.5) * 0.1, 0, (s() - 0.5) * 0.1));
  return g;
}
