import type { Celula } from '../../core/comandos';
import { posicaoNoPasso, type Entidade } from '../../entities/entidade';

/** O combate resolve a colisão no tick do pulso. O corpo percorre a distância que de fato venceu. */
export interface Tracao extends Celula {
  desde: number;
  fim: number;
  paraX: number;
  paraY: number;
  centro?: number | string;
  chegadaX: number;
  chegadaY: number;
}

export function posicaoTracao(e: Entidade, tick: number): Celula | undefined {
  const a = e.tracao;
  if (!a || e.morto || e.escalada || tick < a.desde || tick >= a.fim) return;
  const p = posicaoNoPasso(e);
  // Teleporte ou empurrão posterior interrompe a animação.
  if (Math.abs(p.x-a.chegadaX)>1.15 || Math.abs(p.y-a.chegadaY)>1.15) return;
  const u = (tick-a.desde)/(a.fim-a.desde);
  const k = u*u*(3-2*u);
  return { x:a.x+(p.x-a.x)*k, y:a.y+(p.y-a.y)*k };
}

export function registrarTracao(e: Entidade, tick: number, de: Celula, ate: Celula, duracao=14): void {
  const id = 'id' in ate ? ate.id : undefined;
  e.tracao = {
    x:de.x, y:de.y, paraX:ate.x, paraY:ate.y, chegadaX:e.x, chegadaY:e.y,
    desde:tick, fim:tick+duracao, ...(typeof id === 'number' || typeof id === 'string' ? { centro:id } : {}),
  };
}

export function origemTracao(e: Entidade, tick: number) {
  return posicaoTracao(e,tick) ?? posicaoNoPasso(e);
}
