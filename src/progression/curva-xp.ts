// 23/12/2026 (D-235): a curva de XP, numa linha só do nível 1 ao 100. A medida é o abate de uma criatura comum do nível
// do jogador: subir de nível custa `abatesIniciais` abates no nível 1 e `abatesPorNivel` a mais a cada nível. Como a
// criatura de nível alto rende mais (`crescimentoPct`), o custo em XP cresce junto e não sobra degrau em nível nenhum.
// Puro, sem imports do personagem: a fábrica dos inimigos e a subida de nível leem a mesma curva.

import type { Balance } from '../core/contexto';

/** Quanto rende uma criatura do nível `nivel`, em vezes o XP dela no nível 1. */
export function crescimentoDoXp(nivel: number, xp: Pick<Balance['xp'], 'curva'>): number {
  return 1 + (xp.curva.crescimentoPct / 100) * (Math.max(1, nivel) - 1);
}

/** Quantos abates de comuns do próprio nível custa sair do nível `nivel`. */
export function abatesParaProximo(nivel: number, xp: Pick<Balance['xp'], 'curva'>): number {
  return xp.curva.abatesIniciais + xp.curva.abatesPorNivel * (Math.max(1, nivel) - 1);
}

/** XP para passar do nível `nivel` ao seguinte. */
export function xpParaProximo(nivel: number, xp: Pick<Balance['xp'], 'curva'>): number {
  return Math.round(xp.curva.xpDoComum * crescimentoDoXp(nivel, xp) * abatesParaProximo(nivel, xp));
}
