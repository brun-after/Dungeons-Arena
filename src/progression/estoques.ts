import type { Item } from './itens';
import type { ObjetoNoMundo } from '../core/estado';
import { hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';

export interface Lote {
  ativos: number;
  vendidos: Record<string, number>;
  rodada: number;
}
export interface Revenda { itemId: string; ref: string | null; qtd: number; ate: number }
export type ObterLote = (id: string, rodada: number) => Lote;
const percentuais = { comum:70, incomum:60, raro:50, epico:40, lendario:30, ultima:20 };

export function quantidadeInicial(ativos: number, raridade: Item['raridade']) {
  return Math.max(1,Math.ceil(ativos*percentuais[raridade]/100));
}

export function aceitaVenda(loja: ObjetoNoMundo,item: Item) {
  return loja.ref !== 'errante' || item.tipo !== 'material' || percentuais[item.raridade] <= 50;
}

export function fatorDaOferta(loja: ObjetoNoMundo, itemId: string, normal: number) {
  return loja.ref !== 'errante' ? normal : (80+hashTexto([loja.objetoId,loja.lote?.rodada,itemId].join('/'))%121)/100;
}

export function saldoLoja(loja: ObjetoNoMundo, item: Item, tick: number, catalogo: boolean) {
  const l = loja.lote;
  const base = !catalogo ? 0 : !l ? Infinity : Math.max(0,quantidadeInicial(l.ativos,item.raridade)-(l.vendidos[item.id] ?? 0));
  const extras = loja.revendas?.reduce((n,v) => n + (v.itemId === item.id && v.ate > tick ? v.qtd : 0),0) ?? 0;
  return base + extras;
}

export function exporRevenda(loja: ObjetoNoMundo, itemId: string, ref: string | null, qtd: number, tick: number) {
  const revendas = loja.revendas = (loja.revendas ?? []).filter(v => v.ate > tick && v.qtd);
  const ate = tick + ticksDe(180_000);
  const igual = revendas.find(v => v.itemId === itemId && v.ref === ref && v.ate === ate);
  if (igual) igual.qtd += qtd;
  else revendas.push({ itemId,ref,qtd,ate });
}
