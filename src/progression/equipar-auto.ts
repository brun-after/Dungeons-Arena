// O equipar automático da coleta de loot (14/12/2026, D-228). Onde o modo filtra o loot (`modo.loot.filtro`, o
// Mundo) e o jogador deixou ligado (`FiltroDeLoot.equiparAuto`, ligado por padrão), a peça de equipamento ou a arma
// que entra na mochila pela coleta (pisar ou a lista de loots próximos) é vestida na hora quando:
// - o lugar dela (`slotPadrao`) está vazio; ou
// - ela é melhor que a vestida pela `pontuacaoDoItem` (estritamente maior: empate não troca).
// Vale fora da faixa de níveis do filtro (uma peça baixa entra no lugar vazio), mas não passa por cima da regra de
// vestir: peça de nível acima do personagem fica na mochila, como no `equipar` à mão. Nas mãos, a troca só acontece
// por outra do mesmo jeito (a mesma família de arma, escudo por escudo, aljava por aljava): o equipar automático
// nunca muda o básico nem tira a familiaridade da classe. A troca passa pelo `equipar` (a ficha e o evento `equipou`).
// Puro.

import type { ContextoSimulacao } from '../core/contexto';
import type { RegrasDoEquiparAuto } from '../core/regras-loot';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { RARIDADES, type Slot } from '../modos/modo';
import { baseDaArma } from './buffs';
import { equipar } from './inventario';
import type { Item } from './itens';

/** A força de uma peça para comparar com outra do mesmo lugar (os pesos em `balance.coletaLoot.equiparAuto`). */
export function pontuacaoDoItem(item: Item, r: RegrasDoEquiparAuto): number {
  let pontos = 0;
  for (const b of Object.values(item.bonusAtributos)) pontos += b.valor * (b.modo === 'pct' ? r.porPctDeAtributo : r.porPontoDeAtributo);
  const raridade = Math.max(0, RARIDADES.indexOf(item.raridade));
  return pontos + item.bonusDefesa * r.porDefesa + item.nivelMinimo * r.porNivel + raridade * r.porRaridade;
}

export function indicadorDeEquipamento(ctx: ContextoSimulacao, e: Entidade, item?: Item): string {
  if (!e.bolsa || item?.tipo !== 'equipamento' || !item.slotPadrao) return '';
  const vestida = e.bolsa.equipamento[item.slotPadrao];
  const atual = vestida && ctx.conteudo.itens.get(vestida.itemId);
  if (!atual) return ' ↑';
  const regras = ctx.balance.coletaLoot.equiparAuto;
  const diferenca = pontuacaoDoItem(item, regras) - pontuacaoDoItem(atual, regras);
  return diferenca > 0 ? ' ↑' : diferenca < 0 ? ' ↓' : ' =';
}

const MAOS: ReadonlySet<Slot> = new Set<Slot>(['arma_principal', 'arma_secundaria']);

/** O jeito da peça de mão: a família da arma, ou o desenho (escudo), ou o ícone (aljava, tomo). */
function jeitoNaMao(ctx: Pick<ContextoSimulacao, 'conteudo'>, item: Item): string {
  const desenho = baseDaArma(ctx, item.id);
  return (desenho ? ctx.conteudo.armas.armas.get(desenho)?.familia : undefined) ?? desenho ?? item.icone;
}

/** O lugar onde o equipar automático vestiria a peça agora, ou null se ela não deve ser vestida sozinha. */
export function lugarDoEquiparAuto(ctx: ContextoSimulacao, e: Entidade, item: Item): Slot | null {
  const bolsa = e.bolsa;
  const slot = item.slotPadrao;
  if (!bolsa || item.tipo !== 'equipamento' || !slot || e.nivel < item.nivelMinimo) return null;
  const vestida = bolsa.equipamento[slot];
  const atual = vestida ? ctx.conteudo.itens.get(vestida.itemId) : undefined;
  if (!atual) return slot;
  if (MAOS.has(slot) && jeitoNaMao(ctx, atual) !== jeitoNaMao(ctx, item)) return null;
  const r = ctx.balance.coletaLoot.equiparAuto;
  return pontuacaoDoItem(item, r) > pontuacaoDoItem(atual, r) ? slot : null;
}

/** O jogador quer o equipar automático (onde o modo filtra o loot; sem filtro guardado, o padrão: ligado)? */
export function querEquiparAuto(ctx: ContextoSimulacao, e: Entidade): boolean {
  return ctx.modo.loot.filtro && e.controlador !== 'ia' && e.filtroLoot?.equiparAuto !== false;
}

/**
 * Logo depois da coleta: a peça acabou de entrar na mochila (equipamento não empilha, então é a última entrada).
 * Veste se o lugar está vazio ou se ela é melhor; a vestida antes volta para a mochila (a troca sempre cabe).
 */
export function equiparAoColetar(ctx: ContextoSimulacao, e: Entidade, item: Item, tick: number, saida: EventoSimulacao[]): void {
  if (!querEquiparAuto(ctx, e)) return;
  const entrada = e.bolsa?.mochila.at(-1);
  const slot = lugarDoEquiparAuto(ctx, e, item);
  if (!slot || entrada?.itemId !== item.id) return;
  equipar(e, ctx, entrada.invId, slot, tick, saida);
}
