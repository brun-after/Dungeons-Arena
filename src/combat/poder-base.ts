// Poder base (marco 39, 12/11/2026, D-148). No modelo novo, o dano do personagem não vem mais dos atributos: vem do
// nível (a reta de cada classe, D-246), da arma (o dado e a cadência do básico de cada arma), dos itens (o % de dano
// pelo nível e pela raridade) e do domínio (a classe nos estilos). Os atributos enchem o pentagrama de estilos, e os
// estilos multiplicam (dano, área, cadência, invocações, vida, recuperação, reforço aos aliados).
// Os inimigos e as invocações continuam na fórmula de atributos de antes; os mortos do Necromante ganham os atributos
// pela reta do dono (magias-horda.ts, D-246).
// Puro.

import type { Balance, ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { efeitosDeEstiloDe, type EfeitosDeEstilo } from '../progression/estilos';
import type { Habilidade } from './habilidades';

export interface RegrasPoderBase {
  /** O multiplicador da rolagem cresce tanto % por nível útil acima do 1. */
  rolagemPorNivelPct: number;
  /** A potência dos efeitos (duração e valor de estados, escudos, curas periódicas) por nível útil, com teto. */
  potenciaPorNivelPct: number;
  potenciaMax: number;
  /** Até `nivelPleno` cada nível vale inteiro; acima, `acimaPct`% (a curva longa até o 100). */
  nivelPleno: number;
  acimaPct: number;
  /** Quanto do reforço aos aliados (suporte) vira potência dos efeitos de quem o tem. */
  suporteNaPotenciaPct: number;
}

/**
 * 25/12/2026 (D-246): o bônus fixo do golpe é uma reta por classe, nível a nível até o 100 (`bonusDoNivel` de
 * `classes.json`). `inicio` é o bônus no nível 1, e cada par `[desde, razao]` diz quanto a classe ganha por nível a
 * partir dali, até a próxima virada. É a razão que acelera ou freia o crescimento de cada classe.
 */
export interface RetaDoNivel {
  inicio: number;
  porNivel: readonly (readonly [number, number])[];
}

/** O bônus exato da reta (sem arredondar): a soma do que cada trecho já percorrido rendeu. */
export function bonusDaReta(reta: RetaDoNivel, nivel: number): number {
  let bonus = reta.inicio;
  for (const [i, [desde, razao]] of reta.porNivel.entries()) {
    const ate = Math.min(nivel, reta.porNivel[i + 1]?.[0] ?? nivel);
    bonus += razao * Math.max(0, ate - desde);
  }
  return bonus;
}

/** O nível que conta para a rolagem e a potência: inteiro até `nivelPleno`, com rendimento menor acima. */
export function nivelUtil(nivel: number, r: RegrasPoderBase): number {
  return nivel <= r.nivelPleno ? nivel : r.nivelPleno + ((nivel - r.nivelPleno) * r.acimaPct) / 100;
}

export interface PoderDoGolpe {
  bonus: number;
  multRolagem: number;
  potencia: number;
}

/** A rolagem e a potência que o nível dá, iguais para todas as classes. */
export function rolagemDoNivel(nivel: number, b: Balance): Omit<PoderDoGolpe, 'bonus'> {
  const r = b.poderBase;
  const n = Math.max(0, nivelUtil(nivel, r) - 1);
  return {
    multRolagem: 1 + (r.rolagemPorNivelPct * n) / 100,
    potencia: Math.min(r.potenciaMax, 1 + (r.potenciaPorNivelPct * n) / 100),
  };
}

/** O poder base de quem tem ficha, pelo nível e pela reta da classe. */
export function poderBase(nivel: number, ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>, classeId: string): PoderDoGolpe {
  const reta = ctx.conteudo.classes.get(classeId)?.bonusDoNivel;
  // Arredonda para baixo, como sempre foi; a folga só evita que a soma de decimais (0,9 por nível) coma um ponto.
  return { bonus: reta ? Math.floor(bonusDaReta(reta, nivel) + 1e-6) : 0, ...rolagemDoNivel(nivel, ctx.balance) };
}

/** A habilidade conta como de área para o estilo (dano em área)? */
export function ehDeArea(hab: Pick<Habilidade, 'politicaImpacto' | 'raioArea'>): boolean {
  return hab.politicaImpacto === 'area' || hab.raioArea > 0;
}

/** O multiplicador de dano que os estilos dão a este golpe (dano sempre; área, se a habilidade é de área). */
export function multiplicadorDosEstilos(efeitos: EfeitosDeEstilo, hab: Pick<Habilidade, 'politicaImpacto' | 'raioArea'>): number {
  return (1 + efeitos.dano) * (ehDeArea(hab) ? 1 + efeitos.area : 1);
}

/** O que os estilos dão à fonte de quem tem ficha (sem ficha: neutro). */
export function estilosNaFonte(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, e: Entidade, hab: Pick<Habilidade, 'politicaImpacto' | 'raioArea' | 'daHorda'>): { multDano: number; multCura: number; potencia: number } {
  if (!e.bolsa) {
    // Em poderDaHorda o estilo do Caster já entra no teto conjunto com Inteligência e domínio.
    const inv = hab.daHorda ? 0 : e.invocacao?.estiloPct ?? 0;
    return { multDano: 1 + inv / 100, multCura: 1, potencia: 1 };
  }
  const t = efeitosDeEstiloDe(ctx, e);
  return {
    multDano: multiplicadorDosEstilos(t, hab),
    multCura: 1 + t.suporte,
    potencia: 1 + (t.suporte * ctx.balance.poderBase.suporteNaPotenciaPct) / 100,
  };
}
