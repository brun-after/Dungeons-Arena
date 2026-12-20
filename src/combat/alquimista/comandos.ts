import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Celula } from '../../core/comandos';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar } from '../../modos/relacao';
import { tiroLivre } from '../linha-de-tiro';
import { acaoBloqueada } from '../efeitos';
import { habilidadeDoAtor, perfilPara } from '../perfil';
import { chaveRecarga, custoDaHabilidade, iniciarAcao, recargaRestante } from '../acao';
import { registrarRecarga } from '../cargas';
import { alquimista, contem, formulaDe, idFormula, livre, retorta, type Uso } from './tipos';
import { cabemBombas, manipular } from './bombas';
import { detonacaoDaVia } from './vias';

export const equipadas = (e: Entidade) => e.bolsa?.barra.slice(0, 2) ?? e.habilidades.slice(0, 2);
export function possuiBomba(estado: EstadoJogo, e: Entidade, solta = false): boolean {
  return !!estado.bombas?.some(b => b.donoId === e.id && !b.detonar && (!solta || livre(b)));
}
function usar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, uso: Uso, alvo: Celula | string | undefined, saida: EventoSimulacao[]) {
  const id = idFormula(uso.a);
  const recusar = (motivo: 'recurso' | 'limite' | 'recarga' | 'sem_alvo') => {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: e.id, habilidadeId: id, motivo });
  };
  const barra = equipadas(e);
  const outro = uso.b && idFormula(uso.b);
  if (!barra.includes(id) || (outro && !barra.includes(outro))) { delete retorta(e).preparo; return; }
  if (outro && recargaRestante(estado, e.id, outro)) { recusar('recarga'); return; }
  const a = habilidadeDoAtor(ctx, e, id, estado.tick);
  const b = outro && habilidadeDoAtor(ctx, e, outro, estado.tick);
  if (!a || (outro && !b)) return;
  const extra = b ? custoDaHabilidade(ctx, e, b).custoMana : 0;
  if (e.mana < custoDaHabilidade(ctx, e, a).custoMana + extra) { recusar('recurso'); return; }
  if (uso.beber) alvo = { x: e.x, y: e.y };
  if (typeof alvo === 'string') {
    const escolhido = buscarEntidade(estado, alvo);
    if (!escolhido || !vivo(escolhido)) { recusar('sem_alvo'); return; }
    if (escolhido !== e && podeAjudar(e, escolhido, ctx.modo)) {
      if (!tiroLivre(estado,ctx,e,escolhido)) { recusar('sem_alvo'); return; }
      uso.aliado = escolhido.id;
      alvo = { x: escolhido.x, y: escolhido.y };
    }
  }
  if (!uso.beber && !uso.aliado && !cabemBombas(estado, ctx, e)) { recusar('limite'); return; }
  if (!iniciarAcao(estado, ctx, e, id, alvo, saida, false, undefined, uso)) return;
  if (b) {
    e.mana -= extra;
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
  if (recargaRestante(estado, e.id, id)) {
    if (possuiBomba(estado, e, true)) manipular(estado, e, barra[0] === id);
    return true;
  }
  if ((r.rupturaAte ?? 0) > estado.tick) return true;
  if (r.preparo && (!barra.includes(idFormula(r.preparo.a)) || (r.preparo.b && !barra.includes(idFormula(r.preparo.b))))) delete r.preparo;
  if (!r.preparo) r.preparo = { a: f };
  else if (!contem(r.preparo, f)) r.preparo.b = f;
  else usar(estado, ctx, e, { ...r.preparo }, alvo, saida);
  return true;
}
export function movimentoRetorta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, botao: number | undefined, saida: EventoSimulacao[]) {
  if (!alquimista(e) || !vivo(e)) return false;
  if (botao === 1 && e.retorta?.preparo) {
    usar(estado, ctx, e, { ...e.retorta.preparo, beber: true }, undefined, saida);
    return true;
  }
  if (botao === 2 && possuiBomba(estado, e)) {
    if (acaoBloqueada(e, estado.tick, 'magico')) return true;
    for (const b of estado.bombas ?? []) if (b.donoId === e.id) b.detonar = true;
    detonacaoDaVia(estado, ctx, e, saida);
    return true;
  }
  if (botao === 0 && e.retorta) delete e.retorta.preparo;
  return false;
}
