// O NPC que luta do lado dos jogadores (06/12/2026, D-218): o viajante dos encontros de missão do Mundo e quem mais a
// IA controlar no time de um personagem sem ser invocação de ninguém. Seguir um deles e pegar o loot dos abates dele
// virou estratégia; agora:
// - ele recebe e causa só `danoRecebidoPct` e `danoCausadoPct` do dano contra os inimigos (luta pouco, cai pouco);
// - no máximo `perseguidoresMax` inimigos o perseguem ao mesmo tempo (os outros procuram outro alvo);
// - o abate em que nenhum jogador lutou é "de NPC": solta loot com `lootChancePct` da chance e o drop fica só
//   `economia.prazoNoChao.abateNpcMs` no chão (progression/morte.ts).
// Os números em `balance.npcAliado`. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { ladoDoJogador } from '../modos/dificuldade';
import { vizinhosDe } from './vizinhanca';
import { vivo, type Entidade } from './entidade';

/** O NPC aliado: a IA no lado dos jogadores, sem dono (não é invocação, criatura domada nem personagem). */
export function ehNpcAliado(estado: EstadoJogo, e: Entidade): boolean {
  return e.controlador === 'ia' && !e.bolsa && !e.invocacao && !e.criatura?.donoId && ladoDoJogador(estado, e);
}

/** O fator do NPC aliado no golpe entre ele e um inimigo (1 nos outros casos). */
export function fatorDoNpcAliado(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'balance'>, fonte: Entidade | undefined, alvo: Entidade): number {
  if (!fonte || ladoDoJogador(estado, fonte) === ladoDoJogador(estado, alvo)) return 1;
  const r = ctx.balance.npcAliado;
  if (ehNpcAliado(estado, alvo)) return r.danoRecebidoPct / 100;
  if (ehNpcAliado(estado, fonte)) return r.danoCausadoPct / 100;
  return 1;
}

/** O NPC aliado já tem os perseguidores que pode ter (quem ainda não o persegue procura outro alvo). */
export function npcCercado(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'balance'>, quem: Entidade, alvo: Entidade): boolean {
  if (!ehNpcAliado(estado, alvo)) return false;
  let n = 0;
  for (const outro of vizinhosDe(estado, alvo.x, alvo.y, 24)) {
    if (outro !== quem && outro.ia?.alvoId === alvo.id && vivo(outro)) n++;
  }
  return n >= ctx.balance.npcAliado.perseguidoresMax;
}

/**
 * O abate foi de NPC: quem deu o último golpe (ou o dono dele) não é personagem e nenhum personagem feriu o morto na
 * janela de participação do loot.
 */
export function abateDeNpc(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'modo'>, morto: Entidade, quem: Entidade | undefined): boolean {
  if (!quem || morto.abatidoPorSelo) return false;
  const donoId = quem.invocacao?.donoId ?? quem.criatura?.donoId;
  const creditado = donoId ? buscarEntidade(estado, donoId) : quem;
  if (!creditado || creditado.bolsa || creditado.controlador !== 'ia') return false;
  const janela = ticksDe(ctx.modo.loot.janelaParticipacaoS * 1000);
  return !morto.participacao.some((p) => {
    if (estado.tick - p.tick > janela) return false;
    const autor = buscarEntidade(estado, p.id);
    const dono = autor?.invocacao?.donoId ?? autor?.criatura?.donoId;
    return !!(autor?.bolsa ?? (dono && buscarEntidade(estado, dono)?.bolsa));
  });
}
