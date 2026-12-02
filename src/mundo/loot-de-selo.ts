import type { ContextoSimulacao } from '../core/contexto';
import { criarEstado, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { hashTexto } from '../core/rng';
import { criarInimigo } from '../entities/fabrica';
import type { PresetInimigo } from '../entities/presets';
import { RARIDADES } from '../modos/modo';
import { lootPctEm } from '../modos/regras-por-zona';
import { sortearItensDoAbate } from '../progression/morte';
import { largarItem, largarPerto, prazoNoChaoMs } from '../world/objetos';
import type { AcampamentoDaFicha } from './acampamento-sala';
import { guardarDropNoBanco } from './banco';
import { escuroDoLugar, horaDoMundo } from './ciclo';
import { recompensaDaNoite } from './noite';

type Regras = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;
type Drop = { itemId: string; qtd: number; ref: string | null };
export type DropNoChao = Drop & { ateMs: number | null };
type Ponto = { x: number; y: number };

/** Devolve somente o que precisa continuar coletável no chão. */
export function destinarDropDoSelo(a: AcampamentoDaFicha, ctx: Regras, drop: Drop, agora: number): DropNoChao | null {
  const item = ctx.conteudo.itens.get(drop.itemId);
  if (!item) return null;
  const raro = RARIDADES.indexOf(item.raridade) >= RARIDADES.indexOf('raro');
  const guardar = raro || item.nivelMinimo >= (a.nivelFogueira ?? 1) - 3;
  if (guardar) {
    const { capacidade, pilhaMax } = ctx.balance.inventario;
    if (guardarDropNoBanco(a.caixa, item, drop.ref, drop.qtd, capacidade * 2, pilhaMax)) return null;
    const compartilhado = a.compartilhado;
    if (compartilhado && guardarDropNoBanco(compartilhado.bau, item, drop.ref, drop.qtd, capacidade * 2 * compartilhado.usuarios.length, pilhaMax)) return null;
  }
  const prazo = !guardar && item.raridade === 'comum' ? 5000 : prazoNoChaoMs(ctx, { ...drop, tipo: 'item' });
  return { itemId: drop.itemId, qtd: drop.qtd, ref: drop.ref, ateMs: prazo === null ? null : agora + prazo };
}

export function largarDropDoSelo(estado: EstadoJogo, ctx: ContextoSimulacao, ponto: Ponto, drop: DropNoChao, agora: number, saida: EventoSimulacao[]): boolean {
  if (drop.ateMs !== null && drop.ateMs <= agora) return true;
  const prazo = drop.ateMs === null ? undefined : drop.ateMs - agora;
  return largarPerto(ctx, ponto.x, ponto.y, (x, y) => largarItem(estado, drop.itemId, x, y, saida, drop.qtd, undefined, drop.ref, prazo));
}

export function lootDaIncursao(a: AcampamentoDaFicha, modelo: ContextoSimulacao, ponto: Ponto, preset: PresetInimigo, nivel: number, instante: number, dono: string): void {
  if (!modelo.modo.loot.itens) return;
  const hora = horaDoMundo(instante, modelo.balance.mundo.ciclo);
  const escuro = escuroDoLugar(hora, modelo.fase.escuroBase ?? 0, false);
  const ctx = { ...modelo, modo: { ...modelo.modo, escuro } };
  const id = `incursao/${dono}/${a.regiao}/${a.x}/${a.y}/${instante}`;
  const estado = criarEstado({ semente: hashTexto(id), faseId: a.regiao });
  const morto = criarInimigo(preset, id, ponto.x, ponto.y, ctx.balance);
  morto.nivel = nivel;
  const mult = lootPctEm(ctx.modo, ponto.x, ponto.y) / 100 * recompensaDaNoite(ctx);
  sortearItensDoAbate(estado, ctx, morto, (itemId, qtd = 1, ref = null) => {
    const sobra = destinarDropDoSelo(a, ctx, { itemId, qtd, ref }, instante);
    if (sobra) (a.dropsNoChao ??= []).push(sobra);
  }, mult, 1);
}

export function limparDropsAusentes(a: AcampamentoDaFicha, agora: number): void {
  if (!a.dropsNoChao) return;
  a.dropsNoChao = a.dropsNoChao.filter(d => d.ateMs === null || d.ateMs > agora);
  if (!a.dropsNoChao.length) delete a.dropsNoChao;
}
