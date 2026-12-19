import { ticksDe } from '../core/tempo';

export const INICIO_RECONSTRUCAO = ticksDe(60_000);
export const DURACAO_DESTRUICAO = ticksDe(1600);
export const DURACAO_RECONSTRUCAO = ticksDe(3000);
export const FIM_RECONSTRUCAO = INICIO_RECONSTRUCAO + DURACAO_RECONSTRUCAO;

export function inicioDaVolta(o: { abertoTick: number; reconstruirEm?: number }): number {
  return o.reconstruirEm ?? o.abertoTick + INICIO_RECONSTRUCAO;
}
