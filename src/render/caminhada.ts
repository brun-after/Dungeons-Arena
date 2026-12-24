// O golpe da arma e quanto ele dura (marco 24, D-098), usados pelo atlas 3D e pelos rastros. 06/12/2026: a caminhada
// procedural por tiras do token 2D saiu com o desenho 2D; ficaram só o golpe e a duração.

import type { GolpeDeArma } from '../progression/armas';

/** Marco 24 (25/10/2026, D-098): o golpe da arma, ou o giro (Redemoinho e afins). */
export type Golpe = GolpeDeArma | 'giro';

/** O ataque sem golpe de arma (a criatura que investe). */
const DURACAO_ATAQUE_GENERICO_MS = 400;

/** Quanto dura cada golpe depois do lançamento, em ms. */
export const DURACAO_GOLPE: Readonly<Record<Golpe, number>> = {
  corte: 380,
  corte_pesado: 520,
  contundente: 540,
  contundente_leve: 400,
  estocada: 340,
  estocada_rapida: 420,
  disparo: 320,
  giro: 720,
  // Marco 27 (D-126): o arremesso do bumerangue e a leitura do tomo.
  arremesso: 380,
  leitura: 420,
  // Marco 61 (D-223): o rasgo das garras, rápido.
  garra: 330,
  // Marco 63 (D-236): o empurrão de mão que manda o Núcleo.
  nucleo: 360,
};

export function duracaoDoGolpe(golpe: Golpe | null | undefined): number {
  return golpe ? DURACAO_GOLPE[golpe] : DURACAO_ATAQUE_GENERICO_MS;
}
