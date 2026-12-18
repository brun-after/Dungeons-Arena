// A mesma figura serve ao impacto, ao aviso no chão e à animação (02/12/2026).
import type { Celula } from '../../core/comandos';
import { bresenham, celulasDoQuadrado } from '../formas';
import type { Habilidade } from '../habilidades';
import type { Figura } from './fenomenos';

export function celulasDoFenomeno(h: Habilidade, figura: Figura, de: Celula, em: Celula): Celula[] {
  const raio = h.raioArea;
  const ux = Math.sign(em.x - de.x);
  const uy = Math.sign(em.y - de.y) || (ux === 0 ? -1 : 0);
  const pontos = celulasDoQuadrado(em, raio).filter(p => {
    const x = p.x - em.x, y = p.y - em.y;
    switch (figura) {
      case 'aro': return Math.max(Math.abs(x), Math.abs(y)) === raio;
      case 'cruz': return x === 0 || y === 0;
      case 'diagonais': return Math.abs(x) === Math.abs(y);
      case 'miolo': case 'trilho': return !x && !y;
      case 'barra': return x * ux + y * uy === 0;
      case 'asas': return Math.abs(x * uy - y * ux) === -(x * ux + y * uy);
      case 'disco': return true;
    }
  });
  if (figura === 'trilho' || h.fenomeno?.eco === 'fio' || h.fenomeno?.traco === 'filamento' || h.fenomeno?.dom === 'linha') pontos.push(...bresenham(de, em));
  if (figura === 'trilho' && h.fenomeno?.eco === 'fio') {
    for (const lado of [-1, 1]) pontos.push(...bresenham({ x: de.x + lado * uy, y: de.y - lado * ux }, { x: em.x + lado * uy, y: em.y - lado * ux }));
  }
  if (h.fenomeno?.eco === 'dardo' || h.perfura || h.fenomeno?.traco === 'ponta') {
    for (let i = 1; i <= raio + 1 + (h.fenomeno?.eco === 'dardo' && (h.perfura || h.fenomeno.traco === 'ponta') ? 1 : 0); i++) pontos.push({ x: em.x + i * ux, y: em.y + i * uy });
  }
  if (h.fenomeno?.traco === 'lascas') {
    for (const x of [-raio - 1, raio + 1]) for (const y of [-raio - 1, raio + 1]) pontos.push({ x: em.x + x, y: em.y + y });
  }
  return [...new Map(pontos.map(p => [`${p.x},${p.y}`, p])).values()];
}
