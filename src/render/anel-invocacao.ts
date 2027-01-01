// O anel da horda mostra só a vida. Ataques, reservas e prazo permanecem no painel L.

import { GraphicsPath, type Graphics } from 'pixi.js';
import type { Entidade } from '../entities/entidade';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { usaVazio } from './skin-vazio';
import { misturarCor } from './decoracao';

export const COR_ANEL_NECROMANTE = 0x8e44ad;
export interface AnelDaInvocacao {
  /** Fração do círculo que ainda resta (1 = inteiro). */
  fracao: number;
  cor: number;
  alpha: number;
  corrente?: true;
}

export function anelDeVida(e: Entidade, estado: EstadoJogo): AnelDaInvocacao | null {
  const inv = e.invocacao;
  if (!inv) return null;
  const dono = buscarEntidade(estado, inv.donoId);
  const necromante = inv.necromancia || (dono?.bolsa?.classeId ?? dono?.classeId) === 'necromante';
  if (!necromante && !inv.pergaminho) return null;
  const vida = Math.max(0, Math.min(1, e.hp / Math.max(1, e.hpMax)));
  if (!necromante) return { fracao: vida, cor: inv.dominado ? 0x8e44ad : 0x1abc9c, alpha: 0.9 };
  const anel = anelDaInvocacao(vida);
  if (dono && usaVazio(dono.bolsa?.classeId ?? dono.classeId ?? '', dono.aparencia?.skin)) anel.corrente = true;
  return anel;
}

function anelDaInvocacao(fracao: number): AnelDaInvocacao {
  // No último terço, de roxo a branco e de 0,95 a 0,25 de opacidade.
  const fim = fracao < 1 / 3 ? 1 - fracao * 3 : 0;
  return { fracao, cor: misturarCor(COR_ANEL_NECROMANTE, 0xffffff, fim), alpha: 0.95 - 0.7 * fim };
}

/** Elos de frente ligados por elos vistos de perfil. O último encolhe com o
 * arco de HP, inclusive quando resta menos vida do que um elo inteiro. */
export function correnteDeVida(g: Graphics, r: number, k: number, anel: AnelDaInvocacao): void {
  const { fracao, cor, alpha } = anel;
  if (fracao <= 0) return;
  const n = Math.max(8, Math.round(r * (1+k) * Math.PI / 11));
  const passo = 2*Math.PI/n;
  const fim = fracao*n;
  const prata = misturarCor(cor, 0xefe6ff, .52);
  // Agrupa os traços por material, inclusive na horda com muitas invocações.
  for (const perfil of [false, true]) {
    if (perfil && fim <= .59) break;
    const elos = new GraphicsPath();
    for (let i=0; i<fim; i++) {
      const de = i + (perfil ? .59 : 0);
      if (de >= fim) break;
      const ate = Math.min(i+(perfil ? 1.17 : .76), fracao === 1 ? n+1 : fim);
      const x = r*Math.sin(de*passo), y = -r*k*Math.cos(de*passo);
      const dx = r*Math.sin(ate*passo)-x, dy = -r*k*Math.cos(ate*passo)-y;
      const d = Math.hypot(dx,dy);
      elos.moveTo(x,y);
      if (perfil || d < 2) {
        elos.lineTo(x+dx,y+dy);
        continue;
      }
      // A espessura perpendicular à tangente mantém os elos laterais abertos.
      const h = Math.min(.39, 2.45/d);
      const u = -dy*h, v = dx*h;
      elos.bezierCurveTo(x+u,y+v,x+dx+u,y+dy+v,x+dx,y+dy)
        .bezierCurveTo(x+dx-u,y+dy-v,x-u,y-v,x,y).closePath();
    }
    g.path(elos).stroke({ color:0x10091e, width:perfil ? 2.9 : 2.7, alpha, cap:'round' })
      .path(elos).stroke({ color:perfil ? prata : cor, width:perfil ? 1.55 : 1.42, alpha, cap:'round' });
  }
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
