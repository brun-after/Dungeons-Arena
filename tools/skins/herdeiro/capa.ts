// A capa e a gola do Herdeiro Carmesim (28/12/2026, D-260). A capa é uma superfície só: nasce nos fechos da clavícula, cobre os
// ombros até o cotovelo (é o mantelete da arte) e cai pelas costas até a barra, jogada para a esquerda dele, com o bico da
// frente mais baixo. Escura e adamascada por fora, vermelha por dentro, com o galão duplo de ouro em toda a volta.
// A forma são oito linhas de controle, de cima para baixo, cada uma da beira direita dele à esquerda, pelas costas.

import * as THREE from 'three';
import { em01, entre, GALAO, passo, sino, V, type Barro, type P3, type PesosEm } from './escultor';
import { osso, pesosDaColuna } from './corpo';

const OMBROS = [(osso('upperarm_l')[0] + osso('upperarm_r')[0]) / 2, (osso('upperarm_l')[2] + osso('upperarm_r')[2]) / 2] as const;
const EIXO = V(osso('upperarm_l')[0] - osso('upperarm_r')[0], 0, osso('upperarm_l')[2] - osso('upperarm_r')[2]).normalize();
/** Do corpo (à esquerda, altura, à frente dos ombros) para o mundo. */
const nosOmbros = ([a, y, f]: P3): THREE.Vector3 => V(OMBROS[0] + a * EIXO.x - f * EIXO.z, y, OMBROS[1] + a * EIXO.z + f * EIXO.x);
const espelhada = (l: readonly P3[]): P3[] => [...l, ...l.slice(0, -1).reverse().map(([a, y, f]): P3 => [-a, y, f])];

const LINHAS: THREE.Vector3[][] = [
  espelhada([[-0.06, 1.447, 0.142], [-0.098, 1.464, 0.095], [-0.106, 1.48, 0.045], [-0.072, 1.49, -0.012], [0, 1.494, -0.035]]).map(nosOmbros),
  espelhada([[-0.108, 1.412, 0.163], [-0.168, 1.464, 0.092], [-0.192, 1.484, 0.0], [-0.12, 1.47, -0.086], [0, 1.46, -0.114]]).map(nosOmbros),
  espelhada([[-0.196, 1.342, 0.153], [-0.262, 1.392, 0.088], [-0.284, 1.41, -0.01], [-0.2, 1.38, -0.128], [0, 1.352, -0.156]]).map(nosOmbros),
  espelhada([[-0.293, 1.243, 0.088], [-0.325, 1.262, 0.03], [-0.332, 1.264, -0.06], [-0.232, 1.235, -0.17], [0, 1.21, -0.19]]).map(nosOmbros),
  ([[-0.33, 1.08, -0.15], [-0.37, 1.05, -0.3], [-0.29, 1.04, -0.365], [-0.14, 1.03, -0.36], [0.03, 1.02, -0.335], [0.2, 1.03, -0.3], [0.345, 1.04, -0.22], [0.395, 1.05, -0.12], [0.39, 1.05, -0.03]] as P3[]).map((p) => V(...p)),
  ([[-0.31, 0.82, -0.3], [-0.29, 0.8, -0.37], [-0.18, 0.78, -0.405], [-0.04, 0.77, -0.395], [0.11, 0.77, -0.37], [0.28, 0.77, -0.32], [0.43, 0.77, -0.22], [0.49, 0.76, -0.09], [0.47, 0.75, 0.02]] as P3[]).map((p) => V(...p)),
  ([[-0.24, 0.56, -0.36], [-0.2, 0.54, -0.42], [-0.08, 0.52, -0.445], [0.06, 0.51, -0.44], [0.21, 0.5, -0.415], [0.38, 0.5, -0.35], [0.54, 0.5, -0.23], [0.61, 0.48, -0.08], [0.555, 0.43, 0.07]] as P3[]).map((p) => V(...p)),
  ([[-0.17, 0.33, -0.4], [-0.11, 0.33, -0.47], [0.02, 0.32, -0.49], [0.17, 0.32, -0.48], [0.33, 0.31, -0.45], [0.51, 0.3, -0.37], [0.67, 0.28, -0.23], [0.72, 0.21, -0.07], [0.64, 0.1, 0.09]] as P3[]).map((p) => V(...p)),
];

// A direita dele: a beira vem mais para a frente do peito e o pano cobre o braço, que está recuado.
for (const [i, j, p] of [[2, 0, [-0.158, 1.346, 0.165]], [3, 0, [-0.238, 1.248, 0.118]], [2, 1, [-0.246, 1.396, 0.096]], [3, 1, [-0.31, 1.262, 0.036]], [3, 2, [-0.342, 1.262, -0.075]], [4, 0, [-0.33, 1.07, -0.1]]] as const) LINHAS[i]?.splice(j, 1, i === 4 ? V(...p) : nosOmbros([p[0], p[1], p[2]]));

/** O quanto a capa se afasta em cada lugar para o corpo não a furar (uma grade por `s` e `t`). */
const GS = 72, GT = 72;
let empurra: Float32Array | undefined;
export function vestirSobre(corpo: readonly Barro[], folga: number): void {
  const g = new Float32Array((GS + 1) * (GT + 1));
  for (let j = 0; j <= GT; j++) for (let i = 0; i <= GS; i++) {
    const s = i / GS, t = j / GT, n = normalDe(lisa, s, t), p = lisa(s, t);
    let sai = 0;
    for (let v = 0; v < 8; v++) {
      const d = Math.min(...corpo.map((b) => b.d(p.x + n.x * sai, p.y + n.y * sai, p.z + n.z * sai)));
      if (d >= folga) break;
      sai += Math.max(0.002, folga - d);
    }
    g[j * (GS + 1) + i] = Math.min(0.12, sai) * passo(0.02, 0.1, t);
  }
  // espalha: o pano não tem quina onde o corpo o empurra
  for (let v = 0; v < 10; v++) {
    const a = g.slice(), em = (i: number, j: number) => a[Math.min(GT, Math.max(0, j)) * (GS + 1) + Math.min(GS, Math.max(0, i))] ?? 0;
    for (let j = 0; j <= GT; j++) for (let i = 0; i <= GS; i++) g[j * (GS + 1) + i] = Math.max(em(i, j) * (v < 5 ? 1 : 0), (em(i, j) * 2 + em(i - 1, j) + em(i + 1, j) + em(i, j - 1) + em(i, j + 1)) / 6);
  }
  empurra = g;
}
function afasta(s: number, t: number): number {
  if (!empurra) return 0;
  const x = em01(s) * GS, y = em01(t) * GT, i = Math.min(GS - 1, Math.floor(x)), j = Math.min(GT - 1, Math.floor(y)), a = x - i, b = y - j, g = empurra, w = GS + 1;
  return entre(entre(g[j * w + i] ?? 0, g[j * w + i + 1] ?? 0, a), entre(g[(j + 1) * w + i] ?? 0, g[(j + 1) * w + i + 1] ?? 0, a), b);
}

const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Uma linha de controle lida em `s`; nas pontas, a reta continua (a beira não encolhe). */
function naLinha(l: readonly THREE.Vector3[], s: number): THREE.Vector3 {
  const n = l.length - 1, f = Math.min(n - 1e-6, Math.max(0, s * n)), i = Math.floor(f), t = f - i;
  const em = (k: number): THREE.Vector3 => {
    const v = l[Math.min(n, Math.max(0, k))] ?? V();
    if (k < 0) return v.clone().multiplyScalar(2).sub(l[1] ?? v);
    return k > n ? v.clone().multiplyScalar(2).sub(l[n - 1] ?? v) : v;
  };
  const a = em(i - 1), b = em(i), c = em(i + 1), d = em(i + 2);
  return V(cr(a.x, b.x, c.x, d.x, t), cr(a.y, b.y, c.y, d.y, t), cr(a.z, b.z, c.z, d.z, t));
}
const lisa = (s: number, t: number): THREE.Vector3 => naLinha(LINHAS.map((l) => naLinha(l, s)), t);
function normalDe(f: (s: number, t: number) => THREE.Vector3, s: number, t: number): THREE.Vector3 {
  const e = 2e-3, s0 = Math.max(0, s - e), s1 = Math.min(1, s + e), t0 = Math.max(0, t - e), t1 = Math.min(1, t + e);
  return f(s1, t).sub(f(s0, t)).cross(f(s, t1).sub(f(s, t0))).normalize();
}
/** As dobras: canais que nascem embaixo dos ombros e se abrem até a barra, desencontrados. */
function dobra(s: number, t: number): number {
  const cresce = passo(0.36, 1, t), torto = s + 0.012 * Math.sin(t * 7 + s * 9);
  const funda = Math.sin(torto * 31 + 0.6) * 0.6 + Math.sin(torto * 19 + 2.1) * 0.4, fina = Math.sin(torto * 67 + 1.2 + t * 2);
  const nosOmbrosFina = sino(t - 0.28, 0.14) * Math.sin(s * 52 + t * 14) * 0.0028;
  return (funda * 0.026 + fina * 0.005) * cresce * (0.45 + 0.55 * passo(0, 0.1, s) * passo(1, 0.9, s)) + nosOmbrosFina;
}
/** O ponto da capa: `s` da beira direita à esquerda, `t` da gola à barra, `sai` para fora do pano. */
export function naCapa(s: number, t: number, sai = 0): THREE.Vector3 {
  return lisa(s, t).addScaledVector(normalDe(lisa, s, t), dobra(s, t) + afasta(s, t) + sai);
}
export const normalDaCapa = (s: number, t: number): THREE.Vector3 => normalDe((a, b) => naCapa(a, b), s, t);
export const soltoDaCapa = (t: number): number => 0.82 * Math.pow(passo(0.34, 1.12, t), 1.1) * 1.05;
/** Em cima, a capa segue o peito e, na lateral, um pouco o braço; embaixo, a bacia. */
export function pesosDaCapa(s: number, t: number): readonly [string, string, number] {
  if (t < 0.52) {
    const l = s > 0.5 ? 'l' : 'r', m = Math.abs(s - 0.5) * 2;
    return [`upperarm_${l}`, 'spine_03', 0.55 * passo(0.1, 0.32, t) * sino(m - 0.62, 0.3)];
  }
  return ['spine_03', 'pelvis', entre(0.75, 0.25, passo(0.52, 1, t))];
}

export interface Folha { pos: number[]; uv: number[]; nor: number[]; st: [number, number][]; idx: number[] }
/** Uma malha pela capa: `nos` dá, em cada linha e coluna, o `s`, o `t` e quanto sai. */
function folha(linhas: number, colunas: number, nos: (i: number, j: number) => readonly [number, number, number], uvEm: (i: number, j: number, s: number, t: number) => readonly [number, number], dentro = false): Folha {
  const f: Folha = { pos: [], uv: [], nor: [], st: [], idx: [] }, cols = colunas + 1;
  for (let i = 0; i <= linhas; i++) for (let j = 0; j < cols; j++) {
    const [s, t, sai] = nos(i, j), p = naCapa(s, t, sai);
    f.pos.push(p.x, p.y, p.z);
    f.uv.push(...uvEm(i, j, s, t));
    f.st.push([s, t]);
    if (i === linhas || j === colunas) continue;
    const q = i * cols + j;
    if (dentro) f.idx.push(q, q + cols, q + 1, q + 1, q + cols, q + cols + 1);
    else f.idx.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols);
  }
  return f;
}
export function comoGeometria(f: Folha): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
  g.setIndex(f.idx);
  g.computeVertexNormals();
  return g;
}
/** Meia grossura do pano. */
const PANO = 0.0022;
export const capaDeFora = (n: number): Folha => folha(n, Math.round(n * 1.5), (i, j) => [j / Math.round(n * 1.5), i / n, PANO], (_i, _j, s, t) => [s * 3.2, (1 - t) * 2.6]);
export const capaDeDentro = (n: number): Folha => folha(n, Math.round(n * 1.5), (i, j) => [j / Math.round(n * 1.5), i / n, -PANO], (_i, _j, s, t) => [s * 8, (1 - t) * 7], true);

/** Um galão que contorna a capa a `d0`..`d1` metros da beira: desce pela direita, dobra na barra e sobe pela esquerda. */
export function galaoDaCapa(d0: number, d1: number, alto: number, n: number): Folha {
  const larguraEm = Array.from({ length: 65 }, (_, i) => {
    const t = i / 64, e = 0.012;
    return { d: lisa(e, t).distanceTo(lisa(0, t)) / e, e: lisa(1, t).distanceTo(lisa(1 - e, t)) / e };
  });
  const porMetro = (t: number, qual: 'd' | 'e') => { const x = em01(t) * 64, i = Math.min(63, Math.floor(x)); return 1 / entre(larguraEm[i]?.[qual] ?? 1, larguraEm[i + 1]?.[qual] ?? 1, x - i); };
  const desce = (s: number) => lisa(s, 1).distanceTo(lisa(s, 0.985)) / 0.015;
  const barra = Array.from({ length: 65 }, (_, i) => 1 / desce(i / 64));
  const naBarra = (s: number) => { const x = em01(s) * 64, i = Math.min(63, Math.floor(x)); return entre(barra[i] ?? 1, barra[i + 1] ?? 1, x - i); };
  const cols = GALAO.length - 1, voltas = 3 * n;
  return folha(voltas, cols, (i, j) => {
    const d = entre(d0, d1, j / cols), sai = PANO + (GALAO[j] ?? 0) * alto, q = i / n;
    const tFim = (s: number) => 1 - d * naBarra(s), sDir = d * porMetro(1, 'd'), sEsq = 1 - d * porMetro(1, 'e');
    if (q <= 1) { const t = q * tFim(sDir); return [d * porMetro(t, 'd'), t, sai]; }
    if (q <= 2) { const s = entre(sDir, sEsq, q - 1); return [s, tFim(s), sai]; }
    const t = (3 - q) * tFim(sEsq);
    return [1 - d * porMetro(t, 'e'), t, sai];
  }, (i, j) => [j / cols, i * 0.35]);
}

/** Um traço bordado sobre a capa, por pontos (s, t). */
export function tracoNaCapa(pontos: readonly (readonly [number, number])[], largura: number, alto: number): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(pontos.map(([s, t]) => V(s, t, 0))), n = pontos.length * 6, perfil = [0, 1, 0], pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const q = curva.getPoint(i / n), a = curva.getPoint(Math.max(0, i / n - 0.02)), b = curva.getPoint(Math.min(1, i / n + 0.02)), c = naCapa(q.x, q.y, PANO), fora = normalDaCapa(q.x, q.y);
    const lado = naCapa(b.x, b.y).sub(naCapa(a.x, a.y)).cross(fora).normalize(), larga = largura * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.96, i / n + 0.04)));
    perfil.forEach((h, j) => {
      const p = c.clone().addScaledVector(lado, (j / 2 - 0.5) * larga).addScaledVector(fora, 0.0006 + h * alto);
      pos.push(p.x, p.y, p.z);
      uv.push(j / 2, i / n);
      if (i < n && j < 2) { const k = i * 3 + j; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- a gola ----------
/** A gola alta: em pé atrás da nuca, aberta na frente, com a ponta virada para fora. `u` de lado a lado, `v` de baixo a cima. */
export function naGola(u: number, v: number, sai = 0): THREE.Vector3 {
  const em = (uu: number, vv: number): THREE.Vector3 => {
    const m = Math.abs(uu - 0.5) * 2, a = (uu - 0.5) * 2 * 2.5, frente = passo(0.55, 1, m);
    const raio = entre(0.094, 0.104, vv) + 0.014 * vv * vv + 0.012 * frente * vv, topo = entre(1.576, 1.478, passo(0.3, 1, m)), base = entre(1.452, 1.428, frente);
    return nosOmbros([Math.sin(a) * raio * (1 + 0.04 * frente), entre(base, topo, vv), 0.05 - Math.cos(a) * raio * 0.98]);
  };
  return em(u, v).addScaledVector(normalDe(em, u, v), sai);
}
export function golaGeometria(n: number, dentro: boolean): THREE.BufferGeometry {
  const cols = n * 3, f: Folha = { pos: [], uv: [], nor: [], st: [], idx: [] };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= cols; j++) {
    const p = naGola(j / cols, 1 - i / n, dentro ? -0.0022 : 0.0022);
    f.pos.push(p.x, p.y, p.z);
    f.uv.push((j / cols) * 5, (i / n) * 1.4);
    if (i === n || j === cols) continue;
    const q = i * (cols + 1) + j;
    if (dentro) f.idx.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2);
    else f.idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
  }
  return comoGeometria(f);
}
/** O vivo da gola: um cordão que abraça a beira. */
export function vivoDaGola(raio: number, n: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 2; i <= 6; i++) pts.push(naGola(0, i / 6.2));
  for (let i = 1; i < 40; i++) pts.push(naGola(i / 40, 1));
  for (let i = 6; i >= 2; i--) pts.push(naGola(1, i / 6.2));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, raio, 8, false);
}
export const pesosDaGola: PesosEm = (p) => (p.y > 1.45 ? ['neck_01', 'spine_03', 0.6 * passo(1.45, 1.56, p.y)] : pesosDaColuna(p));
