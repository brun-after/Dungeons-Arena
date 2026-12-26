// O rosto do Orango (26/12/2026, D-248): uma superfície só, da testa ao queixo, no lugar das peças encaixadas da primeira
// versão. A altura de cada ponto sai de `relevo(x, y)`, uma soma de ondas suaves: a dobra da sobrancelha, a cova dos olhos,
// o nariz chato, o focinho largo. A pele, as rugas, os olhos e a pintura de guerra são da textura (rosto-pintura.ts).
// O único corte é o da boca, onde o queixo abre: as duas metades seguem a mesma linha, e fechada não se vê a emenda.

import { seg } from '../../sombrio-base';
import type { Pelagem } from './pelagem';

/** O retângulo da textura, em metros: a mesma medida para a malha e para a pintura. */
export const QUADRO_DO_ROSTO = { x: 0.12, y0: -0.03, y1: 0.29 } as const;
/** Onde ficam os olhos, e o meio da boca. */
export const OLHO = { x: 0.043, y: 0.142 } as const;
const BOCA_Y = 0.043;

const sino = (d: number, largura: number): number => Math.exp(-((d / largura) ** 2));
const suave = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Lê uma tabela [y, valor] com passagem suave entre os pontos. */
function perfil(tabela: readonly (readonly [number, number])[], y: number): number {
  let antes = tabela[0] ?? [0, 0];
  for (const p of tabela) {
    if (y <= p[0]) return antes === p ? p[1] : antes[1] + (p[1] - antes[1]) * suave(antes[0], p[0], y);
    antes = p;
  }
  return antes[1];
}

const FRENTE = [[-0.03, 0.105], [0.03, 0.134], [0.1, 0.143], [0.15, 0.144], [0.195, 0.152], [0.235, 0.138], [0.29, 0.07]] as const;
const LARGURA = [[-0.03, 0.06], [0.02, 0.086], [0.08, 0.104], [0.15, 0.106], [0.2, 0.098], [0.25, 0.066], [0.29, 0.044]] as const;

/** A linha da boca: larga, com os cantos puxados para baixo. */
export const linhaDaBoca = (x: number): number => BOCA_Y - 6 * x * x;
/** A linha da sobrancelha: baixa no meio, sobe um pouco e volta a cair na têmpora. */
export const linhaDaSobrancelha = (x: number): number => 0.164 + 0.024 * suave(0.004, 0.058, Math.abs(x)) - 0.014 * suave(0.066, 0.11, Math.abs(x));

/** A frente do rosto (z) em cada ponto. */
export function relevo(x: number, y: number): number {
  const m = Math.abs(x), largo = perfil(LARGURA, y);
  let z = perfil(FRENTE, y) - 0.05 * Math.min(1.3, m / largo) ** 2.6;
  // A sobrancelha: uma dobra da pele, que desce de leve para a testa e cai mais depressa para o olho.
  const s = y - linhaDaSobrancelha(x);
  z += 0.0125 * sino(s, s > 0 ? 0.03 : 0.013) * (1 - 0.75 * suave(0.05, 0.1, m));
  z -= 0.0035 * sino(m, 0.005) * sino(y - 0.185, 0.02);
  // A cova do olho e o globo dentro dela, com a bolsa embaixo.
  z -= 0.014 * sino(m - OLHO.x, 0.026) * sino(y - OLHO.y, 0.0165);
  z += 0.0065 * sino(Math.hypot(m - OLHO.x, (y - OLHO.y) * 1.25), 0.0115);
  z += 0.0035 * sino(Math.hypot((m - OLHO.x) * 0.72, y - OLHO.y - 0.004) - 0.022, 0.005) * suave(0.006, -0.012, y - OLHO.y);
  // O nariz: a ponte baixa, a almofada larga e chata, as abas e as narinas.
  z += 0.009 * sino(x, 0.015) * sino(y - 0.135, 0.022);
  z += 0.02 * sino(x, 0.029) * sino(y - 0.107, y > 0.107 ? 0.016 : 0.011);
  z += 0.007 * sino(m - 0.024, 0.01) * sino(y - 0.104, 0.01);
  z -= 0.013 * sino(m - 0.0135, 0.0068) * sino(y - 0.0985, 0.0055);
  // O focinho: um domo largo, do nariz à boca, e o lábio de baixo.
  const f = (x / 0.08) ** 2 + ((y - 0.055) / 0.051) ** 2;
  z += 0.058 * Math.exp(-(f ** 1.35));
  const b = y - linhaDaBoca(x), naBoca = 1 - suave(0.06, 0.082, m);
  z -= 0.009 * sino(b, 0.0045) * naBoca;
  z += 0.004 * sino(b - 0.01, 0.007) * naBoca + 0.006 * sino(b + 0.013, 0.008) * (1 - suave(0.02, 0.055, m));
  z -= 0.0012 * sino(x, 0.0025) * suave(0.055, 0.07, y) * (1 - suave(0.09, 0.1, y));
  // A maçã do rosto e a dobra que desce do nariz.
  z += 0.007 * sino(m - 0.078, 0.02) * sino(y - 0.112, 0.022);
  z -= 0.004 * sino(m - (0.045 + (0.1 - y) * 0.42), 0.006) * suave(0.035, 0.06, y) * (1 - suave(0.098, 0.112, y));
  return z;
}

/** Metade de cima (da boca à testa) ou de baixo (do queixo à boca). As duas acabam na linha da boca, com o lábio virado para dentro. */
export function metadeDoRosto(a: Pelagem, baixo: boolean): void {
  const colunas = seg(44, 18), linhas = baixo ? seg(9, 5) : seg(46, 18), q = QUADRO_DO_ROSTO;
  a.folha(colunas, linhas + 1, (i, j) => {
    // Mais colunas no meio, onde estão o nariz e os olhos.
    const u = i / colunas * 2 - 1, s = u * (0.72 + 0.28 * u * u);
    // A última linha é a dobra do lábio para dentro da boca.
    const dentro = j > linhas, t = Math.min(1, j / linhas);
    let x = 0, y = 0;
    for (let volta = 0; volta < 3; volta++) {
      x = s * perfil(LARGURA, y);
      const boca = linhaDaBoca(x);
      y = baixo ? q.y0 + (boca - q.y0) * t : q.y1 + (boca - q.y1) * t;
    }
    const z = relevo(x, y);
    return { p: [dentro ? x * 0.94 : x, dentro ? y + (baixo ? -0.004 : 0.004) : y, dentro ? z - 0.028 : z], u: x / q.x * 0.5 + 0.5, v: dentro ? 0.004 : (y - q.y0) / (q.y1 - q.y0) };
  }, baixo);
}

/** A linha onde o pelo encosta no rosto, do meio da testa (0) à bochecha (1), no lado x > 0. */
const CONTORNO = [[0, 0.262], [0.03, 0.258], [0.058, 0.236], [0.086, 0.206], [0.101, 0.168], [0.104, 0.125], [0.097, 0.09], [0.083, 0.06]] as const;
export function contornoDoRosto(t: number): readonly [number, number] {
  const k = Math.min(0.9999, Math.max(0, t)) * (CONTORNO.length - 1), i = Math.floor(k), a = CONTORNO[i] ?? [0, 0], b = CONTORNO[i + 1] ?? a;
  return [a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)];
}
