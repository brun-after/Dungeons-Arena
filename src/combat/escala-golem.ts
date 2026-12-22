import type { ContextoSimulacao } from '../core/contexto';
import type { Golem } from './mago';

/** Altura e potência usam o nível do dono registrado ao invocar. */
export function progressoDoGolem(g: Golem): number {
  const nivel = Math.min(80, Math.max(1, g.nivelDono || 1));
  return (nivel - 1) / 79;
}

export function percentualDoGolem(g: Golem, r: ContextoSimulacao['balance']['mago']): number {
  return r.golemPct + Math.floor((r.golemPctMax - r.golemPct) * progressoDoGolem(g));
}
