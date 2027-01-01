// Crítico pelo d20 (§2.7). O teto de Carisma já inclui o 20 natural.

import { aleatorio, inteiro, type EstadoRng } from '../core/rng';

export interface FaixaCritico {
  /** Maior rolagem da faixa, inclusiva. */
  ate: number;
  mult: number;
}

export function multiplicadorD20(d20: number, tabela: readonly FaixaCritico[]): number {
  for (const faixa of tabela) if (d20 <= faixa.ate) return faixa.mult;
  return 1;
}

export interface RegrasD20 {
  carismaNeutro: number;
  carismaTetoD20: number;
  chanceMaxVintePct: number;
}

const NATURAL = 1 / 20;

/** Probabilidade total de tirar 20, antes de eventuais garantias de combo. */
export function chanceDeVinte(carisma: number, regras: RegrasD20): number {
  const { carismaNeutro, carismaTetoD20, chanceMaxVintePct } = regras;
  if (carisma <= carismaNeutro) return NATURAL;
  if (carisma >= carismaTetoD20) return chanceMaxVintePct / 100;
  const progresso = (carisma - carismaNeutro) / (carismaTetoD20 - carismaNeutro);
  return NATURAL + progresso * (chanceMaxVintePct / 100 - NATURAL);
}

export function rolarD20(rng: EstadoRng, carisma: number, regras: RegrasD20): number {
  const d20 = inteiro(rng, 1, 20);
  if (d20 === 20 || carisma <= regras.carismaNeutro) return d20;
  // Só as outras 19 faces podem ser convertidas. P(20) = 1/20 + 19/20 × conversão.
  const conversao = (chanceDeVinte(carisma, regras) - NATURAL) / (1 - NATURAL);
  return aleatorio(rng) < conversao ? 20 : d20;
}
