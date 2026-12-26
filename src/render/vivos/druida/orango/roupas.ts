// As roupas do Orango (26/12/2026, D-248), pela arte dele: a túnica escura com o lenço no pescoço, as duas estolas de
// musgo que caem dos ombros aos joelhos, os cordões de contas com borlas, as presas grandes, o medalhão da árvore, o
// cinto de pano com nó e a bolsa, o pano escuro entre as pernas e o manto de barra rasgada com os cogumelos.
// O que fica acima do cinto se prende ao tronco e o que pende dele, à bacia: o cinto esconde a emenda.

import * as THREE from 'three';
import type { Escultura } from '../escultura';
import { MEDIDAS } from './medidas';
import { Pelagem, pelo } from './pelagem';
import { acaso, rasgo, Tecido } from './tecido';

const LADOS = [-1, 1] as const;
const MUSGO = [0x4c5529, 0x394120, 0x5e6832, 0x454224] as const;
const PANO = 0x3d2d20, PANO_FUNDO = 0x1d1510, LENCO = [0x5c4632, 0x463425, 0x6a5239] as const;
const COURO = 0x6b482b, COURO_CLARO = 0x85603a, CORDA = 0x8a6a45, MARFIM = 0xeadfc2, BORLA = 0xb9a988, BRONZE = 0xa8743c, MIOLO = 0x4a2f1c;
const COGUMELO = 0xe06a12, FOLHA = 0xc8651c;
const H = MEDIDAS.tronco;

/** Interpola uma tabela de [y, valor], em ordem de y. */
const tabela = (t: readonly (readonly [number, number])[]) => (y: number): number => {
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1], b = t[i];
    if (a && b && y <= b[0]) return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  }
  return t.at(-1)?.[1] ?? 0;
};
/** O corpo vestido, por altura: a meia largura e o quanto a barriga vem para a frente. */
const largura = tabela([[-0.1, 0.225], [0.1, 0.232], [0.3, 0.235], [0.42, 0.2], [0.5, 0.14], [0.55, 0.11]]);
const frente = tabela([[-0.1, 0.195], [0.05, 0.215], [0.16, 0.222], [0.28, 0.212], [0.38, 0.182], [0.46, 0.135], [0.55, 0.085]]);
/** Um ponto na frente do corpo: `giro` 0 é o meio do peito. */
const noCorpo = (giro: number, y: number, fora = 0): [number, number, number] => [Math.sin(giro) * (largura(y) + fora), y, Math.cos(giro) * (frente(y) + fora)];
const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const musgo = (u: number, v: number, semente: number): number => MUSGO[Math.floor(acaso(Math.floor(u * 5) + Math.floor(v * 6) * 7 + semente) * MUSGO.length)] ?? MUSGO[0];

/** Uma volta de corda, faixa ou pano em torno do eixo y (elipse), com a inclinação de um lado para o outro. */
export function volta(a: Escultura, cor: number, y: number, rx: number, rz: number, grosso: number, alto = grosso, torto = 0, z = 0): void {
  const N = 6;
  const ponto = (k: number, f = 1): [number, number, number] => {
    const t = k * Math.PI * 2 / N;
    return [Math.sin(t) * rx * f, y + Math.sin(t + 0.6) * torto, z + Math.cos(t) * rz * f];
  };
  for (let i = 0; i < N; i++) a.arco(cor, ponto(i), ponto(i + 0.5, 1.16), ponto(i + 1), grosso, alto, 1, 1);
}

/** O cordão que pende de `(x, y, z)`: a corda, as contas e a borla de pano claro na ponta. */
function borla(a: Escultura, x: number, y: number, z: number, corda: number, compr: number): void {
  a.arco(CORDA, [x, y, z], [x * 1.02, y - corda * 0.5, z + 0.008], [x, y - corda, z + 0.004], 0.007, 0.007, 1, 1);
  a.volume(BRONZE, x, y - corda * 0.55, z + 0.008, 0.013, 0.012, 0.013);
  a.volume(MARFIM, x, y - corda, z + 0.004, 0.015, 0.014, 0.015);
  a.arco(BORLA, [x, y - corda - 0.005, z + 0.004], [x, y - corda - compr * 0.5, z + 0.01], [x * 1.02, y - corda - compr, z + 0.006], 0.021, 0.017, 0.75, 0.4);
  a.arco(0x8f8068, [x + 0.008, y - corda - 0.01, z + 0.012], [x + 0.01, y - corda - compr * 0.45, z + 0.02], [x + 0.014, y - corda - compr * 0.86, z + 0.016], 0.009, 0.007, 0.4, 0.5);
}

/** A frente do tronco (a origem na bacia): a túnica, o lenço, as estolas até o cinto, os colares e o cinto. */
export function frenteDoOrango(g: THREE.Object3D): void {
  const t = new Tecido(), a = new Pelagem();
  // A túnica escura, em dobras que descem para o cinto, com a gola em V.
  t.folha({
    colunas: 20, linhas: 8,
    ponto: (u, v) => { const giro = (u - 0.5) * 2.5; const topo = H + 0.02 - 0.09 * Math.max(0, 1 - Math.abs(giro) * 1.8); return noCorpo(giro, mistura(topo, -0.06, v), 0.004 + 0.007 * Math.sin(u * 34) * (0.3 + v)); },
    cor: () => PANO, dobra: (u) => 0.5 + 0.5 * Math.sin(u * 34),
  });
  // O pelo do peito que aparece na gola.
  for (let i = -3; i <= 3; i++) a.arco(pelo(i + 3), [i * 0.028, H + 0.05, 0.1], [i * 0.033, H - 0.01, 0.165], [i * 0.02, H - 0.085, 0.188], 0.028, 0.013);
  // O lenço enrolado no pescoço, que cai em curvas sobre o peito.
  for (const s of LADOS) for (let k = 0; k < 3; k++) {
    a.arco(LENCO[k] ?? PANO, [s * (0.15 + k * 0.012), H + 0.075 - k * 0.012, 0.035], [s * 0.13, H + 0.0 - k * 0.035, 0.17 + k * 0.012], [-s * 0.012, H - 0.018 - k * 0.036, 0.186 + k * 0.012], 0.024, 0.017, 1, 1);
  }
  for (const s of LADOS) {
    // A estola de musgo: sai de baixo do manto, desce pelo lado do peito e some no cinto.
    t.folha({
      colunas: 7, linhas: 12,
      ponto: (u, v) => { const y = mistura(H + 0.09, -0.05, v); return noCorpo(s * (mistura(1.0, 0.72, Math.min(1, v * 1.6)) + (u - 0.5) * 0.52), y, 0.02 + 0.011 * Math.sin(u * 13 + s) * (0.4 + v)); },
      cor: (u, v) => musgo(u, v, 3 + s), dobra: (u) => 0.5 + 0.5 * Math.sin(u * 13 + s),
    });
    // O cordão de contas na beira de dentro da estola.
    const p = (y: number) => noCorpo(s * 0.42, y, 0.022);
    a.arco(CORDA, p(H - 0.02), p(H - 0.17), p(H - 0.27), 0.009, 0.009, 1, 1);
    a.arco(CORDA, p(H - 0.27), p(0.1), p(-0.02), 0.009, 0.009, 1, 1);
    for (const [y, cor, r] of [[H - 0.1, MARFIM, 0.016], [H - 0.135, BRONZE, 0.014], [0.2, 0x9c4a1e, 0.014], [0.165, MARFIM, 0.017], [0.07, BRONZE, 0.014]] as const) { const [x, yy, z] = p(y); a.volume(cor, x, yy, z, r, r * 0.85, r); }
    // As cordas do colar de presas e do medalhão.
    a.arco(CORDA, [s * 0.13, H + 0.05, 0.1], [s * 0.115, H - 0.05, 0.216], [0, H - 0.088, 0.226], 0.011, 0.011, 1, 1);
    a.arco(LENCO[0], [s * 0.1, H + 0.03, 0.14], [s * 0.1, H - 0.12, 0.232], [0, H - 0.2, 0.236], 0.008, 0.008, 1, 1);
  }
  // As presas: as três grandes no meio e as pequenas nos lados.
  for (const [x, topo, compr, r] of [[0, 0.09, 0.115, 0.019], [-0.045, 0.078, 0.095, 0.017], [0.045, 0.078, 0.095, 0.017], [-0.084, 0.055, 0.058, 0.012], [0.084, 0.055, 0.058, 0.012]] as const) {
    a.arco(MARFIM, [x, H - topo, 0.232], [x * 1.12, H - topo - compr * 0.5, 0.25], [x * 0.94, H - topo - compr, 0.236], r, r * 0.9, 0, 0.95);
    a.arco(BRONZE, [x, H - topo + 0.008, 0.232], [x, H - topo - 0.004, 0.235], [x, H - topo - 0.018, 0.237], r * 1.12, r * 1.05, 1, 1);
  }
  // O medalhão: o aro de bronze, o miolo escuro e a árvore clara com as raízes.
  const y = H - 0.265, z = 0.236;
  a.arco(BRONZE, [0, y + 0.075, z - 0.006], [0, y + 0.066, z], [0, y + 0.055, z], 0.012, 0.01, 1, 1);
  a.arco(BRONZE, [0, y, z - 0.012], [0, y, z], [0, y, z + 0.012], 0.062, 0.062, 0.94, 1);
  a.arco(MIOLO, [0, y, z], [0, y, z + 0.01], [0, y, z + 0.016], 0.05, 0.05, 0.98, 1);
  a.arco(MARFIM, [0, y - 0.028, z + 0.019], [0, y - 0.008, z + 0.021], [0, y + 0.012, z + 0.019], 0.006, 0.005, 0.8, 1);
  for (const s of LADOS) {
    for (const [x, h0, alto] of [[0.034, 0.0, 0.012], [0.026, 0.006, 0.028], [0.011, 0.01, 0.038]] as const) a.arco(MARFIM, [0, y + h0, z + 0.018], [s * x * 0.6, y + h0 + alto * 0.35, z + 0.021], [s * x, y + alto, z + 0.018], 0.0045, 0.004, 0.4);
    for (const [x, baixo] of [[0.028, 0.036], [0.012, 0.042]] as const) a.arco(MARFIM, [0, y - 0.024, z + 0.018], [s * x * 0.6, y - 0.03, z + 0.021], [s * x, y - baixo, z + 0.018], 0.0045, 0.004, 0.4);
  }
  // O cinto de pano, em duas voltas cruzadas, com o nó de lado.
  volta(a, COURO, -0.008, 0.212, 0.19, 0.022, 0.034, 0.016, 0.012);
  volta(a, LENCO[1], -0.042, 0.214, 0.192, 0.02, 0.028, -0.018, 0.012);
  a.volume(COURO_CLARO, -0.085, -0.022, 0.226, 0.034, 0.03, 0.026);
  a.arco(COURO, [-0.12, -0.002, 0.2], [-0.085, -0.02, 0.256], [-0.05, -0.044, 0.216], 0.016, 0.012, 1, 1);
  t.montar(g);
  a.montar(g);
}

/** O que pende do cinto (a origem na cintura, na frente da bacia): o pano entre as pernas, as estolas e os amuletos. */
export function tabardoDoOrango(g: THREE.Object3D): void {
  const t = new Tecido(), a = new Pelagem();
  // O fundo quase preto: é ele que separa uma perna da outra.
  t.folha({ colunas: 8, linhas: 5, ponto: (u, v) => [(u - 0.5) * 0.23, 0.02 - v * 0.33, -0.045 + 0.01 * Math.sin(u * 20)], cor: () => PANO_FUNDO, corte: rasgo(5, 0.2, 3), dobra: (u) => 0.4 + 0.4 * Math.sin(u * 20) });
  t.folha({ colunas: 14, linhas: 8, ponto: (u, v) => [(u - 0.5) * (0.19 - 0.02 * v), 0.03 - v * 0.36, 0.032 + 0.02 * Math.sin(v * 2.4) + 0.01 * Math.sin(u * 25) * (0.4 + v)], cor: () => PANO, corte: rasgo(6, 0.3, 9), dobra: (u) => 0.5 + 0.5 * Math.sin(u * 25) });
  for (const s of LADOS) {
    // A estola segue por cima da coxa, até o joelho, em farrapos.
    t.folha({
      colunas: 8, linhas: 9,
      ponto: (u, v) => [s * (0.118 + 0.012 * v) + (u - 0.5) * (0.1 - 0.012 * v), 0.03 - v * 0.37, 0.034 + 0.034 * Math.sin(v * 2.3) - 0.028 * Math.abs(u - 0.5 + s * 0.3) + 0.009 * Math.sin(u * 14 + s) * (0.4 + v)],
      cor: (u, v) => musgo(u, v, 11 + s), corte: rasgo(4, 0.32, 21 + s * 2), dobra: (u) => 0.5 + 0.5 * Math.sin(u * 14 + s),
    });
    borla(a, s * 0.066, -0.005, 0.066, 0.14, 0.095);
    // A corda que cai em curva de um lado ao outro do cinto.
    a.arco(CORDA, [s * 0.16, 0.01, 0.03], [s * 0.1, -0.095 - 0.02 * s, 0.085], [-s * 0.01, -0.035, 0.07], 0.008, 0.008, 1, 1);
  }
  // As pontas do nó, a presa pendurada e a bolsa no quadril.
  a.arco(COURO, [-0.09, 0.0, 0.066], [-0.1, -0.07, 0.085], [-0.088, -0.15, 0.076], 0.019, 0.007, 0.75, 0.8);
  a.arco(COURO_CLARO, [-0.076, 0.0, 0.07], [-0.066, -0.055, 0.092], [-0.058, -0.112, 0.08], 0.016, 0.007, 0.75, 0.8);
  a.arco(MARFIM, [0.004, -0.055, 0.078], [0.01, -0.1, 0.09], [0.0, -0.145, 0.078], 0.013, 0.012, 0, 0.95);
  a.volume(COURO, 0.198, -0.055, -0.035, 0.05, 0.058, 0.04);
  a.arco(COURO_CLARO, [0.2, 0.0, -0.03], [0.206, -0.03, 0.02], [0.202, -0.068, 0.008], 0.047, 0.012, 0.8, 1);
  a.volume(BRONZE, 0.203, -0.062, 0.018, 0.011, 0.011, 0.008);
  t.montar(g);
  a.montar(g);
}

/** Um cogumelo laranja: o chapéu de cúpula e o pé claro. */
function cogumelo(a: Escultura, x: number, y: number, z: number, r: number, pende: number): void {
  a.arco(0xcdb488, [x - pende * 2, y - r * 1.5, z], [x - pende * 0.4, y - r * 0.8, z], [x, y, z], r * 0.17, r * 0.17, 0.95, 1.1);
  a.arco(0xb8742a, [x, y - r * 0.16, z], [x, y - r * 0.08, z], [x, y + r * 0.02, z], r * 0.72, r * 0.72, 1.35, 0.35);
  a.arco(COGUMELO, [x, y, z], [x, y + r * 0.2, z], [x, y + r * 0.5, z], r * 0.8, r * 0.8, 0.06, 1.28);
}

/** O manto nos ombros: duas camadas de musgo rasgado, abertas na frente, o capuz caído, as folhas e os cogumelos. */
export function mantoDoOrango(g: THREE.Object3D): void {
  const t = new Tecido(), a = new Pelagem();
  const rx = tabela([[0, 0.1], [0.3, 0.25], [0.55, 0.365], [1, 0.425]]), rz = tabela([[0, 0.095], [0.3, 0.17], [0.55, 0.215], [1, 0.262]]);
  const cai = tabela([[0, 0], [0.3, 0.012], [0.55, 0.055], [1, 0.27]]);
  for (const [camada, fora, longo] of [[0, 0.012, 0.86], [1, -0.006, 1]] as const) t.folha({
    colunas: 44, linhas: 9,
    ponto: (u, v) => {
      const giro = 0.62 + u * (Math.PI * 2 - 1.24), onda = Math.sin(giro * 9 + camada) * 0.014 * v;
      return [Math.sin(giro) * (rx(v) + fora + onda), H + 0.108 + fora * 0.6 - cai(v) * longo, Math.cos(giro) * (rz(v) + fora + onda) - 0.02];
    },
    cor: (u, v) => (camada ? MUSGO[1] : musgo(u * 5, v, 40)), corte: rasgo(19, 0.34, 60 + camada * 9), dobra: (u) => 0.5 + 0.5 * Math.sin((0.62 + u * 5.04) * 9 + camada),
  });
  volta(a, MUSGO[0], H + 0.1, 0.13, 0.118, 0.036, 0.04, -0.012, -0.035);
  volta(a, MUSGO[1], H + 0.066, 0.16, 0.142, 0.03, 0.036, 0.016, -0.03);
  for (const s of LADOS) {
    for (const [x, y, z, r] of [[0.21, 0.175, 0.0, 0.058], [0.285, 0.135, -0.05, 0.048], [0.15, 0.16, -0.09, 0.042], [0.315, 0.1, 0.045, 0.036], [0.225, 0.13, 0.085, 0.028]] as const) cogumelo(a, s * x, H + y, z, r, s * 0.012);
    for (let i = 0; i < 4; i++) {
      const x = s * (0.19 + i * 0.045);
      a.arco(i % 2 ? FOLHA : 0x8a8030, [x, H + 0.075 - i * 0.012, 0.15 - i * 0.02], [x + s * 0.02, H + 0.06 - i * 0.018, 0.19 - i * 0.02], [x + s * 0.035, H + 0.015 - i * 0.02, 0.2 - i * 0.022], 0.02, 0.005);
    }
  }
  t.montar(g);
  a.montar(g);
}
