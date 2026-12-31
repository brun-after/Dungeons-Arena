// O anel da horda mostra só a vida. Ataques, reservas e prazo permanecem no painel L.

import type { Graphics } from 'pixi.js';
import type { Entidade } from '../entities/entidade';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { misturarCor } from './decoracao';

export const COR_ANEL_NECROMANTE = 0x8e44ad;
export interface AnelDaInvocacao {
  /** Fração do círculo que ainda resta (1 = inteiro). */
  fracao: number;
  cor: number;
  alpha: number;
}

export function anelDeVida(e: Entidade, estado: EstadoJogo): AnelDaInvocacao | null {
  const inv = e.invocacao;
  if (!inv) return null;
  const dono = inv.necromancia ? undefined : buscarEntidade(estado, inv.donoId);
  const necromante = inv.necromancia || (dono?.bolsa?.classeId ?? dono?.classeId) === 'necromante';
  if (!necromante && !inv.pergaminho) return null;
  const vida = Math.max(0, Math.min(1, e.hp / Math.max(1, e.hpMax)));
  if (!necromante) return { fracao: vida, cor: inv.dominado ? 0x8e44ad : 0x1abc9c, alpha: 0.9 };
  return anelDaInvocacao(vida);
}

function anelDaInvocacao(fracao: number): AnelDaInvocacao {
  // No último terço, de roxo a branco e de 0,95 a 0,25 de opacidade.
  const fim = fracao < 1 / 3 ? 1 - fracao * 3 : 0;
  return { fracao, cor: misturarCor(COR_ANEL_NECROMANTE, 0xffffff, fim), alpha: 0.95 - 0.7 * fim };
}

/** O arco na elipse do chão (achatada por `k` no isométrico), do topo, ponto a ponto; quem chama dá o traço. */
export function arcoNaElipse(g: Graphics, r: number, k: number, fracao: number): Graphics {
  const passos = Math.max(2, Math.ceil(48 * fracao));
  for (let i = 0; i <= passos; i++) {
    const ang = -Math.PI / 2 + Math.PI * 2 * fracao * (i / passos);
    if (i === 0) g.moveTo(Math.cos(ang) * r, Math.sin(ang) * r * k);
    else g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r * k);
  }
  return g;
}
