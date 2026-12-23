// O traço de lâmina das runas (23/12/2026, D-232): cada peça é um polígono cheio no quadro de 100 × 100, com a largura
// que engrossa e afina ao longo do caminho. As runas das classes (runas.ts) e das dimensões (runas-dimensoes.ts) são
// montadas com estas peças, e o mesmo polígono é desenhado no Pixi, no SVG, no canvas das texturas e na fonte.

import type { Traco } from './runas';

export type Ponto = readonly [number, number];
export type Forma = Extract<Traco, { t: 'forma' }>;

const arredondar = (v: number): number => Math.round(v * 100) / 100;
const rad = (graus: number): number => (graus * Math.PI) / 180;

/** O polígono cheio que passa pelos pontos. */
export function forma(...pontos: readonly Ponto[]): Forma {
  return { t: 'forma', p: pontos.flatMap(([x, y]) => [arredondar(x), arredondar(y)]) };
}

/** Os pontos de uma reta (2), curva quadrática (3) ou cúbica (4 pontos de controle). */
export function bezier(controle: readonly Ponto[], passos = controle.length === 2 ? 10 : 20): Ponto[] {
  const r: Ponto[] = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    let q = [...controle];
    while (q.length > 1) q = q.slice(1).map((b, k): Ponto => { const a = q[k] ?? b; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; });
    if (q[0]) r.push(q[0]);
  }
  return r;
}

/** A largura na fração `t` do caminho, suave entre as larguras dadas (repartidas por igual). */
function larguraEm(larguras: readonly number[], t: number): number {
  const trechos = larguras.length - 1;
  const k = Math.max(0, Math.min(trechos - 1, Math.floor(t * trechos)));
  const u = t * trechos - k;
  const a = larguras[k] ?? 0;
  return a + ((larguras[k + 1] ?? a) - a) * u * u * (3 - 2 * u);
}

/** O talho que segue os pontos dados, com a largura variando do começo ao fim. */
export function talhoPor(pontos: readonly Ponto[], larguras: readonly number[]): Forma {
  const ate: number[] = [];
  let total = 0;
  pontos.forEach((p, i) => { const a = pontos[i - 1] ?? p; total += Math.hypot(p[0] - a[0], p[1] - a[1]); ate.push(total); });
  const esquerda: Ponto[] = [];
  const direita: Ponto[] = [];
  pontos.forEach((p, i) => {
    const a = pontos[i - 1] ?? p, b = pontos[i + 1] ?? p;
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const meia = larguraEm(larguras, (ate[i] ?? 0) / (total || 1)) / 2;
    const nx = (-(b[1] - a[1]) / n) * meia, ny = ((b[0] - a[0]) / n) * meia;
    esquerda.push([p[0] + nx, p[1] + ny]);
    direita.push([p[0] - nx, p[1] - ny]);
  });
  return forma(...esquerda, ...direita.reverse());
}

/** O talho por uma reta ou curva de Bézier. */
export const talho = (larguras: readonly number[], ...controle: readonly Ponto[]): Forma => talhoPor(bezier(controle), larguras);

/** Os pontos de um arco de raio `r0` a `r1` (iguais: circunferência; diferentes: espiral), de `a0` a `a1` graus. */
export function voltas(x: number, y: number, r0: number, r1: number, a0: number, a1: number, achatado = 1): Ponto[] {
  const n = Math.max(12, Math.ceil(Math.abs(a1 - a0) / 6));
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const a = rad(a0 + ((a1 - a0) * i) / n), r = r0 + ((r1 - r0) * i) / n;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * achatado];
  });
}

/** O talho em arco de circunferência. */
export const arco = (x: number, y: number, r: number, a0: number, a1: number, larguras: readonly number[]): Forma => talhoPor(voltas(x, y, r, r, a0, a1), larguras);

/** O ponto cheio. */
export const ponto = (x: number, y: number, r: number): Forma => forma(...voltas(x, y, r, r, 0, 345));

/** O losango: a alma, a marca de toda classe. */
export const losango = (x: number, y: number, rx: number, ry: number): Forma => forma([x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]);

/** A fenda: a amêndoa aguda de meia altura `h` e meia largura `l`, a marca de toda dimensão. `graus` a inclina. */
export function fenda(x: number, y: number, h: number, l: number, graus = 0): Forma {
  const c = Math.cos(rad(graus)), s = Math.sin(rad(graus));
  const pts = [...bezier([[0, -h], [2 * l, 0], [0, h]]), ...bezier([[0, h], [-2 * l, 0], [0, -h]])];
  return forma(...pts.map(([u, v]): Ponto => [x + u * c - v * s, y + u * s + v * c]));
}

/** A gota (ou a chama da alma): a ponta em cima e a barriga embaixo. */
export function gota(x: number, y: number, h: number, l: number): Forma {
  const lado = (s: number) => bezier([[x, y - h * 0.62], [x + s * l * 0.3, y - h * 0.2], [x + s * l * 1.45, y + h * 0.38], [x, y + h * 0.38]]);
  return forma(...lado(1), ...lado(-1).reverse());
}

/** Uma linha quebrada com as quinas vivas, aberta (uma peça) ou fechada (uma peça por lado). */
export function quinas(pontos: readonly Ponto[], largura: number, fechar = false): Forma[] {
  const n = pontos.length;
  const normal = (a: Ponto, b: Ponto): Ponto => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const bordas = pontos.map((p, i): readonly [Ponto, Ponto] => {
    const antes = pontos[fechar ? (i - 1 + n) % n : i - 1], depois = pontos[fechar ? (i + 1) % n : i + 1];
    const a = antes ? normal(antes, p) : null, b = depois ? normal(p, depois) : null;
    const u = a ?? b ?? [0, 0], v = b ?? a ?? [0, 0];
    const sx = u[0] + v[0], sy = u[1] + v[1];
    const k = largura / (sx * sx + sy * sy || 1);
    return [[p[0] + sx * k, p[1] + sy * k], [p[0] - sx * k, p[1] - sy * k]];
  });
  if (!fechar) return [forma(...bordas.map((b) => b[0]), ...bordas.map((b) => b[1]).reverse())];
  return bordas.map((a, i) => { const b = bordas[(i + 1) % n] ?? a; return forma(a[0], b[0], b[1], a[1]); });
}

function mover(f: Forma, para: (x: number, y: number) => Ponto): Forma {
  const pts: Ponto[] = [];
  for (let i = 0; i + 1 < f.p.length; i += 2) pts.push(para(f.p[i] ?? 0, f.p[i + 1] ?? 0));
  return forma(...pts);
}

/** As peças e o reflexo delas no eixo vertical do quadro (x = 50). */
export const espelhar = (...pecas: readonly Forma[]): Forma[] => pecas.flatMap((f) => [f, mover(f, (x, y) => [100 - x, y])]);

/** As peças repetidas em cada ângulo (graus), em volta de (x, y). */
export function girar(angulos: readonly number[], pecas: readonly Forma[], x = 50, y = 50): Forma[] {
  return angulos.flatMap((g) => {
    const c = Math.cos(rad(g)), s = Math.sin(rad(g));
    return pecas.map((f) => mover(f, (u, v) => [x + (u - x) * c - (v - y) * s, y + (u - x) * s + (v - y) * c]));
  });
}
