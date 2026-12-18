import { pontosDeOrigem } from '../../../combat/entrega/projetil';
import { areaVoa } from '../../../combat/entrega/tipos';
import type { Habilidade } from '../../../combat/habilidades';
import { BALANCE_PADRAO } from '../../../core/contexto';
import type { CenaVfx, P } from '../cena';
import type { Forma } from './formas';

export function numeroDePortais(f: Forma): number {
  if (f.origem === 'circulos_atras') return f.circulos || 3;
  if (f.origem === 'circulos_frente') return f.circulos || 2;
  return 0;
}

/** Em pixels projetados. A mesma boca no último quadro do preparo e na saída
 * do golpe. Perto do alvo, a fileira da frente não pode ultrapassá-lo. */
export function portal(f: Forma, de: P, em: P, i: number): P {
  const n = numeroDePortais(f);
  if (!n) return de;
  const dx = em.x - de.x, dy = em.y - de.y;
  const d = Math.hypot(dx, dy);
  const ux = d ? dx / d : 1, uy = d ? dy / d : 0;
  const avanco = f.origem === 'circulos_atras' ? -47 : d ? Math.min(47, d * 0.56) : 47;
  const lateral = (i - (n - 1) / 2) * Math.min(39, 115 / Math.max(1, n - 1));
  return { x: de.x + ux * avanco - uy * lateral, y: de.y + uy * avanco + ux * lateral - 15 };
}

/** Os círculos com trajetória física já têm origens no mapa. Projetá-las
 * evita trocar de sistema de coordenadas na passagem do preparo para o voo. */
export function portaisDaRota(c: CenaVfx, h: Habilidade, de: P, em: P): P[] | undefined {
  const e = h.entrega;
  if (!e || (e.origem !== 'circulos_atras' && e.origem !== 'circulos_frente')) return;
  if (e.cadencia === 'feixe' || e.cadencia === 'rajada' || !(h.politicaImpacto === 'projetil' || (h.politicaImpacto === 'area' && areaVoa(e)))) return;
  return pontosDeOrigem(e, BALANCE_PADRAO.entrega, de, em).map(no => c.tela(no));
}
