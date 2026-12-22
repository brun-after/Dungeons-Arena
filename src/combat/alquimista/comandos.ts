import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Celula } from '../../core/comandos';
import { renovarSeguimento, vivo, type Entidade } from '../../entities/entidade';
import { podeTransportar, portadorEm } from './portadores';
import { tiroLivre } from '../linha-de-tiro';
import { acaoBloqueada } from '../efeitos';
import { habilidadeDoAtor, perfilPara } from '../perfil';
import { chaveRecarga, iniciarAcao, recargaRestante } from '../acao';
import { registrarRecarga } from '../cargas';
import { alquimista, formulaDe, idFormula, retorta, type Uso } from './tipos';
import { detonarNoComando, limiteDeBombas, manipular } from './bombas';
import { detonacaoDaVia } from './vias';

import { arremesso, comandoDaFormula, comandoDeMovimento, equipadas, nucleosAtivos } from './controles';
export { equipadas } from './controles';

function usar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, uso: Uso, alvo: Celula | string | undefined, saida: EventoSimulacao[]) {
  const id = idFormula(uso.a);
  const recusar = (motivo: 'recurso' | 'recarga' | 'sem_alvo') => {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: e.id, habilidadeId: id, motivo });
  };
  const barra = equipadas(e);
  const outro = uso.b && idFormula(uso.b);
  if (!barra.includes(id) || (outro && !barra.includes(outro))) { delete retorta(e).preparo; return; }
  if (outro && recargaRestante(estado, e.id, outro)) { recusar('recarga'); return; }
  const b = outro && habilidadeDoAtor(ctx, e, outro, estado.tick);
  if (outro && !b) return;
  if (uso.beber) alvo = { x: e.x, y: e.y };
  else if (alvo && typeof alvo !== 'string') alvo = portadorEm(estado, ctx, e, uso, alvo)?.id ?? alvo;
  if (typeof alvo === 'string') {
    const escolhido = buscarEntidade(estado, alvo);
    if (!escolhido || !vivo(escolhido)) { recusar('sem_alvo'); return; }
    if (podeTransportar(estado, ctx, e, escolhido)) {
      if (!tiroLivre(estado,ctx,e,escolhido)) { recusar('sem_alvo'); return; }
      uso.aliado = escolhido.id;
      alvo = { x: escolhido.x, y: escolhido.y };
    }
  }
  // Trocar a Retorta durante a conjuração não perde a vaga do arremesso já pago.
  if (!uso.beber) uso.limiteBombas = limiteDeBombas(ctx,e);
  if (!iniciarAcao(estado, ctx, e, id, alvo, saida, false, undefined, uso)) return;
  renovarSeguimento(e);
  if (b) {
    registrarRecarga(estado, chaveRecarga(e.id, b.id), b.recargaMs * (1 + perfilPara(ctx, e, b).recargaPct / 100), b);
  }
  delete retorta(e).preparo;
}

/** A confirmação é atômica. Preparar ou redirecionar bombas não inicia a próxima ação. */
export function pedirFormula(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, alvo: string | Celula | undefined, saida: EventoSimulacao[]): boolean {
  const f = formulaDe(id);
  if (!f || !alquimista(e)) return false;
  const barra = equipadas(e);
  if (!vivo(e) || !barra.includes(id) || !e.habilidades.includes(id) || acaoBloqueada(e, estado.tick, 'magico')) return true;
  const r = retorta(e);
  if (r.preparo && (!barra.includes(idFormula(r.preparo.a)) || (r.preparo.b && !barra.includes(idFormula(r.preparo.b))))) delete r.preparo;
  const comando = comandoDaFormula(estado,ctx,e,f);
  if (comando === 'aguardar') return true;
  if (comando === 'atrair' || comando === 'repelir') {
    const u = arremesso(e);
    if (e.acao && u && !u.aliado && u.comando !== 'detonar') e.acao.uso = { ...u, comando };
    const mira = typeof alvo === 'string' ? buscarEntidade(estado,alvo) : alvo;
    manipular(estado,e,comando === 'atrair',mira);
  } else if (comando === 'recarga' || comando === 'ruptura') {
    saida.push({ t:'acaoRecusada', tick:estado.tick, atorId:e.id, habilidadeId:id, motivo:comando === 'ruptura' ? 'bloqueado' : 'recarga' });
  } else if (comando === 'preparar') r.preparo = { a: f };
  else if (comando === 'misturar' && r.preparo) r.preparo = { a: r.preparo.a, b: f };
  else if (r.preparo) usar(estado, ctx, e, { ...r.preparo }, alvo, saida);
  return true;
}

export function movimentoRetorta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, botao: number | undefined, saida: EventoSimulacao[]) {
  if (!vivo(e)) return false;
  const comando = comandoDeMovimento(estado,e,botao);
  if (comando === 'Beber' && e.retorta?.preparo) {
    usar(estado, ctx, e, { ...e.retorta.preparo, beber: true }, undefined, saida);
    return true;
  }
  if (comando === 'Implodir') {
    if (acaoBloqueada(e, estado.tick, 'magico')) return true;
    // Usa exatamente o fim natural do campo, com o que já foi capturado.
    for (const r of nucleosAtivos(estado,e)) {
      const alvo = r.presa && buscarEntidade(estado,r.presa);
      if (alvo && vivo(alvo)) { r.x = alvo.x; r.y = alvo.y; }
      r.ateTick = estado.tick;
    }
    return true;
  }
  if (comando === 'Detonar') {
    if (acaoBloqueada(e, estado.tick, 'magico')) return true;
    const u = arremesso(e);
    if (e.acao && u) e.acao.uso = { ...u, comando: 'detonar' };
    for (const b of estado.bombas ?? []) if (b.donoId === e.id) detonarNoComando(estado,b);
    detonacaoDaVia(estado, ctx, e, saida);
    return true;
  }
  if (comando === 'Cancelar' && e.retorta) delete e.retorta.preparo;
  return false;
}
