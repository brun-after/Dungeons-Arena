import { BALANCE_PADRAO } from '../../core/contexto';
import type { Elemento } from '../../combat/elementos';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../entidade';

export const memoria = ticksDe(5500);

export function ritmoDeApoio(nivel: number, regra = BALANCE_PADRAO.veteranos.apoio) {
  const grau = Math.max(0, Math.min(1, (nivel - 1) / 99));
  const experiencia = Math.max(0, Math.min(1, (nivel - 20) / regra.rampaNiveis));
  return {
    grau, preparo: Math.max(regra.preparoMinMs, Math.round(1350 - 600 * grau - regra.preparoMs * experiencia)),
    recarga: Math.round(6600 - 3200 * grau - regra.recargaMs * experiencia),
    pensar: Math.round(480 - 310 * grau - regra.pensarMs * experiencia),
    manobra: Math.round(2250 - 1600 * grau - regra.manobraMs * experiencia),
  };
}

/** Somente perdas reais, sem inspecionar barra, inventário ou comandos futuros.
 * As amostras ficam no estado privado da IA e têm tamanho limitado. */
export function observarDano(alvo: Entidade, fonte: Entidade | undefined, tick: number, dano: number, elemento: Elemento | null): void {
  if (!fonte || dano <= 0 || alvo.equipe === fonte.equipe) return;
  if (alvo.ia && alvo.equipe === 'inimigos' && !alvo.invocacao && (fonte.bolsa || fonte.invocacao)) {
    const golpes = alvo.ia.ameacas ??= [];
    if (golpes.length >= 12) golpes.shift();
    golpes.push({ elemento, dano, tick, fonteId:fonte.id });
  }
  if (fonte.ia && fonte.equipe === 'inimigos' && !fonte.invocacao && (alvo.bolsa || alvo.invocacao)) {
    const ia = fonte.ia;
    const peso = Math.max(0, 1 - (tick - (ia.ofensivaTick ?? 0)) / memoria);
    ia.ofensivaRecente = (ia.ofensivaRecente ?? 0) * peso + dano / Math.max(1, alvo.hpMax);
    ia.ofensivaTick = tick;
  }
}
