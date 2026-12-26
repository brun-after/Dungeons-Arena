// O que cada atributo faz além do básico (marco 17, 15/10/2026, D-063). Antes, Sabedoria só dava mana; Destreza,
// velocidade e o dano do atirador; Carisma, o d20. Agora cada ponto acima de 10 também vale (balance.atributos.efeitos):
// - Sabedoria: mais regeneração de mana por segundo (em mana inteira, distribuída pelos segundos);
// - Destreza: recarga do ataque básico menor (com teto);
// - Constituição: mais vida por célula caminhada;
// - Carisma: desconto na loja (com teto).
// Puro: quem aplica é o tick (recursos.ts, acao.ts) e a loja.
// Marco 18 (17/10/2026, D-068): Força e Inteligência dividem o multiplicador da rolagem; a Inteligência também dá a
// potência dos efeitos, reações e combos e encurta o estudo; a Destreza do arqueiro rende mais na recarga do básico.

import type { Balance, ContextoSimulacao } from '../core/contexto';
import type { Atributos, Entidade } from '../entities/entidade';
import type { PerfilDestreza } from '../entities/presets';

const acimaDe10 = (v: number) => Math.max(0, v - 10);

/**
 * Marco 28 (30/10/2026, D-127): com atributos até 100, as fórmulas sem teto passariam do razoável. Até `aPartirDe` (30)
 * o ponto vale inteiro, como antes; acima, rende `pct`%. Até o 30 nada muda.
 */
export function pontosUteis(v: number, b: Balance): number {
  const r = b.atributos.rendimentoAcima;
  return v <= r.aPartirDe ? v : r.aPartirDe + ((v - r.aPartirDe) * r.pct) / 100;
}

/** Os atributos com o rendimento decrescente aplicado a cada um (para as fórmulas sem teto). */
export function atributosUteis(a: Atributos, b: Balance): Atributos {
  const r = { ...a };
  for (const k of Object.keys(r) as (keyof Atributos)[]) r[k] = pontosUteis(a[k], b);
  return r;
}

/**
 * Os atributos que entram nas fórmulas de dano: os úteis para quem tem ficha. Os inimigos ficam com os brutos, porque o
 * crescimento deles já passa de 30 nos níveis de hoje e o equilíbrio atual conta com isso.
 */
export function atributosDeFormula(e: Pick<Entidade, 'atributos' | 'bolsa'>, b: Balance): Atributos {
  return e.bolsa ? atributosUteis(e.atributos, b) : e.atributos;
}

/** D-071 (17/10/2026): pontos ofensivos acima do patamar de ressonância, incluindo builds híbridas FOR/INT. */
export function bonusDeEspecializacao(atributos: Atributos, atributo: keyof Atributos, b: Balance): number {
  const e = b.atributos.efeitos;
  if (atributo !== 'vontade' && atributo !== 'inteligencia') return 0;
  const pontos = Math.max(0, atributos.vontade - e.especializacaoInicio) + Math.max(0, atributos.inteligencia - e.especializacaoInicio);
  return Math.min(e.especializacaoMax, Math.floor(pontos * e.especializacaoPorPonto));
}

/**
 * Média para a ficha e a simulação. A Sabedoria acima de 30 tem rendimento reduzido. 25/12/2026 (D-247): a base pode ser
 * da classe (`recursos.regenManaPorClasse`).
 */
export function mediaManaPorSegundo(atributos: Atributos, b: Balance, classeId = ''): number {
  const base = b.recursos.regenManaPorClasse[classeId] ?? b.recursos.regenManaPorSegundo;
  const pontos = acimaDe10(pontosUteis(atributos.sabedoria, b));
  return base + base * pontos * b.atributos.efeitos.regenManaPorSabedoriaPct / 100;
}

/** Distribui a parte fracionária sem gravar frações no saldo. */
export function manaPorSegundo(atributos: Atributos, segundo: number, b: Balance, classeId = ''): number {
  const total = mediaManaPorSegundo(atributos, b, classeId);
  return Math.floor(segundo * total) - Math.floor((segundo - 1) * total);
}

/** Marco 18 (D-068): o perfil de Destreza da classe de quem tem ficha (null = o padrão do balance). */
export function perfilDestreza(ctx: ContextoSimulacao, e: Entidade): PerfilDestreza | null {
  const classe = e.bolsa ? ctx.conteudo.classes.get(e.bolsa.classeId) : undefined;
  return classe?.destreza ?? null;
}

/** Redução da recarga do ataque básico pela Destreza, em % (até o teto; marco 18: o teto vem da classe). */
export function reducaoRecargaBasicoPct(atributos: Atributos, b: Balance, perfil?: PerfilDestreza | null): number {
  const e = b.atributos.efeitos;
  const porPonto = perfil?.recargaBasicoPorPontoPct ?? e.recargaBasicoPorDestrezaPct;
  const teto = perfil?.recargaBasicoMaxPct ?? e.recargaBasicoMaxPct;
  return Math.min(teto, acimaDe10(atributos.destreza) * porPonto);
}

/**
 * Marco 18 (D-068): a rolagem bruta × `1 + ((FOR−10) + (INT−10)) / 2 × k` (com piso), igual para todo mundo.
 * Marco 25 (25/10/2026, D-102): a habilidade que escala com Destreza (as do falcão, a Flecha explosiva) troca a
 * Inteligência pela Destreza — a build que investe no atributo da skill rende mais que a que espalha os pontos.
 */
export function multiplicadorDeRolagem(atributos: Atributos, b: Balance, escala?: keyof Atributos, rolagem?: readonly (keyof Atributos)[]): number {
  const e = b.atributos.efeitos;
  const segundo = escala === 'destreza' ? atributos.destreza : atributos.inteligencia;
  // Marco 27 (29/10/2026, D-126): o básico de cada arma escala com os atributos do item (a média deles), não só Força.
  // 08/11/2026 (D-141): FOR e INT pesam 35/65 (`rolagemPesoForcaPct`); com a Destreza, continua meio a meio.
  const pesoFor = escala === 'destreza' ? 0.5 : e.rolagemPesoForcaPct / 100;
  const pontos = rolagem?.length ? rolagem.reduce((s, k) => s + atributos[k] - 10, 0) / rolagem.length : (atributos.vontade - 10) * pesoFor + (segundo - 10) * (1 - pesoFor);
  return Math.max(e.rolagemMin, 1 + (pontos * e.rolagemPorPontoPct) / 100);
}

/** Marco 18 (D-068): potência dos efeitos, reações e combos pela Inteligência (com piso e teto). */
export function potenciaDeEfeito(atributos: Atributos, b: Balance): number {
  const e = b.atributos.efeitos;
  return Math.min(e.potenciaMax, Math.max(e.potenciaMin, 1 + ((atributos.inteligencia - 10) * e.efeitoPorIntPct) / 100));
}

/** Só o preparo da skill, inclusive com INT dos itens. */
export function reducaoConjuracaoPct(a: Atributos, ultimate = false): number {
  return Math.min(40, acimaDe10(a.inteligencia) * 0.4) * (ultimate ? 0.5 : 1);
}

/** Marco 18 (D-068): redução do tempo de estudo pela Inteligência, em % (até o teto). */
export function reducaoEstudoPct(atributos: Atributos, b: Balance): number {
  const e = b.habilidades.estudo;
  return Math.min(e.reducaoMaxPct, acimaDe10(atributos.inteligencia) * e.reducaoPorIntPct);
}

/** Vida por célula caminhada, com o bônus da Constituição. */
export function vidaPorCelula(atributos: Atributos, b: Balance): number {
  const mult = 1 + (acimaDe10(pontosUteis(atributos.constituicao, b)) * b.atributos.efeitos.regenPorCelulaPorConstituicaoPct) / 100;
  return Math.round(b.recursos.regenHpPorCelula * mult);
}

/** Marco 40 (13/11/2026, D-161): a tenacidade da Vontade, em % (somada à das passivas, com o teto de `tatica`). */
export function tenacidadeDaVontadePct(atributos: Atributos, b: Balance): number {
  return acimaDe10(pontosUteis(atributos.vontade, b)) * b.atributos.efeitos.tenacidadePorVontadePct;
}

/** Desconto na loja pelo Carisma, em % (até o teto). */
export function descontoNaLojaPct(atributos: Atributos, b: Balance): number {
  const e = b.atributos.efeitos;
  return Math.min(e.descontoMaxPct, acimaDe10(atributos.carisma) * e.descontoPorCarismaPct);
}

/** O preço de compra para quem compra (nunca menos de 1). */
export function precoDeCompra(valorBase: number, atributos: Atributos, b: Balance): number {
  return Math.max(1, Math.round(valorBase * (1 - descontoNaLojaPct(atributos, b) / 100)));
}

/** Marco 18 (D-068): raio (células) em que a Sabedoria procura armadilhas. */
export function raioDeRevelar(atributos: Atributos, b: Balance): number {
  const a = b.armadilhas;
  return a.raioBase + Math.floor(acimaDe10(pontosUteis(atributos.sabedoria, b)) / Math.max(1, a.raioPorPontos));
}

/** Marco 18 (D-068): chance (%) de revelar cada armadilha no raio, por teste; abaixo de 10 de Sabedoria, menos. */
export function chanceDeRevelarPct(atributos: Atributos, b: Balance): number {
  const a = b.armadilhas;
  return Math.min(a.chanceMaxPct, Math.max(0, a.chanceBasePct + (atributos.sabedoria - 10) * a.chancePorPontoPct));
}

/** Marco 18 (D-068): chance (%) de desarmar uma armadilha revelada. */
export function chanceDeDesarmarPct(atributos: Atributos, b: Balance): number {
  const a = b.armadilhas;
  return Math.min(a.desarmeMaxPct, Math.max(5, a.desarmeBasePct + (atributos.sabedoria - 10) * a.desarmePorPontoPct));
}
