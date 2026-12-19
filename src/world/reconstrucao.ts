import { ticksDe } from '../core/tempo';

export const INICIO_RECONSTRUCAO = ticksDe(60_000);
export const DURACAO_RECONSTRUCAO = ticksDe(1600);
export const FIM_RECONSTRUCAO = INICIO_RECONSTRUCAO + DURACAO_RECONSTRUCAO;
