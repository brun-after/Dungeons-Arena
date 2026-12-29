import oficios from '../data/profissoes.json';
import { aleatorio } from '../core/rng';
import type { ContextoSimulacao } from '../core/contexto';
import { concluirTrabalho, maestria } from './profissoes';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from './buffs';
import { guardarItem, recusarItem } from './inventario';
import { conheceReceita, receitasPocoes } from './receitas-pocao';

/** O cliente só escolhe a receita. A troca é atômica, inclusive quando uma pilha libera a última vaga. */
export function prepararPocao(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, itemId: string, saida: EventoSimulacao[], qtd = 1): void {
  const receita = receitasPocoes.get(itemId);
  const item = ctx.conteudo.itens.get(itemId);
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > oficios.loteMax || !receita || item?.tipo !== 'consumivel') {
    recusarItem(e, 'nao_encontrado', estado.tick, saida);
    return;
  }
  const custo = receita.ingredientes.map(i => ({ id: i.id, qtd: i.qtd * qtd }));
  if (!preparar(estado, e, ctx, itemId, custo, qtd, saida) || !e.bolsa) return;
  const dificuldade = receita.inicial ? 1 : Math.min(5, receita.ingredientes.length + 1);
  let extras = 0;
  for (let i = 0; i < qtd; i++) {
    const chance = maestria(e.bolsa, 'pocoes').excelencia;
    if (chance && aleatorio(estado.rng) * 100 < chance && guardarItem(e.bolsa, item, 1, ctx.balance.inventario)) extras++;
    concluirTrabalho(e.bolsa, 'pocoes', itemId, dificuldade);
  }
  saida.push({ t: 'pocaoPreparada', tick: estado.tick, id: e.id, itemId, qtd, extras });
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
