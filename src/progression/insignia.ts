import regras from '../data/profissoes.json' with { type: 'json' };
import type { Entidade } from '../entities/entidade';

export const xpDoNivel = (n: number) => (n - 1) * (regras.inicio + (n - 2) * regras.incremento / 2);
const marcos = regras.graus.map(n => xpDoNivel(n) * 100);

/** A única informação pública é o grau escolhido pelo jogador. */
export function grauVisivel(e: Entidade) {
  if (!e.bolsa) return e.insigniaFerreiro ?? 0;
  if (!e.bolsa.exibirFerraria) return 0;
  const xp = e.bolsa.profissoes?.ferraria?.pontos;
  if (xp === undefined) return 0;
  let grau = 0;
  for (const m of marcos) if (xp >= m) grau++;
  return grau;
}
