import type { Entidade } from '../entities/entidade';
import type { EstadoJogo } from '../core/estado';

export function chaveRecarga(entidadeId: Entidade['id'], habilidadeId: string): string {
  return `${entidadeId}_${habilidadeId}`;
}
/** Custo em vida (marco 14): nunca mata quem conjura. */
export const podePagar = (ator: Entidade, custoMana: number, custoVida: number): boolean => ator.mana >= custoMana && !(custoVida > 0 && ator.hp <= custoVida);
/** Ticks até a habilidade sair de recarga (0 = pronta). */
export function recargaRestante(estado: EstadoJogo, entidadeId: Entidade['id'], habilidadeId: string): number {
  return Math.max(0, (estado.recargas[chaveRecarga(entidadeId, habilidadeId)] ?? 0) - estado.tick);
}
