// A transformação elemental do Mago na tela (marco 62, 13/12/2026, D-225). Lê a encarnação e o estágio da sobrecarga
// (combat/sobrecarga.ts) e diz o que desenhar: o elemento principal, o segundo (na dupla, o corpo se divide entre os
// dois), a força (cresce com o estágio) e se está cheia (pulsa). O shader 3D (cena3d/transformacao3d.ts) e as
// partículas (efeitos-classe.ts) leem daqui. Só apresentação.

import { ELEMENTOS_ENCARNAVEIS, type ElementoEncarnado } from '../combat/encarnacao';
import { elementosDaTransformacao, estagioDaSobrecarga, sobrecargaDe } from '../combat/sobrecarga';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';

/** O padrão de cada elemento no shader (a ordem é a do `if` em cena3d/transformacao3d.ts). */
export const PADRAO_DO_ELEMENTO: Readonly<Record<ElementoEncarnado, number>> = { fogo: 0, gelo: 1, raio: 2, terra: 3, veneno: 4, trevas: 5, sagrado: 6 };

const encarnavel = (el: string): el is ElementoEncarnado => (ELEMENTOS_ENCARNAVEIS as readonly string[]).includes(el);

/** A força do desenho por estágio (0: recém-encarnado; 3: cheia). */
const FORCA_POR_ESTAGIO = [0.3, 0.55, 0.8, 1] as const;

export interface TransformacaoVisual {
  /** O elemento principal e o segundo (null fora da dupla). */
  a: ElementoEncarnado;
  b: ElementoEncarnado | null;
  /** 0 a 1. */
  forca: number;
  cheia: boolean;
  estagio: number;
  /** D-225: os limites dos estágios (o anel do chão marca cada um). */
  estagiosPct: readonly number[];
}

/** A transformação de `e` agora, ou null (não é Mago encarnado). */
export function transformacaoDe(ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>, e: Entidade, tick: number): TransformacaoVisual | null {
  // A encarnação ainda concede seus bônus depois da descarga, mas não veste o corpo a 0%.
  if (e.morto || sobrecargaDe(e) <= 0) return null;
  const els = elementosDaTransformacao(ctx, e, tick).filter(encarnavel);
  const a = els[0];
  if (!a) return null;
  const estagio = Math.max(0, estagioDaSobrecarga(ctx, e));
  return { a, b: els[1] ?? null, forca: FORCA_POR_ESTAGIO[Math.min(3, estagio)] ?? 1, cheia: sobrecargaDe(e) >= 100, estagio, estagiosPct: ctx.balance.ajustesClasses.mago.encarnacao.sobrecarga.estagiosPct };
}

/** O desenho para o shader 3D (os padrões por número; -1 sem segundo elemento), ou null. */
export function desenhoDaTransformacao(ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>, e: Entidade, tick: number): { a: number; b: number; forca: number; cheia: boolean } | null {
  const t = transformacaoDe(ctx, e, tick);
  if (!t) return null;
  return { a: PADRAO_DO_ELEMENTO[t.a], b: t.b ? PADRAO_DO_ELEMENTO[t.b] : -1, forca: t.forca, cheia: t.cheia };
}
