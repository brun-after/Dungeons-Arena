import type { Elemento } from '../../combat/elementos';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../entidade';

export const memoria = ticksDe(5500);

export function ritmoDeApoio(nivel: number) {
  const grau = Math.max(0, Math.min(1, (nivel - 1) / 99));
  return {
    grau, preparo: Math.round(1350 - 600 * grau), recarga: Math.round(6600 - 3200 * grau),
    pensar: Math.round(480 - 310 * grau), manobra: Math.round(2250 - 1600 * grau),
  };
}

/** Somente perdas reais, sem inspecionar barra, inventário ou comandos futuros.
 * As amostras ficam no estado privado da IA e têm tamanho limitado. */
export function observarDano(alvo: Entidade, fonte: Entidade | undefined, tick: number, dano: number, elemento: Elemento | null): void {
  if (!fonte || dano <= 0 || alvo.equipe === fonte.equipe) return;
  if (alvo.ia && alvo.equipe === 'inimigos' && !alvo.invocacao && (fonte.bolsa || fonte.invocacao)) {
    const golpes = alvo.ia.ameacas ??= [];
    if (golpes.length >= 12) golpes.shift();
    golpes.push({ elemento, dano, tick });
  }
  if (fonte.ia && fonte.equipe === 'inimigos' && !fonte.invocacao && (alvo.bolsa || alvo.invocacao)) {
    const ia = fonte.ia;
    const peso = Math.max(0, 1 - (tick - (ia.ofensivaTick ?? 0)) / memoria);
    ia.ofensivaRecente = (ia.ofensivaRecente ?? 0) * peso + dano / Math.max(1, alvo.hpMax);
    ia.ofensivaTick = tick;
  }
}
