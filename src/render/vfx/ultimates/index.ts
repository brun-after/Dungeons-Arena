// O registro das ultimates no visual (marco 59, 05/12/2026, D-214): o roteiro de cada uma, pelo id, e o espetáculo
// inteiro — o círculo de conjuração e o roteiro — a partir do começo da conjuração. Sem roteiro, só o círculo.

import { circuloDeConjuracao } from './circulo';
import type { PalcoUltimate, Roteiro } from './palco';
import { ROTEIROS_ALQUIMISTA } from './roteiros-alquimista';
import { ROTEIROS_ARQUEIRO } from './roteiros-arqueiro';
import { ROTEIROS_AVENTUREIRO } from './roteiros-aventureiro';
import { ROTEIROS_GUERREIRO } from './roteiros-guerreiro';
import { ROTEIROS_MAGO } from './roteiros-mago';
import { ROTEIROS_NECROMANTE } from './roteiros-necromante';

export const ROTEIROS: Readonly<Record<string, Roteiro>> = {
  ...ROTEIROS_MAGO, ...ROTEIROS_GUERREIRO, ...ROTEIROS_ARQUEIRO, ...ROTEIROS_NECROMANTE, ...ROTEIROS_AVENTUREIRO,
  ...ROTEIROS_ALQUIMISTA,
};

/** O círculo e o roteiro da ultimate `id`, do começo da conjuração à última etapa (com `soCirculo`, só o círculo). */
export function tocarUltimate(id: string, p: PalcoUltimate, soCirculo = false): void {
  circuloDeConjuracao(p);
  if (!soCirculo) ROTEIROS[id]?.(p);
}

export type { PalcoUltimate } from './palco';
