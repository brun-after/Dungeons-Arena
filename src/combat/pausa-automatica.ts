import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { dentroDoAcampamento } from '../mundo/selos';

function responsavel(estado: EstadoJogo, e: Entidade): Entidade {
  const id = e.invocacao?.donoId ?? e.criatura?.donoId;
  return (id && buscarEntidade(estado, id)) || e;
}

/** Só o viajante guarda o prazo. Até um servo erguido depois da chegada segue o mesmo relógio. */
export function ocultoNaSaida(estado: EstadoJogo, e: Entidade): boolean {
  return (responsavel(estado, e).saidaDungeonAteTick ?? 0) > estado.tick;
}

/** Pausa a iniciativa sem mudar o botão do jogador. A comitiva respeita também a posição do dono. */
export function ataqueAutomaticoPausado(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade,
  dono = e.invocacao ? buscarEntidade(estado, e.invocacao.donoId) : undefined): boolean {
  if (((dono ?? e).saidaDungeonAteTick ?? 0) > estado.tick) return true;
  return !!ctx.modo.acampamento && (dentroDoAcampamento(estado, e) || (!!dono && dentroDoAcampamento(estado, dono)));
}

/** Assumir o combate encerra a proteção da comitiva inteira, inclusive ao controlar um morto. */
export function encerrarProtecaoDaSaida(estado: EstadoJogo, ator: Entidade): void {
  const dono = responsavel(estado, ator);
  if (dono.saidaDungeonAteTick !== undefined) delete dono.saidaDungeonAteTick;
}
