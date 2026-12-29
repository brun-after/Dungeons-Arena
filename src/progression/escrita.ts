import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { vivo, type Bolsa, type Entidade } from '../entities/entidade';
import { formulaDaFusao, idDaFusao, lerIdDaFusao, materiaisDaReceita, raridadeDaFusao } from '../combat/fusao/receita';
import { definicaoDe } from '../combat/compilar-habilidade';
import { emCombate } from './buffs';
import { guardarItem, recusarItem } from './inventario';
import { nivelParaRank, ticksDeEstudo } from './habilidades-personagem';
import { maestria, registrarEscrita } from './profissoes';
import { mesmaFormulaConhecida } from './fusao-raridade';
import regras from '../data/profissoes.json';

export type Edicao = 'livro' | 'receita';
export function orcamento(b: Bolsa, id: string, tipo: Edicao) {
  const r = lerIdDaFusao(id);
  const f = formulaDaFusao(id);
  if (!r || !f || !b.conhecidas.some(h => h.id === id)) return null;
  const propria = b.caderno?.[f]?.propria;
  const livro = tipo === 'livro';
  if (b.feridas?.[id] || !propria || !r.partes.every(p => b.conhecidas.some(h => h.id === p))) return null;
  const grau = livro ? 3 : 2;
  const ref = livro ? idDaFusao({ ...r, raridade: propria }) : f;
  const custo = regras.escrita[livro ? propria : 0];
  if (!custo) return null;
  const materiais = new Map<string, number>();
  for (const m of [...custo.itens, ...(livro ? [...materiaisDaReceita(r), ...r.runas.map(el => 'runa_' + el)] : [])]) {
    materiais.set(m, (materiais.get(m) ?? 0) + 1);
  }
  const falta = [...materiais].some(([m, n]) => b.mochila.reduce((s, i) => s + (i.itemId === m && i.ref === null ? i.qtd : 0), 0) < n);
  const impedimento = maestria(b, 'transmutacao').grau < grau ? 'Requer grau ' + (livro ? 'III' : 'II')
    : livro && (b.compreensao?.[id] ?? 0) < 100 ? 'Requer compreensão completa'
    : b.ouro < custo.ouro ? 'Falta ouro' : falta ? 'Faltam materiais' : null;
  return { f, ref, materiais, ouro: custo.ouro, impedimento, produto: livro ? 'livro_transmutado' : 'formula_transmutada' };
}

export function publicar(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, id: string, tipo: Edicao, saida: EventoSimulacao[]) {
  const b = e.bolsa;
  if (!b || !vivo(e) || e.interacao || ctx.modo.id !== 'mundo' || emCombate(estado, ctx, e)) return;
  const plano = orcamento(b, id, tipo);
  if (!plano || plano.impedimento) { recusarItem(e, 'sem_material', estado.tick, saida); return; }
  const item = ctx.conteudo.itens.get(plano.produto);
  if (!item || !definicaoDe(ctx, plano.ref)) return;
  const copia = { ...b, mochila: b.mochila.map(i => ({ ...i })) };
  for (const i of copia.mochila) {
    if (i.ref !== null) continue;
    const falta = plano.materiais.get(i.itemId) ?? 0;
    if (!falta) continue;
    const usar = Math.min(i.qtd, falta);
    i.qtd -= usar;
    plano.materiais.set(i.itemId, falta - usar);
  }
  copia.mochila = copia.mochila.filter(i => i.qtd > 0);
  if (!guardarItem(copia, item, 1, ctx.balance.inventario, plano.ref)) { recusarItem(e, 'mochila_cheia', estado.tick, saida); return; }
  b.mochila = copia.mochila;
  b.proximoInv = copia.proximoInv;
  b.ouro -= plano.ouro;
  registrarEscrita(b, plano.f);
  saida.push({ t: 'publicacao', tick: estado.tick, id: e.id, itemId: item.id });
}

export function lerPublicacao(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, ref: string, livro: boolean, saida: EventoSimulacao[]): MotivoItem | null {
  const b = e.bolsa;
  const f = formulaDaFusao(ref);
  if (!f || !b || ctx.modo.id !== 'mundo' || !definicaoDe(ctx, ref)) return 'nao_consumivel';
  if (!vivo(e) || emCombate(estado, ctx, e)) return 'em_perigo';
  const registro = b.caderno?.[f] ?? {};
  if (!livro) {
    if (registro.registrada || registro.propria) return 'receita_conhecida';
    (b.caderno ??= {})[f] = { ...registro, registrada: true };
    return null;
  }
  const conhecida = mesmaFormulaConhecida(b, ref);
  if (b.feridas?.[ref] || (conhecida && b.feridas?.[conhecida])) return 'livro_ferida';
  if (b.estudo) return 'estudando';
  if (b.conhecidas.some(h => h.id === ref) || (conhecida && raridadeDaFusao(conhecida) <= raridadeDaFusao(ref))) return 'ja_conhece';
  if (e.nivel < nivelParaRank(ctx, ref, 1)) return 'nivel_insuficiente';
  if (!conhecida && b.pontosHabilidade < 1) return 'livro_ponto';
  const totalTicks = ticksDeEstudo(ctx, e, ref);
  if (!conhecida) b.pontosHabilidade--;
  (b.caderno ??= {})[f] = { ...registro, lida: true };
  b.estudo = { id: ref, totalTicks, restanteTicks: totalTicks, aceleracoes: 0, velocidade12: 12, fracao12: 0 };
  saida.push({ t: 'estudoIniciado', tick: estado.tick, id: e.id, habilidadeId: ref, totalTicks });
  return null;
}
