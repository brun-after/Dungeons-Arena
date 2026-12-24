// Runas da tecnomagia (marco 63, 23/12/2026, D-236): uma por construto. São o que faz a peça funcionar: classe leva o
// losango, dimensão leva a fenda, e a tecnomagia leva a porca sextavada no centro. Cada runa é desenhada só pela metade
// direita (x de 50 a 100) e se completa no espelho; no encaixe, cada peça entra com a metade dela e as duas se fecham na
// mesma porca. A cor é sempre a do elemento da skill. O mesmo traço vira o ícone da skill (data/icones-tecnomagia.ts, por
// tools/artifice/icones.ts), a textura dos efeitos e o vidro aceso nas peças em 3D.

import type { Peca } from '../combat/artifice/dados';
import type { Runa } from './runas';
import { arco, bezier, forma, quinas, talho, type Forma, type Ponto } from './tracos-lamina';

const hex = (r: number): Ponto[] => Array.from({ length: 6 }, (_, i): Ponto => [50 + Math.sin((i * Math.PI) / 3) * r, 50 - Math.cos((i * Math.PI) / 3) * r]);
/** A porca: igual em todas, é onde as metades se prendem. */
const PORCA: readonly Forma[] = quinas(hex(9.5), 4.6, true);

/** Um dente de serra preso ao arco, com a ponta virada no sentido do giro. */
const dente = (g: number, r: number, alto: number): Forma => {
  const p = (a: number, d: number): Ponto => [50 + Math.cos((a * Math.PI) / 180) * d, 50 + Math.sin((a * Math.PI) / 180) * d];
  return forma(p(g - 13, r), ...bezier([p(g - 13, r), p(g - 2, r + alto * 0.35), p(g + 13, r + alto)]), ...bezier([p(g + 13, r + alto), p(g + 11, r + alto * 0.4), p(g + 9, r)]));
};

const METADES: Readonly<Record<Peca, readonly Forma[]>> = {
  // O canhão visto de cima, com o projétil saindo e a roda ao lado.
  canhao: [forma([50, 0], [58, 15], [50, 11]), talho([6, 6], [48, 22], [72, 22]), talho([5, 7.5], [64, 24], [68, 90]), talho([7, 7], [48, 93], [72, 93]), talho([5, 5], [68, 66], [86, 66]), talho([0.5, 10, 0.5], [89, 40], [89, 92])],
  // O escudo, com a segunda placa por dentro.
  barreira: [...quinas([[49, 10], [87, 17], [85, 58]], 7), talho([7, 7, 0.5], [85, 55], [80, 84], [49, 99]), talho([0.5, 5, 0.5], [70, 28], [72, 56], [59, 76])],
  // O fio enrolado.
  bobina: quinas([[48, 5], [82, 16], [62, 29], [92, 40], [71, 50], [92, 60], [62, 71], [82, 84], [48, 95]], 5.5),
  // O pulmão cheio.
  fole: [talho([5, 5], [50, 1], [50, 22]), talho([5, 7, 9, 7, 0.5], [49, 21], [84, 8], [116, 92], [62, 108], [65, 68]), talho([0.5, 5, 0.5], [68, 42], [80, 52], [76, 76])],
  // O braço dobrado, com o punho fechado em cima. No espelho são os dois braços de quem está dentro dele.
  braco: [talho([6, 10, 8], [49, 75], [70, 68], [92, 72]), talho([8, 11], [93, 74], [82, 41]), talho([7.5, 7.5], [66, 33], [96, 33]), talho([7, 7], [69, 27], [69, 8]), talho([7, 7], [78.5, 27], [78.5, 3]), talho([7, 7], [88, 27], [88, 6]), talho([0.5, 5, 0.5], [57, 92], [73, 86], [90, 89])],
  // O disco dentado.
  serra: [arco(50, 50, 27, -90, 90, [6.5, 6.5]), ...[-74, -38, -2, 34, 70].map((g) => dente(g, 28, 19))],
  // O raio que atravessa a lente e se divide em três.
  lente: [talho([5, 6, 0.5], [50, 39], [50, 1]), talho([5, 7, 0.5], [57, 41], [94, 10]), talho([8, 6, 0.5], [49, 76], [78, 78], [96, 56]), talho([5, 0.5], [50, 78], [50, 99])],
};

const espelho = (f: Forma): Forma => ({ t: 'forma', p: f.p.map((v, i) => (i % 2 ? v : Math.round((100 - v) * 100) / 100)) });

/** Os traços da runa de uma peça, ou a do encaixe: a metade esquerda de uma e a direita da outra, presas na porca. */
export function tracosDaTecnomagia(a: Peca, b: Peca = a): readonly Forma[] {
  return [...METADES[a].map(espelho), ...METADES[b], ...PORCA];
}

export const NOME_DA_RUNA: Readonly<Record<Peca, string>> = { canhao: 'Disparo', barreira: 'Guarda', bobina: 'Ruído', fole: 'Sopro', braco: 'Impacto', serra: 'Corte', lente: 'Foco' };

/** A runa inteira, na cor do elemento. */
export const runaTecno = (cor: number, a: Peca, b?: Peca): Runa => ({ cor, tracos: tracosDaTecnomagia(a, b) });
