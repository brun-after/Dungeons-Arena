import type { ModoDeMovimento } from '../../entities/movimento-estado';
import { DT_MS } from '../../core/loop';

export type PoseArtifice =
  | { tipo: 'vortice'; dobra: number; giro: number }
  | { tipo: 'jetpack'; alto: number; motor: number; pulso: number; impulso: number; tempo?: number };

const suave = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export function instanteVortice(m: ModoDeMovimento, tick: number): number {
  return Math.min(1, Math.max(0, (tick - m.desdeTick) / Math.max(1, (m.ateTick ?? tick) - m.desdeTick)));
}

/** Tempo simétrico nas duas bocas. No meio o corpo já sumiu, inclusive se o destino mudou. */
export function dobraDoVortice(u: number): number {
  return suave((1 - Math.abs(2 * u - 1) - .08) / .73);
}

export function propulsao(m: ModoDeMovimento, tick: number, agora: number, reduzido: boolean): Extract<PoseArtifice, {tipo:'jetpack'}> {
  const desde = (tick - m.desdeTick) * DT_MS;
  const resta = ((m.ateTick ?? tick + 60) - tick) * DT_MS;
  const troca = m.trocaAlturaTick === undefined ? 1 : suave((tick - m.trocaAlturaTick) * DT_MS / 340);
  const alto = m.jetpack === 'alto' ? troca : 1 - troca;
  const motor = suave(desde / 240) * suave(resta / 300);
  const impulso = Math.sin(Math.PI * troca) * (m.jetpack === 'alto' ? 1 : -.65);
  return { tipo:'jetpack', alto, impulso, motor, tempo: reduzido ? 0 : agora / 1000, pulso: reduzido ? 0 : Math.sin(agora / 68) };
}

export const ALTURA_VOO = 108;
export const alturaDoJetpack = (p: ReturnType<typeof propulsao>) => (19 + (ALTURA_VOO - 19) * p.alto + p.pulso) * p.motor;
