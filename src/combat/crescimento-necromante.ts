// 25/12/2026 (D-247): o Necromante começa com uma horda fraca e um corte no dano direto; os dois se resolvem em linha
// reta entre os níveis `balance.necromancia.crescimento.de` e `ate`. Todo par [no começo, no fim] dele sai daqui. Puro.

import type { Balance } from '../core/contexto';

export function noNivelDoNecromante(b: Pick<Balance, 'necromancia'>, par: readonly [number, number], nivel: number): number {
  const { de, ate } = b.necromancia.crescimento;
  const passo = Math.min(1, Math.max(0, (nivel - de) / Math.max(1, ate - de)));
  return par[0] + (par[1] - par[0]) * passo;
}
