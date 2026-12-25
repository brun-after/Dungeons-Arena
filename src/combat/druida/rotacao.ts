// 25/12/2026 (D-247): a rotação das formas do Druida. Quem veste as duas quimeras da dupla (A com B, depois B com A) sem
// voltar a humano fecha a rotação: até voltar, anda e bate mais rápido e o golpe dele pega mais gente em volta
// (druida/respingo.ts). O estado é a lista das quimeras vestidas desde a última forma humana; ela é sempre trocada por
// inteiro (nunca mudada no lugar) e zera com null. Números em balance.ajustesClasses.aventureiro.druida.rotacao. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';

/** Quantas quimeras diferentes fecham a rotação (a dupla da barra dá duas: uma em cada ordem). */
const QUIMERAS_DA_ROTACAO = 2;

/** Chamado a cada troca de forma. */
export function anotarQuimera(e: Entidade): void {
  if (!e.formaCorpo) {
    if (e.quimerasSeguidas) e.quimerasSeguidas = null;
    return;
  }
  if (!e.formaDoador) return;
  const quimera = `${e.formaCorpo}+${e.formaDoador}`;
  const seguidas = e.quimerasSeguidas ?? [];
  if (!seguidas.includes(quimera)) e.quimerasSeguidas = [...seguidas, quimera];
}

export const rotacaoCheia = (e: Entidade): boolean => !!e.formaCorpo && (e.quimerasSeguidas?.length ?? 0) >= QUIMERAS_DA_ROTACAO;

const bonus = (ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade) => (rotacaoCheia(e) ? ctx.balance.ajustesClasses.aventureiro.druida.rotacao : null);

/** O multiplicador do passo. */
export const passoDaRotacao = (ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade): number => 1 + (bonus(ctx, e)?.velocidadePct ?? 0) / 100;

/** O multiplicador do ritmo do básico (na Forma Primordial vale o dela). */
export const ritmoDaRotacao = (ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade, tick: number): number =>
  (e.giganteAteTick ?? 0) > tick ? 1 : 1 + (bonus(ctx, e)?.ataquePct ?? 0) / 100;

/** Quanto o respingo do básico ganha, em pontos de % do golpe. */
export const areaDaRotacao = (ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade): number => bonus(ctx, e)?.areaPct ?? 0;
