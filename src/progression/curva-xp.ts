// 23/12/2026 (D-235): a curva de XP, numa linha só do nível 1 ao 100. A medida é o abate de uma criatura comum do nível
// do jogador: subir de nível custa `abatesIniciais` abates no nível 1 e `abatesPorNivel` a mais a cada nível. Como a
// criatura de nível alto rende mais (`crescimentoPct`), o custo em XP cresce junto e não sobra degrau em nível nenhum.
// O ritmo é do modo: a Campanha usa o de `balance.xp.curva`, e o Mundo tem o dele (`abatesPorNivelXp` no JSON do modo).
// Por isso as funções pedem a curva, que sai de `curvaDeXp(ctx)`, e nunca o balance inteiro.
// Puro, sem imports do personagem: a fábrica dos inimigos e a subida de nível leem a mesma curva.

import type { Balance } from '../core/contexto';
import type { CurvaXp } from '../core/regras-xp';
import type { ModoDeJogo } from '../modos/modo';

/** A curva que vale neste modo. */
export function curvaDeXp(ctx: { balance: Pick<Balance, 'xp'>; modo: Pick<ModoDeJogo, 'abatesPorNivelXp'> }): CurvaXp {
  const { curva } = ctx.balance.xp;
  const doModo = ctx.modo.abatesPorNivelXp;
  return doModo === undefined ? curva : { ...curva, abatesPorNivel: doModo };
}

/** Quanto rende uma criatura do nível `nivel`, em vezes o XP dela no nível 1. É igual em todo modo. */
export function crescimentoDoXp(nivel: number, curva: Pick<CurvaXp, 'crescimentoPct'>): number {
  return 1 + (curva.crescimentoPct / 100) * (Math.max(1, nivel) - 1);
}

/** Quantos abates de comuns do próprio nível custa sair do nível `nivel`. */
export function abatesParaProximo(nivel: number, curva: CurvaXp): number {
  return curva.abatesIniciais + curva.abatesPorNivel * (Math.max(1, nivel) - 1);
}

/** XP para passar do nível `nivel` ao seguinte. */
export function xpParaProximo(nivel: number, curva: CurvaXp): number {
  return Math.round(curva.xpDoComum * crescimentoDoXp(nivel, curva) * abatesParaProximo(nivel, curva));
}
