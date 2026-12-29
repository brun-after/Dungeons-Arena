// Marco 50 (21/11/2026, D-196): a compreensão de uma skill, o uso que ela pede antes de entrar numa fórmula. Cada
// lançamento que acerta um inimigo (marco 53, D-203: de qualquer nível; antes, até 10 abaixo) soma 2% numa skill
// comum e 1% numa fusão (cerca de 50 e 100 acertos). Só o primeiro alvo de cada golpe conta, e só a skill conhecida
// que pode entrar numa fórmula. Em ticks de combate, sem relógio de parede.

import type { Habilidade } from '../combat/habilidades';
import { ehFusao } from '../combat/fusao/receita';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { fundivel } from './alquimia';
import { marcoDaFusao } from './profissoes';

/** O acerto em inimigo ensina a skill de dano; o primeiro alvo de cada golpe conta. */
export function compreender(ctx: ContextoSimulacao, atacante: Entidade | undefined, alvo: Entidade, hab: Habilidade, indice: number): void {
  if (!atacante || indice !== 0 || atacante === alvo) return;
  // Marco 53 (22/11/2026, D-203): qualquer inimigo conta, de qualquer nível (antes, só até 10 níveis abaixo).
  if (!podeFerir(atacante, alvo, ctx.modo)) return;
  somarCompreensao(ctx, atacante, hab);
}

/**
 * Marco 58 (29/11/2026, D-212): a skill que não causa dano direto (cura, escudo, postura, recuo, campo, muro,
 * armadilha, invocação, grito) nunca passava pelo acerto e não enchia a compreensão. Agora cada lançamento dela conta
 * (a recarga já limita quantos por minuto); a de alvo hostil (maldição, marca) conta quando o efeito pega no inimigo.
 */
export function compreenderPorUso(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): void {
  if (hab.formulaDano !== null || hab.politicaAlvo === 'hostil') return;
  somarCompreensao(ctx, ator, hab);
}

function somarCompreensao(ctx: ContextoSimulacao, atacante: Entidade, hab: Habilidade): void {
  const bolsa = atacante.bolsa;
  if (!bolsa || bolsa.feridas?.[hab.id]) return;
  const r = ctx.balance.alquimia.compreensao;
  const atual = bolsa.compreensao?.[hab.id] ?? 0;
  if (atual >= 100 || !bolsa.conhecidas.some((c) => c.id === hab.id) || !fundivel(ctx, hab.id)) return;
  (bolsa.compreensao ??= {})[hab.id] = Math.min(100, atual + (ehFusao(hab.id) ? r.fusaoPct : r.comumPct));
  if (bolsa.compreensao[hab.id] === 100) marcoDaFusao(bolsa, hab.id, 'dominio');
}

/** A essência da família acelera a compreensão (uma vez por skill): devolve o novo valor, ou null quando não serve. */
export function acelerarCompreensao(ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade, id: string): number | null {
  const bolsa = e.bolsa;
  if (!bolsa || bolsa.feridas?.[id] || !bolsa.conhecidas.some((c) => c.id === id) || bolsa.compreensaoAcelerada?.includes(id)) return null;
  const atual = bolsa.compreensao?.[id] ?? 0;
  if (atual >= 100) return null;
  const novo = Math.min(100, atual + ctx.balance.alquimia.compreensao.essenciaPct);
  (bolsa.compreensao ??= {})[id] = novo;
  if (novo === 100) marcoDaFusao(bolsa, id, 'dominio');
  (bolsa.compreensaoAcelerada ??= []).push(id);
  return novo;
}
