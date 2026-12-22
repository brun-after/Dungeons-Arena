import { progressoDoGolem } from '../combat/escala-golem';
import type { Golem } from '../combat/mago';

/** Altura do chão ao topo em células, incluindo a elevação da skin Sombra Rubra. */
export const ALTURA_MAGO = 1.12;

/** O nível fica gravado na invocação, inclusive quando o dono sai da câmera. */
export function alturaDoGolem(g: Golem): number {
  return ALTURA_MAGO * (1.5 + progressoDoGolem(g));
}
