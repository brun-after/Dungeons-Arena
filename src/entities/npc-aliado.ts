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
import { vizinhosDe } from './vizinhanca';
import { vivo, type Entidade } from './entidade';

/**
 * As equipes com personagem (o lado dos jogadores), uma vez por tique: o teste roda a cada golpe e a cada alvo que a
 * IA considera, e varrer as centenas de entidades do Mundo contínuo a cada vez pesaria.
 */
const equipesPorEstado = new WeakMap<EstadoJogo, { tick: number; n: number; equipes: Set<string> }>();
function ladoDoJogadorRapido(estado: EstadoJogo, e: Entidade): boolean {
  let c = equipesPorEstado.get(estado);
  if (c?.tick !== estado.tick || c.n !== estado.entidades.length) {
    c = { tick: estado.tick, n: estado.entidades.length, equipes: new Set(estado.entidades.filter((x) => x.bolsa !== null).map((x) => x.equipe)) };
    equipesPorEstado.set(estado, c);
  }
  return c.equipes.has(e.equipe);
}

/** O NPC aliado: a IA no lado dos jogadores, sem dono (não é invocação, criatura domada nem personagem). */
export function ehNpcAliado(estado: EstadoJogo, e: Entidade): boolean {
  return e.controlador === 'ia' && !e.bolsa && !e.invocacao && !e.criatura?.donoId && ladoDoJogadorRapido(estado, e);
}

export function npcDaReputacao(estado: EstadoJogo, e: Entidade): boolean {
  return !e.arvore && (ehNpcAliado(estado, e) || (e.invocacao?.comportamento === 'escoltado' && !e.invocacao.cargueiro));
}

export function autorDaAjuda(estado: EstadoJogo, id: string): Entidade | undefined {
  const e = buscarEntidade(estado, id);
  const dono = e?.invocacao?.donoId ?? e?.criatura?.donoId;
  const autor = dono ? buscarEntidade(estado, dono) : e;
  return autor?.bolsa ? autor : undefined;
}

/** Antes de apagar perseguições, identifica o NPC ameaçado e quem de fato feriu o inimigo. */
export function ajudaNoAbate(estado: EstadoJogo, ctx: ContextoSimulacao, inimigo: Entidade) {
  if (inimigo.arvore || inimigo.abatidoPorSelo || inimigo.criatura?.donoId) return;
  const desde = estado.tick - ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  const golpes = inimigo.participacao.filter(p => p.tick >= desde);
  const raio = ctx.balance.ia.perseguicaoMaxCelulas;
  const npc = vizinhosDe(estado, inimigo.x, inimigo.y, raio).find(e =>
    vivo(e) && Math.max(Math.abs(inimigo.x - e.x), Math.abs(inimigo.y - e.y)) <= raio &&
    npcDaReputacao(estado, e) && (inimigo.ia?.alvoId === e.id || e.ia?.alvoId === inimigo.id ||
      golpes.some(p => p.id === e.id) || e.participacao.some(p => p.id === inimigo.id && p.tick >= desde)));
  if (!npc) return;
  const autores = new Set<string>();
  for (const p of golpes) {
    const autor = autorDaAjuda(estado, p.id);
    if (autor) autores.add(autor.id);
  }
  return { npcId: npc.id, autores: [...autores] };
}

/** O fator do NPC aliado no golpe entre ele e um inimigo (1 nos outros casos). */
export function fatorDoNpcAliado(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'balance'>, fonte: Entidade | undefined, alvo: Entidade): number {
  if (!fonte) return 1;
  const r = ctx.balance.npcAliado;
  if (ehNpcAliado(estado, alvo) && !ladoDoJogadorRapido(estado, fonte)) return r.danoRecebidoPct / 100;
  if (ehNpcAliado(estado, fonte) && !ladoDoJogadorRapido(estado, alvo)) return r.danoCausadoPct / 100;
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
