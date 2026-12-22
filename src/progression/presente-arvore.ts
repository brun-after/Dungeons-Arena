import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { arvoreNatural } from '../entities/arvore';
import { vivo, type Entidade } from '../entities/entidade';
import { largarItem, largarOuro, largarPerto } from '../world/objetos';

const PRESENTES = [['runa_de_fusao', 1], ['orquidea_fenix', 2], ['madeira_antiga', 5]] as const;

/** A morte e a despedida pacífica usam o mesmo tesouro. Não dispara uma habilidade de área. */
export function tesouroDaArvore(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]) {
  const { x, y } = e;
  const prazo = ctx.modo.loot.filtro ? ctx.balance.economia.prazoNoChao.abateMs : undefined;
  for (const [id, qtd] of PRESENTES) {
    const caiu = largarPerto(ctx, x, y, (cx, cy) => largarItem(estado, id, cx, cy, saida, qtd, undefined, null, prazo), 4);
    if (!caiu) largarItem(estado, id, x, y, saida, qtd, undefined, null, prazo, true);
  }
  const ouro = 450;
  if (!largarPerto(ctx, x, y, (cx, cy) => largarOuro(estado, ouro, cx, cy, saida), 4)) {
    largarOuro(estado, ouro, x, y, saida, true);
  }
  saida.push({ t: 'redemoinhoDeFolhas', tick: estado.tick, x: e.px, y: e.py });
}

/** Retira sem abate, experiência ou cadáver. Invalida também referências de impactos do mesmo tick. */
export function agradecerCuidado(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, autor: Entidade | undefined, saida: EventoSimulacao[]) {
  if (!arvoreNatural(e) || !vivo(e) || !autor || autor.controlador === 'ia') return false;
  e.morto = true;
  e.acao = null;
  tesouroDaArvore(estado, ctx, e, saida);
  estado.entidades = estado.entidades.filter(a => a !== e);
  return true;
}
