// O Pergaminho do entregador (06/12/2026, D-217). Do baú do acampamento, o jogador escolhe pilhas e um lobo amarelo
// de mochila as leva ao banco dele. Só com uma cidade aberta (14/12/2026, D-229: cada cidade abre no seu dia, `modo.vilasAbertas`).
// Um pergaminho por viagem; a viagem leva tudo ou nada (se o banco não comportar, nada sai do baú).
// O lobo é um objeto do Mundo que só o dono vê (`interesse.ts`, como a luz de XP): aparece ao lado dele e sai correndo
// com a mochila; os itens entram no banco na hora em que ele parte (nada se perde se o jogador sair do jogo).

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { Bolsa, Entidade, ItemNaMochila } from '../entities/entidade';
import { novoObjeto } from '../world/objeto-novo';
import { registrarSaida } from './acampamento-party';
import type { AcampamentoDaFicha } from './acampamento-sala';
import type { MotivoDoMundo } from './avisos';
import { guardarDropNoBanco, slotsDoBanco } from './banco';
import { chaveDoDono } from './objetos-mundo';
import type { FichaDoMundo } from './ficha-mundo';
import { gastarMaterial } from './selos';

import type { ItemDaRemessa } from './acoes';

export const taxaDaRemessa = (quantidade: number): number => 100 + 10 * quantidade;

export function enviarRemessa(p: EnvioPeloEntregador, itens: readonly ItemDaRemessa[], ouroBau = 0, ouroMochila = 0): MotivoDoMundo | null {
  const { ficha, ctx, bolsa, a } = p;
  const bau = p.compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  const banco = { ouro: ficha.banco.ouro, itens: ficha.banco.itens.map(i => ({ ...i })) };
  const selecionadas = new Set<ItemNaMochila>();
  const doBau: ItemNaMochila[] = [];
  let quantidade = 0;
  if (!Number.isSafeInteger(ouroBau) || ouroBau < 0 || !Number.isSafeInteger(ouroMochila) || ouroMochila < 0) return 'sem_ouro';
  if (!itens.length && !ouroBau && !ouroMochila) return 'sem_item';
  for (const pedido of itens) {
    const lista = pedido.origem === 'bau' ? bau.itens : bolsa.mochila;
    const pilha = lista.find(i => i.invId === pedido.invId);
    if (!pilha || selecionadas.has(pilha) || pilha.itemId !== pedido.itemId || pilha.ref !== pedido.ref || pilha.qtd !== pedido.qtd) return 'sem_item';
    const item = ctx.conteudo.itens.get(pilha.itemId);
    if (!item || !guardarDropNoBanco(banco, item, pilha.ref, pilha.qtd, slotsDoBanco(ctx.balance), ctx.balance.inventario.pilhaMax)) return 'banco_cheio';
    selecionadas.add(pilha);
    quantidade += pilha.qtd;
    if (pedido.origem === 'bau') doBau.push(pilha);
  }
  const taxa = taxaDaRemessa(quantidade);
  const credito = ficha.banco.ouro + ouroBau + ouroMochila;
  if (bau.ouro < ouroBau || bolsa.ouro < taxa + ouroMochila || !Number.isSafeInteger(credito)) return 'sem_ouro';
  bau.ouro -= ouroBau;
  bolsa.ouro -= taxa + ouroMochila;
  ficha.banco.ouro = credito;
  ficha.banco.itens = banco.itens;
  bau.itens = bau.itens.filter(i => !selecionadas.has(i));
  bolsa.mochila = bolsa.mochila.filter(i => !selecionadas.has(i));
  if (p.compartilhada && a.compartilhado) for (const i of doBau) registrarSaida(a.compartilhado, chaveDoDono(p.e), i, i.qtd);
  chamarLobo(p.estado, ctx, p.e, true);
  return null;
}

export const ITEM_ENTREGADOR = 'pergaminho_entregador';
export const idDoLobo = (entidadeId: string): string => `entregador-${entidadeId}`;

export interface EnvioPeloEntregador {
  ctx: ContextoSimulacao;
  estado: EstadoJogo;
  e: Entidade;
  bolsa: Bolsa;
  ficha: FichaDoMundo;
  a: AcampamentoDaFicha;
  compartilhada: boolean;
}

/** Manda as pilhas `invIds` do baú ao banco do jogador. Devolve por que não foi, ou null (foi, e o lobo saiu). */
export function enviarPeloEntregador(p: EnvioPeloEntregador, invIds: readonly string[]): MotivoDoMundo | null {
  const { ctx, a, ficha, bolsa } = p;
  if (ctx.modo.vilasAbertas?.length === 0) return 'vila_fechada';
  if (!bolsa.mochila.some((i) => i.itemId === ITEM_ENTREGADOR)) return 'sem_item';
  const bau = p.compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  const ids = [...new Set(invIds)];
  const pilhas = ids.map((id) => bau.itens.find((i) => i.invId === id));
  if (ids.length === 0 || pilhas.some((x) => !x)) return 'sem_item';
  const levadas = pilhas.filter((x): x is ItemNaMochila => !!x);
  // Tudo ou nada: confere numa cópia do banco antes de tirar do baú.
  const slots = slotsDoBanco(ctx.balance), pilhaMax = ctx.balance.inventario.pilhaMax;
  const copia = { ouro: ficha.banco.ouro, itens: ficha.banco.itens.map((i) => ({ ...i })) };
  for (const x of levadas) {
    const item = ctx.conteudo.itens.get(x.itemId);
    if (!item || !guardarDropNoBanco(copia, item, x.ref, x.qtd, slots, pilhaMax)) return 'banco_cheio';
  }
  if (!gastarMaterial(bolsa, ITEM_ENTREGADOR, 1)) return 'sem_item';
  bolsa.mochila = bolsa.mochila.filter((i) => i.qtd > 0);
  ficha.banco.itens = copia.itens;
  bau.itens = bau.itens.filter((i) => !ids.includes(i.invId));
  // No baú da party, a saída conta na cota de quem mandou (como tirar com a mão).
  if (p.compartilhada && a.compartilhado) for (const x of levadas) registrarSaida(a.compartilhado, chaveDoDono(p.e), { itemId: x.itemId, ref: x.ref }, x.qtd);
  chamarLobo(p.estado, ctx, p.e);
  return null;
}

/** O lobo aparece ao lado do dono (`ref`), de `abertoTick` a `valor` (o tick em que some). */
function chamarLobo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, portal = false): void {
  const id = idDoLobo(e.id);
  estado.objetos = estado.objetos.filter((o) => o.objetoId !== id);
  estado.objetos.push(novoObjeto(id, 'lobo_entregador', e.x, e.y, { ref: e.id, ...(portal && { itemId: 'mensageiro_banco' }), abertoTick: estado.tick, valor: estado.tick + ticksDe(ctx.balance.mundo.entregador.duracaoMs) }));
}

/** Tira os lobos que já partiram. */
export function soltarLobos(estado: EstadoJogo): void {
  if (estado.objetos.some((o) => o.tipo === 'lobo_entregador' && o.valor <= estado.tick)) {
    estado.objetos = estado.objetos.filter((o) => o.tipo !== 'lobo_entregador' || o.valor > estado.tick);
  }
}
