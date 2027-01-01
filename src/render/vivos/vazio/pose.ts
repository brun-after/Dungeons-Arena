import { atlasDe } from '../../personagens-3d';
import { peloGolpe, quadroDoEstado } from '../../quadros-personagem';
import type { PedidoVivo } from '../classes-vivas';

const estados = atlasDe('bebedor')?.estados;

/** Reproduz a amostragem de tools/sprites/pagina.ts no relógio do atlas.
 * A garra e a queda incluem a pose final. As pernas sempre fecham um ciclo. */
export function poseDoBebedor(p: Pick<PedidoVivo,'estado'|'tempoMs'|'fracao'>) {
  const n = estados?.[p.estado]?.n;
  if (!n) return null;
  const i = quadroDoEstado(p.estado, n, p.tempoMs, p.fracao);
  const passo = i/n;
  const clipe = peloGolpe(p.estado) || p.estado === 'morte' ? i/(n-1) : passo;
  return { passo, clipe };
}
