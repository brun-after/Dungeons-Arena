import type { ContextoSimulacao } from '../core/contexto';
import { concluirTrabalho } from './profissoes';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from './buffs';
import { guardarItem, recusarItem } from './inventario';
import { conheceReceita, receitasPocoes } from './receitas-pocao';

/** O cliente só escolhe a receita. A troca é atômica, inclusive quando uma pilha libera a última vaga. */
export function prepararPocao(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, itemId: string, saida: EventoSimulacao[]): void {
  const receita = receitasPocoes.get(itemId);
  if (!receita || ctx.conteudo.itens.get(itemId)?.tipo !== 'consumivel') {
    recusarItem(e, 'nao_encontrado', estado.tick, saida);
    return;
  }
  if (preparar(estado, e, ctx, itemId, receita.ingredientes, 1, saida)) {
    if (e.bolsa) concluirTrabalho(e.bolsa, 'pocoes', itemId, receita.inicial ? 1 : Math.min(5, receita.ingredientes.length + 1));
    saida.push({ t: 'pocaoPreparada', tick: estado.tick, id: e.id, itemId });
  }
}

export function criarPortais(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, qtd: number, saida: EventoSimulacao[]): void {
  if (ctx.modo.id !== 'mundo' || !Number.isInteger(qtd) || qtd < 1 || qtd > 1000) {
    recusarItem(e, 'nao_encontrado', estado.tick, saida);
    return;
  }
  const ingredientes = [{ id: 'fragmento_portal', qtd: qtd * ctx.balance.mundo.portalTemporario.fragmentosAcampamento }];
  if (preparar(estado, e, ctx, 'portal_temporario', ingredientes, qtd, saida)) {
    saida.push({ t: 'portaisCriados', tick: estado.tick, id: e.id, qtd });
  }
}

function preparar(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, itemId: string, ingredientes: readonly { id: string; qtd: number }[], quantidade: number, saida: EventoSimulacao[]): boolean {
  const recusar = (motivo: MotivoItem) => { recusarItem(e, motivo, estado.tick, saida); };
  const b = e.bolsa;
  if (!b) { recusar('sem_mochila'); return false; }
  if (!vivo(e) || e.interacao) { recusar('congelado'); return false; }
  if (emCombate(estado, ctx, e)) { recusar('preparo_em_combate'); return false; }
  const item = ctx.conteudo.itens.get(itemId);
  if (!item) { recusar('nao_encontrado'); return false; }
  if (item.tipo === 'consumivel' && !conheceReceita(b, itemId)) { recusar('receita_desconhecida'); return false; }
  const copia = { ...b, mochila: b.mochila.map((i) => ({ ...i })) };
  for (const { id, qtd } of ingredientes) {
    let falta = qtd;
    for (const i of copia.mochila) {
      if (i.itemId !== id || i.ref !== null) continue;
      const retirar = Math.min(i.qtd, falta);
      i.qtd -= retirar;
      falta -= retirar;
      if (!falta) break;
    }
    if (falta) { recusar('sem_material'); return false; }
  }
  copia.mochila = copia.mochila.filter((i) => i.qtd > 0);
  if (!guardarItem(copia, item, quantidade, ctx.balance.inventario)) { recusar('mochila_cheia'); return false; }
  b.mochila = copia.mochila;
  b.proximoInv = copia.proximoInv;
  return true;
}
