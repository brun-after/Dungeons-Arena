// Vetores de direção do robô com estilo (23/12/2026, D-237). Puro.

import type { Comando, Dir8 } from '../../core/comandos';

export interface Rumo {
  dx: number;
  dy: number;
}

const OCTANTES: readonly Dir8[] = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE'];

export function unitario(r: Rumo): Rumo {
  const n = Math.hypot(r.dx, r.dy) || 1;
  return { dx: r.dx / n, dy: r.dy / n };
}

export const rumoAte = (de: { px: number; py: number }, para: { x: number; y: number }): Rumo => unitario({ dx: para.x - de.px, dy: para.y - de.py });

/** O vetor em inteiros de até 1000, como o direcional do jogador manda. */
export function emDirecao(r: Rumo): Rumo {
  const u = unitario(r);
  return { dx: Math.round(u.dx * 1000), dy: Math.round(u.dy * 1000) };
}

/** O comando de andar no rumo (parado com o vetor nulo). */
export function andar(r: Rumo): Comando {
  if (r.dx === 0 && r.dy === 0) return { t: 'mover', dir: 'parado' };
  const octante = (Math.round((Math.atan2(r.dy, r.dx) * 4) / Math.PI) + 8) % 8;
  return { t: 'mover', dir: OCTANTES[octante] ?? 'E', ...emDirecao(r) };
}

export const PARAR: Comando = { t: 'mover', dir: 'parado' };
