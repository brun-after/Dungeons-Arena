import { servoDaHorda } from '../entities/dados-invocacao';
// Ciclo de vida das invocações (§2.9). Marco 10A-3 (14/10/2026), D-054.
// - Rampa: a invocação causa mais dano com o tempo vivo e com os abates, até um teto.
// - Golpes do avatar: cada dano maior que zero consome um golpe; no zero, ele cai.
// - Isca explosiva: ao cair, fere os hostis (por `relacao()`) no raio do preset.
// - Dispensa: o dono derruba as próprias invocações (não as dominadas), sem XP para ninguém.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { msDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { causarDano } from './efeitos-fluxo';
import { noNivelDoNecromante } from './crescimento-necromante';
import { celulaOcupada, chebyshev } from './geometria';

/** Multiplicador de dano da rampa: `1 + min(máx, porMinuto × minutos + porAbate × abates)`. */
export function rampaDeInvocacao(e: Entidade, tick: number, ctx: ContextoSimulacao, magiaDaHorda = false): number {
  const inv = e.invocacao;
  if (!inv) return 1;
  const r = ctx.balance.invocacoes;
  // 01/11/2026: esperar fora de combate não fortalece mortos sem prazo.
  const minutos = inv.ataquesRestantes !== undefined ? 0 : Math.max(0, msDe(tick - inv.criadoTick)) / 60_000;
  const base = 1 + Math.min(r.rampaMaxPct, r.rampaPorMinutoPct * minutos + r.rampaPorAbatePct * inv.abates) / 100;
  if (!inv.necromancia) return base;
  // Marco 22 (D-090): quanto maior o exército, menos cada morto bate (`quantidade ^ -perdaPorQuantidade`).
  const n = ctx.balance.necromancia;
  // 25/12/2026 (D-247): o dano cresce com o nível do Necromante. O exército do necromante inimigo (sem reservas) fica no
  // valor de partida.
  const nivel = inv.ataquesRestantes === undefined ? n.crescimento.de : e.nivel;
  // A parcela do Caster já é a de uma horda cheia (`hordaCheia`). Só o excesso temporário sofre nova redução.
  if (magiaDaHorda) {
    return base * (noNivelDoNecromante(ctx.balance, n.caster.danoPct, nivel) / 100) * Math.pow(Math.max(1, (inv.exercito ?? 1) / n.hordaCheia), -n.perdaPorQuantidade);
  }
  // O golpe iniciado como Front mantém seu custo ofensivo mesmo trocando de função antes do impacto.
  // As magias de Caster (inclusive Toque funesto) saíram acima. Mortos de inimigos não usam reservas.
  const ataque = inv.ataquesRestantes !== undefined ? n.front.danoPct / 100 : 1;
  return base * ataque * (noNivelDoNecromante(ctx.balance, n.danoPct, nivel) / 100) * Math.pow(Math.max(1, inv.exercito ?? 1), -n.perdaPorQuantidade);
}

/** Chamado por todo dano maior que zero (participacao.ts): o avatar perde um golpe. */
export function contarGolpe(alvo: Entidade): void {
  const inv = alvo.invocacao;
  if (!inv?.avatar || inv.golpesRestantes <= 0) return;
  inv.golpesRestantes--;
  if (inv.golpesRestantes === 0) alvo.hp = 0;
}

/** Isca explosiva caindo: dano em área aos hostis, uma vez. */
export function explodirSeIsca(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  // Marco 40 (13/11/2026, D-161): a invocação marcada para explodir ao cair (o Exército em fúria) também explode.
  const marcada = e.invocacao ? e.efeitos.find((f) => f.tipo === 'explodir_ao_cair' && f.ateTick > estado.tick) : undefined;
  const explosao = e.invocacao ? (ctx.conteudo.presets.get(e.preset)?.invocacao?.explosao ?? (marcada && { raio: 1, dano: marcada.valor })) : undefined;
  if (!explosao) return;
  saida.push({ t: 'explodiu', tick: estado.tick, id: e.id, x: e.x, y: e.y, raio: explosao.raio });
  const centro = celulaOcupada(e);
  for (const alvo of estado.entidades) {
    if (alvo.id === e.id || !vivo(alvo) || chebyshev(centro, celulaOcupada(alvo)) > explosao.raio || !podeFerir(e, alvo, ctx.modo)) continue;
    causarDano(estado, ctx, alvo, explosao.dano, e.invocacao?.donoId ?? e.id, 'armadilha', saida, { deServoNecromante: servoDaHorda(e) });
  }
}

/** Comando `dispensar`: as invocações não dominadas do dono caem agora. */
export function dispensarInvocacoes(estado: EstadoJogo, dono: Entidade, saida: EventoSimulacao[], alvo?: string): void {
  if (alvo !== undefined && (dono.classeId ?? dono.bolsa?.classeId) !== 'necromante') return;
  let n = 0;
  for (const e of estado.entidades) {
    if (alvo !== undefined && (e.id !== alvo || e.invocacao?.comportamento === 'escoltado')) continue;
    // Marco 22: o falcão do Aventureiro não se dispensa (é a origem das habilidades dele).
    if (!vivo(e) || e.invocacao?.donoId !== dono.id || e.invocacao.dominado) continue;
    e.hp = 0;
    e.participacao = [];
    n++;
  }
  if (n > 0) saida.push({ t: 'dispensou', tick: estado.tick, id: dono.id, quantidade: n });
}
