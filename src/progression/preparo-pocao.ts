import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from './buffs';
import { guardarItem, recusarItem } from './inventario';
import { conheceReceita, receitasPocoes } from './receitas-pocao';

/** O cliente só escolhe a receita. A troca é atômica, inclusive quando uma pilha libera a última vaga. */
export function prepararPocao(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, itemId: string, saida: EventoSimulacao[]): void {
  const recusar = (motivo: MotivoItem) => { recusarItem(e, motivo, estado.tick, saida); };
  const b = e.bolsa;
  if (!b) { recusar('sem_mochila'); return; }
  if (!vivo(e) || e.interacao) { recusar('congelado'); return; }
  if (emCombate(estado, ctx, e)) { recusar('preparo_em_combate'); return; }
  const receita = receitasPocoes.get(itemId);
  const item = ctx.conteudo.itens.get(itemId);
  if (!receita || !item || item.tipo !== 'consumivel') { recusar('nao_encontrado'); return; }
  if (!conheceReceita(b, itemId)) { recusar('receita_desconhecida'); return; }
  const copia = { ...b, mochila: b.mochila.map((i) => ({ ...i })) };
  for (const { id, qtd } of receita.ingredientes) {
    let falta = qtd;
    for (const i of copia.mochila) {
      if (i.itemId !== id || i.ref !== null) continue;
      const retirar = Math.min(i.qtd, falta);
      i.qtd -= retirar;
      falta -= retirar;
      if (!falta) break;
    }
    if (falta) { recusar('sem_material'); return; }
  }
  copia.mochila = copia.mochila.filter((i) => i.qtd > 0);
  if (!guardarItem(copia, item, 1, ctx.balance.inventario)) { recusar('mochila_cheia'); return; }
  b.mochila = copia.mochila;
  b.proximoInv = copia.proximoInv;
  saida.push({ t: 'pocaoPreparada', tick: estado.tick, id: e.id, itemId });
}
