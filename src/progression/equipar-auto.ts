// O equipar automático da coleta de loot (14/12/2026, D-228). Onde o modo filtra o loot (`modo.loot.filtro`, o
// Mundo) e o jogador deixou ligado (`FiltroDeLoot.equiparAuto`, ligado por padrão), a peça de equipamento ou a arma
// que entra na mochila pela coleta (pisar ou a lista de loots próximos) é vestida na hora quando:
// - o lugar dela (`slotPadrao`) está vazio; ou
// - a troca melhora a ficha pela mesma comparação das setas (empate não troca).
// Vale fora da faixa de níveis do filtro (uma peça baixa entra no lugar vazio), mas não passa por cima da regra de
// vestir: peça de nível acima do personagem fica na mochila, como no `equipar` à mão. Nas mãos, a troca só acontece
// por outra do mesmo jeito (a mesma família de arma, escudo por escudo, aljava por aljava): o equipar automático
// nunca muda o básico nem tira a familiaridade da classe. A troca passa pelo `equipar` (a ficha e o evento `equipou`).
// Puro.

import { passivasDaBolsa } from '../combat/perfil';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ATRIBUTOS_NEUTROS, type Bolsa, type Entidade } from '../entities/entidade';
import { SLOTS_DE_EQUIPAMENTO, type Slot } from '../modos/modo';
import { baseDaArma } from './buffs';
import { efeitoDoEquipamento } from './derivados';
import { pontosUteis } from './efeitos-atributo';
import { equipar } from './inventario';
import { NOMES_ATRIBUTOS, type Item } from './itens';

/** Simula ambas as peças no mesmo conjunto. Os itens contam no resultado, nunca como pontos investidos. */
function compararTroca(ctx: ContextoSimulacao, bolsa: Bolsa, slot: Slot, atual: Item, candidata: Item): number {
  const outras: Item[] = [];
  for (const s of SLOTS_DE_EQUIPAMENTO) {
    const entrada = bolsa.equipamento[s];
    if (s === slot || !entrada) continue;
    const outra = ctx.conteudo.itens.get(entrada.itemId);
    if (outra) outras.push(outra);
  }
  const defesaPassiva = passivasDaBolsa(ctx, bolsa).reduce((s, p) => s + p.defesa, 0);
  const simular = (peca: Item) => efeitoDoEquipamento(bolsa, [...outras, peca], defesaPassiva, ctx.balance);
  const antes = simular(atual);
  const depois = simular(candidata);
  const r = ctx.balance.coletaLoot.equiparAuto;
  const iniciais = ctx.conteudo.classes.get(bolsa.classeId)?.atributos ?? ATRIBUTOS_NEUTROS;
  const investidos = (a: keyof typeof iniciais) => Math.max(0, bolsa.atributosBase[a] - iniciais[a]);
  const total = NOMES_ATRIBUTOS.reduce((s, a) => s + investidos(a), 0);
  let saldo = (depois.defesa - antes.defesa) * r.porDefesa + (depois.danoPct - antes.danoPct) * r.porPctDeDano;
  for (const a of NOMES_ATRIBUTOS) {
    const ganho = pontosUteis(depois.atributos[a], ctx.balance) - pontosUteis(antes.atributos[a], ctx.balance);
    const foco = total ? investidos(a) / total : 0;
    saldo += ganho * r.porPontoDeAtributo * (1 + foco * r.pesoDoInvestimento);
  }
  // Evita que resíduos de ponto flutuante decidam uma troca empatada.
  return Math.abs(saldo) < 1e-9 ? 0 : Math.sign(saldo);
}

export function compararEquipamento(ctx: ContextoSimulacao, e: Entidade, item?: Item): number | null {
  if (!e.bolsa || item?.tipo !== 'equipamento' || !item.slotPadrao) return null;
  const vestida = e.bolsa.equipamento[item.slotPadrao];
  const atual = vestida && ctx.conteudo.itens.get(vestida.itemId);
  if (!atual) return 1;
  return compararTroca(ctx, e.bolsa, item.slotPadrao, atual, item);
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
  return compararTroca(ctx, bolsa, slot, atual, item) > 0 ? slot : null;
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
