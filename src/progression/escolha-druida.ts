import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { recalcularFicha } from './derivados';
import { rankDeClassePeloNivel } from './habilidades-classe';

/** A troca é atômica. Só saem as formas de partida provisórias, nunca as de livros. */
export function escolherFormas(e: Entidade, ctx: ContextoSimulacao, primeira: string, segunda: string, tick: number, saida: EventoSimulacao[]): boolean {
  const b = e.bolsa;
  if (!b || b.classeId !== 'aventureiro' || !b.formasProvisorias || primeira === segunda) return false;
  const dupla = [primeira, segunda];
  const formas = ctx.conteudo.druida.porSkill;
  if (!dupla.every(id => formas.has(id))) return false;
  const trocar = new Set(b.formasProvisorias);
  const mantidas = b.conhecidas.filter(c => !trocar.has(c.id) || dupla.includes(c.id));
  for (const id of dupla) {
    const atual = mantidas.find(c => c.id === id);
    const rank = rankDeClassePeloNivel(ctx, id, e.nivel, atual?.caminhos ?? []);
    if (atual) atual.rank = Math.max(atual.rank, rank);
    else mantidas.push({ id, rank: Math.max(1, rank), caminhos: [] });
  }
  b.conhecidas = mantidas;
  b.barra.splice(0, 2, primeira, segunda);
  if (b.estudo && dupla.includes(b.estudo.id)) b.estudo = null;
  delete b.formasProvisorias;
  b.formasDefinidas = true;
  recalcularFicha(e, ctx);
  for (const c of mantidas) {
    if (dupla.includes(c.id)) saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: c.id, rank: c.rank, caminho: null });
  }
  return true;
}
