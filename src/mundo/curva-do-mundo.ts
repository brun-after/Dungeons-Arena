// 23/12/2026 (D-235): a curva de XP do Mundo para quem não tem o contexto da sala (contratos, leitura da ficha).

import { modoPorId, type Conteudo } from '../core/conteudo';
import { BALANCE_PADRAO } from '../core/contexto';
import type { CurvaXp } from '../core/regras-xp';
import { curvaDeXp } from '../progression/curva-xp';

export function curvaDoMundo(conteudo: Conteudo): CurvaXp {
  return curvaDeXp({ balance: BALANCE_PADRAO, modo: modoPorId(conteudo, 'mundo') });
}
