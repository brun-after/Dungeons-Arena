import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { Entidade } from '../../entities/entidade';
import { recargaRestante } from '../acao';
import { cabemBombas } from './bombas';
import { alquimista, contem, controlavel, idFormula, type Formula } from './tipos';

export const equipadas = (e: Entidade) => e.bolsa?.barra.slice(0, 2) ?? e.habilidades.slice(0, 2);

export function arremesso(e: Entidade) {
  const u = e.acao?.uso;
  return u && !u.beber ? u : undefined;
}

/** Inclui a animação de saída. Um comando rápido pertence à bomba que já foi paga. */
export function cargasDaRetorta(s: EstadoJogo, e: Entidade) {
  const saindo = arremesso(e);
  let total = saindo ? 1 : 0;
  let controlaveis = saindo && !saindo.aliado && saindo.comando !== 'detonar' ? 1 : 0;
  for (const b of s.bombas ?? []) {
    if (b.donoId !== e.id || b.detonar) continue;
    total++;
    if (controlavel(b)) controlaveis++;
  }
  return { total, controlaveis };
}

/** O último arremesso pago já ocupa a vaga enquanto o frasco sai da mão. */
export function noLimiteDeBombas(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade) {
  return !cabemBombas(s,ctx,e,arremesso(e) ? 1 : 0);
}

export function comandoDaFormula(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, f: Formula) {
  const id = idFormula(f);
  const limite = noLimiteDeBombas(s,ctx,e);
  if (limite || recargaRestante(s, e.id, id)) {
    if (!cargasDaRetorta(s,e).controlaveis) return limite ? 'aguardar' : 'recarga';
    return equipadas(e)[0] === id ? 'atrair' : 'repelir';
  }
  if ((e.retorta?.rupturaAte ?? 0) > s.tick) return 'ruptura';
  const p = e.retorta?.preparo;
  return !p ? 'preparar' : contem(p,f) ? 'lancar' : 'misturar';
}

export function nucleosAtivos(s: EstadoJogo, e: Entidade) {
  return s.residuos?.filter(r => r.donoId === e.id && r.ateTick > s.tick && contem(r,'eter')) ?? [];
}

export function comandoDeMovimento(s: EstadoJogo, e: Entidade, botao: number | undefined) {
  if (!alquimista(e)) return;
  if (botao === 2 && cargasDaRetorta(s,e).total) return 'Detonar';
  if (botao === 2 && nucleosAtivos(s,e).length) return 'Implodir';
  if (!e.retorta?.preparo) return;
  if (botao === 1) return 'Beber';
  if (botao === 0) return 'Cancelar';
  return undefined;
}
