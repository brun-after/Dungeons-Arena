// Marco 61 (12/12/2026, D-223): a Forma Primordial, a ultimate do Druida (uma só para a classe, data/ultimates.json ›
// classes.aventureiro.unica). Ao fim do espetáculo do círculo (o efeito `forma_primordial`), a forma atual vira a fera
// primordial gigante e humanoide (o lobo, o lobisomem; o urso, o homem-urso...) por um tempo. Em humano, ele vira na
// última forma usada (ou na da tecla 1). Gigante:
// - bate mais (`gigante.danoPct` do corpo);
// - pulsa em volta os efeitos do corpo (o rastro que sangra do lobo, o tremor do urso, a lama do sapo, as flores do
//   cervo...); na quimera, também os do doador, mais devagar (`primordial.doadorIntervaloMult`);
// - cada golpe do básico leva o `aoGolpe` do corpo (o urso arremessa, o lobo faz sangrar).
// Números e efeitos em data/druida.json. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { SLOTS_CLASSE, vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { aplicarEfeito } from '../efeitos';
import { chebyshev } from '../geometria';
import type { Animal, PulsoGigante } from './dados';
import { animalDaSkill, definicaoDoAnimal } from './formas';

export const gigante = (e: Entidade, tick: number): boolean => (e.giganteAteTick ?? 0) > tick && !!e.formaCorpo;

/**
 * O animal que a ultimate deixa gigante: o corpo da forma atual; em humano, a última usada, senão a da tecla 1 (ou 2).
 * A tela lê o mesmo para o roteiro da Forma Primordial.
 */
export function formaParaDespertar(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade): Animal | null {
  if (e.formaCorpo) return e.formaCorpo;
  if (e.formaUltima) return e.formaUltima;
  const barra = e.bolsa ? e.bolsa.barra.slice(0, SLOTS_CLASSE) : e.habilidades.slice(0, SLOTS_CLASSE);
  for (const id of barra) {
    const a = id ? animalDaSkill(ctx, id) : null;
    if (a) return a;
  }
  return null;
}

/** O efeito `forma_primordial`: desperta a fera gigante por `duracaoMs`. */
export function despertarPrimordial(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, duracaoMs: number, saida: EventoSimulacao[]): void {
  if (!e.formaCorpo) {
    const a = formaParaDespertar(ctx, e);
    if (!a) return;
    e.formaCorpo = a;
    e.formaDoador = null;
    e.formaUltima = a;
    e.formaDesdeTick = estado.tick;
    saida.push({ t: 'formaMudou', tick: estado.tick, id: e.id, corpo: a, doador: null, antes: null });
  }
  e.giganteAteTick = estado.tick + ticksDe(duracaoMs);
  // 12/12/2026: a forma dura pelo menos o tanto do gigante (o prazo dela espera a ultimate).
  if (e.giganteAteTick > (e.formaAteTick ?? 0)) e.formaAteTick = e.giganteAteTick;
  saida.push({ t: 'giganteMudou', tick: estado.tick, id: e.id, gigante: true });
}

/** O multiplicador do dano de quem está gigante (1 fora). */
export function danoDoGigante(ctx: ContextoSimulacao, e: Entidade, tick: number): number {
  return gigante(e, tick) && e.formaCorpo ? 1 + definicaoDoAnimal(ctx, e.formaCorpo).gigante.danoPct / 100 : 1;
}

function pulsar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, p: PulsoGigante, saida: EventoSimulacao[]): void {
  const origem = { id: e.id, x: e.x, y: e.y, habilidadeId: 'ult_forma_primordial' };
  for (const alvo of estado.entidades) {
    if (!vivo(alvo) || chebyshev(alvo, e) > p.raio) continue;
    const vale = p.alvo === 'hostil' ? alvo !== e && podeFerir(e, alvo, ctx.modo) : podeAjudar(e, alvo, ctx.modo);
    if (!vale) continue;
    for (const ef of p.efeitos) aplicarEfeito(estado, ctx, alvo, { ...ef }, origem, null, saida, false);
  }
}

/** A cada tick: os pulsos de quem está gigante e o fim da Forma Primordial. */
export function processarGigantes(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  for (const e of estado.entidades) {
    if (e.giganteAteTick === undefined || e.giganteAteTick === null) continue;
    if (!vivo(e) || tick >= e.giganteAteTick || !e.formaCorpo) {
      e.giganteAteTick = null;
      saida.push({ t: 'giganteMudou', tick, id: e.id, gigante: false });
      continue;
    }
    const mult = ctx.conteudo.druida.primordial.doadorIntervaloMult;
    const partes: [Animal, number][] = [[e.formaCorpo, 1], ...(e.formaDoador ? [[e.formaDoador, mult] as [Animal, number]] : [])];
    for (const [a, fator] of partes) {
      for (const p of definicaoDoAnimal(ctx, a).gigante.pulsos) {
        const cada = Math.max(1, ticksDe(p.intervaloMs * fator));
        if (tick % cada === 0) pulsar(estado, ctx, e, p, saida);
      }
    }
  }
}

/** O que o golpe do básico do gigante faz a mais (o `aoGolpe` do corpo). */
export function golpeDoGigante(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, saida: EventoSimulacao[]): void {
  if (!gigante(e, estado.tick) || !e.formaCorpo || alvo === e) return;
  const origem = { id: e.id, x: e.x, y: e.y, habilidadeId: 'ult_forma_primordial' };
  for (const ef of definicaoDoAnimal(ctx, e.formaCorpo).gigante.aoGolpe) aplicarEfeito(estado, ctx, alvo, { ...ef }, origem, null, saida);
}
