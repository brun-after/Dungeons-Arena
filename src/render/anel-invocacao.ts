// 01/11/2026: mortos com reservas mostram o menor saldo; outras invocações mantêm o prazo.

import type { Graphics } from 'pixi.js';
import type { DadosInvocacao, Entidade } from '../entities/entidade';
import type { EstadoJogo } from '../core/estado';
import { misturarCor } from './decoracao';

export const COR_ANEL_NECROMANTE = 0x8e44ad;
/** Prazo acima disto é "permanente" (o servo expira em Number.MAX_SAFE_INTEGER). */
const PERMANENTE_TICKS = 1_000_000_000;

export interface AnelDaInvocacao {
  /** Fração do círculo que ainda resta (1 = inteiro). */
  fracao: number;
  cor: number;
  alpha: number;
}

export function anelDeVida(e: Entidade, estado: EstadoJogo): AnelDaInvocacao | null {
  const inv = e.invocacao;
  if (!inv) return null;
  const dono = inv.necromancia ? undefined : estado.entidades.find(outro => outro.id === inv.donoId);
  const necromante = inv.necromancia || (dono?.bolsa?.classeId ?? dono?.classeId) === 'necromante';
  if (!necromante && !inv.pergaminho) return null;
  const vida = Math.max(0, Math.min(1, e.hp / Math.max(1, e.hpMax)));
  if (necromante) {
    const anel = anelDaInvocacao(inv, estado.tick);
    return { ...anel, fracao: Math.min(vida, anel.fracao) };
  }
  return { fracao: vida, cor: inv.dominado ? 0x8e44ad : 0x1abc9c, alpha: 0.9 };
}

export function anelDaInvocacao(inv: Pick<DadosInvocacao, 'criadoTick' | 'expiraTick' | 'ataquesRestantes' | 'ataquesTotal' | 'resistenciaRestante' | 'resistenciaTotal'>, tick: number): AnelDaInvocacao {
  const total = inv.expiraTick - inv.criadoTick;
  const reserva = inv.ataquesTotal && inv.resistenciaTotal ? Math.min((inv.ataquesRestantes ?? 0) / inv.ataquesTotal, (inv.resistenciaRestante ?? 0) / inv.resistenciaTotal) : undefined;
  if (reserva === undefined && (inv.expiraTick >= PERMANENTE_TICKS || total <= 0)) return { fracao: 1, cor: COR_ANEL_NECROMANTE, alpha: 0.95 };
  const fracao = Math.max(0, Math.min(1, reserva ?? ((inv.expiraTick - tick) / total)));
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
