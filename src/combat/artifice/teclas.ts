// Marco 63 (23/12/2026, D-239): onde a tecnomagia entra no motor das ações: o que a tecla faz (o ciclo do construto ou o
// golpe da máquina) e o que acontece quando a habilidade sai (a peça que desmonta, a máquina que se monta, o que os
// golpes fazem a mais). acao.ts chama só estas funções. Puro.

import type { Celula, EntidadeId } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import { ehBasico } from '../basico';
import { agendarFase } from '../fases';
import type { Habilidade } from '../habilidades';
import { aoDesmontar, usarConstruto } from './construtos';
import { ehGolpeTecno, pecaDaSkill } from './estado';
import { aoLancarTecnomagia, golpeDaTecnomagia, trocaPelaZona } from './golpes';
import { golpeDaTecla, montarMaquina } from './maquina';
import { apoiarComOBasico } from './tick';

export interface TeclaDaTecnomagia {
  id: string;
  alvo: EntidadeId | Celula | undefined;
  /** O desmonte alcança a peça onde ela estiver. */
  desmonte: boolean;
}

/** O que a tecla vira para quem tem tecnomagia: resolvida aqui (sim ou não), outra habilidade, ou nada (null). */
export function teclaDaTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string, alvo: EntidadeId | Celula | undefined, saida: EventoSimulacao[], recarga: (id: string) => number): TeclaDaTecnomagia | boolean | null {
  const recusar = (motivo: 'recarga' | 'ocupado'): false => {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: ator.id, habilidadeId: id, motivo });
    return false;
  };
  const m = ator.tecno?.maquina;
  const golpe = m && golpeDaTecla(ctx, ator, id);
  if (m && golpe) return m.prontos[golpe.indice] > estado.tick ? recusar('recarga') : { id: golpe.golpe, alvo, desmonte: false };
  if (!pecaDaSkill(ctx, id)) return null;
  if (ator.acao && !ehBasico(ator, ator.acao.habilidadeId)) return recusar('ocupado');
  const r = usarConstruto(estado, ctx, ator, id, alvo, saida, recarga(id));
  return typeof r === 'boolean' ? r : { id, alvo: r, desmonte: true };
}

/** O golpe que bate dentro da zona aberta, no lugar do pedido. */
export function golpeNaZona(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): { hab: Habilidade; mira: Celula } | null {
  const troca = ator.tecno && ehGolpeTecno(ctx, hab.id) ? trocaPelaZona(estado, ctx, ator, hab) : null;
  for (const [i, c] of (troca?.pontos ?? []).entries()) agendarFase(estado, ator, hab.chave, c, 110 * (i + 1));
  return troca;
}

/** A habilidade saiu. Devolve true quando ela já se resolveu aqui (a ultimate que monta a máquina). */
export function lancarTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, mira: Celula, alvo: Entidade | null, saida: EventoSimulacao[], daFase: boolean): boolean {
  if (!daFase && montarMaquina(estado, ctx, ator, hab, saida)) return true;
  const peca = daFase ? undefined : pecaDaSkill(ctx, hab.id);
  if (peca && !aoDesmontar(estado, ctx, ator, peca, mira, saida)) return true;
  aoLancarTecnomagia(estado, ctx, ator, hab, mira, alvo, saida, daFase);
  if (!daFase && ator.tecno?.pecas && ehBasico(ator, hab.id)) apoiarComOBasico(estado, ctx, ator);
  return false;
}

/** O id do básico que sairia agora (a peça vestida e a máquina trocam o da arma). */
export const basicoDeAgora = (ctx: ContextoSimulacao, e: Entidade): string => golpeDaTecnomagia(ctx, e, e.armas?.golpes ?? 0) ?? e.ataqueBasico;

