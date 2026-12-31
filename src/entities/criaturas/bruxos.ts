import { iniciarAcao, recargaRestante } from '../../combat/acao';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
import { tiroLivre } from '../../combat/linha-de-tiro';
import { SELO_DO_OCASO } from '../../combat/selo-do-ocaso';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { pararMovimento } from '../../world/movimento';
import type { Entidade, EstadoIa } from '../entidade';

/** Trava a célula no início. O aviso e a interrupção usam a conjuração comum. */
export function tentarSeloDoOcaso(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade, saida: EventoSimulacao[]): boolean {
  if (e.acao || s.tick < ia.proximoAtaqueTick || recargaRestante(s, e.id, SELO_DO_OCASO) > 0) return false;
  const h = ctx.conteudo.habilidades.get(SELO_DO_OCASO);
  const mira = celulaOcupada(alvo);
  if (!h || chebyshev(e, mira) > h.alcanceCelulas || !tiroLivre(s, ctx, celulaOcupada(e), mira)) return false;
  if (!iniciarAcao(s, ctx, e, h.id, mira, saida)) return false;
  pararMovimento(e);
  ia.proximoAtaqueTick = s.tick + ticksDe(2900);
  ia.ataquesFeitos++;
  return true;
}
