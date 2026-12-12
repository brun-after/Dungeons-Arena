// A ultimate do par da barra (marco 40, 13/11/2026, D-160): as duas skills das teclas 1 e 2. Separado do medidor
// (carga-ultimate.ts) para a runa consultar sem depender dele. Puro.
// Marco 59 (05/12/2026, D-214): a ultimate é a da classe para aquele par de skills (ultimates.ts), não mais a família
// dos papéis.

import type { ContextoSimulacao } from '../core/contexto';
import { SLOTS_CLASSE, type Entidade } from '../entities/entidade';
import { ultimateDoPar, unicaDaClasse, type Ultimate } from './ultimates';

/** O par da ultimate: as duas skills das teclas 1 e 2 (sem bolsa, como na arena, as duas primeiras habilidades). */
export function parDaUltimate(e: Pick<Entidade, 'bolsa' | 'habilidades'>): readonly [string, string] | null {
  const [a, b] = e.bolsa ? e.bolsa.barra.slice(0, SLOTS_CLASSE) : e.habilidades.slice(0, SLOTS_CLASSE);
  return a && b ? [a, b] : null;
}

/** A ultimate da classe para o par das teclas 1 e 2; null sem classe ou sem par (as skills dos inimigos não formam). */
export function ultimateDe(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Pick<Entidade, 'bolsa' | 'habilidades' | 'classeId'>): Ultimate | null {
  const par = parDaUltimate(e);
  const classe = e.bolsa?.classeId ?? e.classeId;
  if (!classe) return null;
  // Marco 61 (D-222): a ultimate única da classe vale sem par na barra.
  return par ? ultimateDoPar(ctx.conteudo.ultimates, classe, par[0], par[1]) : unicaDaClasse(ctx.conteudo.ultimates, classe);
}
