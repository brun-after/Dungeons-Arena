import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { msDe, ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { seloImpedePasso } from '../../mundo/selos';
import { emRefugio, podePisarNoRefugio } from '../../world/refugio';
import { anotarDeslocamento, movimentoBloqueado } from '../efeitos';
import { linhaAte, livreParaDeslocamento, reposicionar, terrenoParaDeslocamento } from '../efeitos-instantaneos';
import { celulaOcupada } from '../geometria';
import type { Habilidade } from '../habilidades';
import { tiroLivre } from '../linha-de-tiro';
import { sinalExtraordinario } from './extraordinarias';

export function abrirRetorno(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, h: Habilidade, origem: Celula, saida: EventoSimulacao[]): void {
  const janelaMs = ctx.balance.alquimia.extraordinarias.retorno.janelaMs;
  ator.retornoCelestial = { x: origem.x, y: origem.y, geracao: ator.geracao, habilidadeId: h.id, ateTick: st.tick + ticksDe(janelaMs) };
  sinalExtraordinario(saida, st.tick, ator, 'retorno', 'inicio', origem, ator, janelaMs);
}

export function retornoDisponivel(ator: Entidade, id: string, tick: number): number {
  const r = ator.retornoCelestial;
  return r && r.habilidadeId === id && r.geracao === ator.geracao && vivo(ator) ? Math.max(0, r.ateTick - tick) : 0;
}

export function expirarRetorno(ator: Entidade, tick: number, saida: EventoSimulacao[]): void {
  const r = ator.retornoCelestial;
  if (r && !retornoDisponivel(ator, r.habilidadeId, tick)) {
    delete ator.retornoCelestial;
    sinalExtraordinario(saida, tick, ator, 'retorno', 'fim', r, ator, 0);
  }
}

/** A origem é a registrada pela simulação no avanço. A mira nova nunca muda o destino.
 * Um bloqueio deixa a tentativa disponível até o fim da janela. */
export function voltarAoEco(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]): boolean {
  const r = ator.retornoCelestial;
  if (!r || !retornoDisponivel(ator, r.habilidadeId, st.tick) || movimentoBloqueado(ator, st.tick)) return false;
  const de = celulaOcupada(ator);
  if (de.x === r.x && de.y === r.y) return false;
  // A barreira do acampamento vem antes do terreno: bater nela conta como agressão (o terreno também a barra, D-234).
  if (ctx.modo.acampamento && linhaAte(de, r).some(c => seloImpedePasso(st, ator, c.x, c.y))) return false;
  if (!livreParaDeslocamento(st, ctx, ator, r.x, r.y) || !tiroLivre(st, ctx, de, r)) return false;
  if (st.entidades.some(e => e !== ator && vivo(e) && e.x === r.x && e.y === r.y)) return false;
  for (const { x, y } of linhaAte(de, r)) {
    if (!terrenoParaDeslocamento(st, ctx, ator, x, y) || emRefugio(ctx.fase, x, y)
      || !podePisarNoRefugio(st, ctx, ator, x, y)) return false;
  }
  delete ator.retornoCelestial;
  reposicionar(ator, r.x, r.y);
  anotarDeslocamento(saida, st.tick, ator, de.x, de.y, { id: ator.id, ...de, habilidadeId: r.habilidadeId }, 'avanco', ctx);
  sinalExtraordinario(saida, st.tick, ator, 'retorno', 'impacto', de, r, msDe(Math.max(1, (ator.deslize?.ateTick ?? st.tick) - st.tick)));
  return true;
}
