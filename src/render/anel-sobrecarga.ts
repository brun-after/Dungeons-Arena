// O anel da sobrecarga do Mago no chão (marco 62, 13/12/2026, D-225): o jeito de acompanhar a carga sem olhar o HUD.
// Um trilho escuro em volta dos pés, o arco que enche na cor do elemento (na dupla, metade de cada cor), as marcas dos
// estágios e, cheia, o anel inteiro pulsando grosso com um halo: o próximo básico solta a Descarga. Lê só
// `encarnacao` e `sobrecarga` da entidade. Só apresentação.

import type { Graphics } from 'pixi.js';
import type { Elemento } from '../combat/elementos';
import type { Entidade } from '../entities/entidade';
import { arcoNaElipse } from './anel-invocacao';

export interface OpcoesDoAnel {
  /** Os limites dos estágios (balance.ajustesClasses.mago.encarnacao.sobrecarga.estagiosPct). */
  estagiosPct: readonly number[];
  cor: (el: Elemento) => number;
  /** O segundo elemento da dupla (null fora dela). */
  segundo: Elemento | null;
  agoraMs: number;
  reduzido: boolean;
}

/** Desenha o anel em `g` (já posicionado nos pés), com raio `r` e achatamento `k` da vista. */
export function desenharAnelDaSobrecarga(g: Graphics, e: Pick<Entidade, 'encarnacao' | 'sobrecarga' | 'morto'>, r: number, k: number, o: OpcoesDoAnel): void {
  const el = e.encarnacao;
  if (!el || e.morto || !e.sobrecarga) return;
  const pct = Math.max(0, Math.min(100, e.sobrecarga ?? 0));
  const cor = o.cor(el);
  const cor2 = o.segundo ? o.cor(o.segundo) : cor;
  // O trilho: onde a carga ainda vai chegar.
  g.ellipse(0, 0, r, r * k).stroke({ width: 5, color: 0x0b0b10, alpha: 0.55 });
  if (pct >= 100) {
    const pulso = o.reduzido ? 1 : 0.5 + 0.5 * Math.sin(o.agoraMs / 110);
    g.ellipse(0, 0, r + 4 + pulso * 3, (r + 4 + pulso * 3) * k).stroke({ width: 8, color: cor, alpha: 0.18 + 0.2 * pulso });
    g.ellipse(0, 0, r, r * k).stroke({ width: 4, color: cor, alpha: 0.95 });
    if (o.segundo) arcoNaElipse(g, r, k, 0.5).stroke({ width: 4, color: cor2, alpha: 0.95 });
    g.ellipse(0, 0, r - 4, (r - 4) * k).stroke({ width: 1.5, color: 0xffffff, alpha: 0.35 + 0.4 * pulso });
  } else if (pct > 0) {
    const f = pct / 100;
    arcoNaElipse(g, r, k, f).stroke({ width: 4, color: cor, alpha: 0.9 });
    // Na dupla, o segundo elemento corre por dentro, junto.
    if (o.segundo) arcoNaElipse(g, r - 4, k, f).stroke({ width: 2, color: cor2, alpha: 0.9 });
  }
  // As marcas dos estágios: acesas as que a carga já passou.
  for (const limite of o.estagiosPct) {
    if (limite >= 100) continue;
    const ang = -Math.PI / 2 + Math.PI * 2 * (limite / 100);
    const x = Math.cos(ang), y = Math.sin(ang) * k;
    const acesa = pct >= limite;
    g.moveTo(x * (r - 5), y * (r - 5)).lineTo(x * (r + 5), y * (r + 5)).stroke({ width: 2, color: acesa ? 0xffffff : cor, alpha: acesa ? 0.95 : 0.45 });
  }
}
