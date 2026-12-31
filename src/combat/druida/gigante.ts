import { fatorCuraTerreno } from '../selo-do-ocaso';
// Marco 61 (12/12/2026, D-223): a Forma Primordial, a ultimate do Druida (uma só para a classe, data/ultimates.json ›
// classes.aventureiro.unica). Ao fim do espetáculo do círculo (o efeito `forma_primordial`), a forma atual vira a fera
// primordial gigante e humanoide (o lobo, o lobisomem; o urso, o homem-urso...) por um tempo. Em humano, ele vira na
// última forma usada (ou na da tecla 1). Gigante:
// - bate mais (`gigante.danoPct` do corpo);
// - pulsa em volta os efeitos do corpo (o rastro que sangra do lobo, o tremor do urso, a lama do sapo, as flores do
//   cervo...); na quimera, também os do doador, mais devagar (`primordial.doadorIntervaloMult`);
// - cada golpe do básico leva o `aoGolpe` do corpo (o urso arremessa, o lobo faz sangrar).
// 13/12/2026: ao despertar, cura `primordial.curaPct` da vida máxima, e o que passa do máximo vira escudo (a vida fica
// ao destransformar). Enquanto dura, a forma fica a do começo: as skills de classe só ferem (não trocam o corpo), e as
// comuns saem na hora, sem mana, mais fortes e com a recarga menor (balance.ajustesClasses.aventureiro.druida).
// Números e efeitos em data/druida.json. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { SLOTS_CLASSE, vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { aplicarEfeito } from '../efeitos';
import { construirEfeito } from '../registro-efeitos';
import { ehBasico } from '../basico';
import type { Habilidade } from '../habilidades';
import { chebyshev } from '../geometria';
import type { Animal, PulsoGigante } from './dados';
import { animalDaSkill, definicaoDoAnimal } from './formas';

export const gigante = (e: Entidade, tick: number): boolean => (e.giganteAteTick ?? 0) > tick && !!e.formaCorpo;

/** Está na Forma Primordial agora (sem o tick: o fim dela zera o campo no mesmo tick). */
export const emPrimordial = (e: Entidade): boolean => !!e.giganteAteTick && !!e.formaCorpo;

/** A skill é comum (nem básico, nem ultimate, nem de classe) e quem a lança está na Forma Primordial. */
export function comumNoPrimordial(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade): boolean {
  if (!emPrimordial(e) || ctx.conteudo.druida.golpes.has(hab.id) || hab.tags.includes('ultimate') || animalDaSkill(ctx, hab.id)) return false;
  const classe = ctx.conteudo.classes.get(e.bolsa?.classeId ?? e.classeId ?? '');
  return !classe?.exclusivas.includes(hab.id) && !ehBasico(e, hab.id);
}

/** O tamanho do gigante pelo nível (13/12/2026): `escalaMin` no 1, subindo reto até `escala` no `nivelEscalaMax`. */
export function escalaDoGigante(ctx: ContextoSimulacao, e: Pick<Entidade, 'nivel'>): number {
  const p = ctx.conteudo.druida.primordial;
  const f = Math.min(1, Math.max(0, (e.nivel - 1) / (p.nivelEscalaMax - 1)));
  return p.escalaMin + (p.escala - p.escalaMin) * f;
}

/** Os fatores da Forma Primordial nas skills comuns (1 fora dela). */
export function fatoresDoPrimordial(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade): { dano: number; recarga: number } {
  if (!comumNoPrimordial(ctx, e, hab)) return { dano: 1, recarga: 1 };
  const p = ctx.balance.ajustesClasses.aventureiro.druida.primordial;
  return { dano: 1 + p.danoComunsPct / 100, recarga: p.recargaComunsPct / 100 };
}

/** A cura do despertar: a vida que falta, e o resto vira escudo. */
function curarAoDespertar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const p = ctx.balance.ajustesClasses.aventureiro.druida.primordial;
  const total = Math.round((e.hpMax * p.curaPct) / 100);
  const falta = Math.max(0, e.hpMax - e.hp);
  const cura = Math.min(Math.round(total * fatorCuraTerreno(e, estado.tick)), falta);
  if (cura > 0) {
    e.hp += cura;
    saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: e.id, origemId: e.id, tipo: 'cura', dano: 0, cura, mana: 0 });
  }
  const sobra = Math.max(0, total - falta);
  if (sobra > 0) aplicarEfeito(estado, ctx, e, construirEfeito('escudo', { valor: sobra, duracaoMs: p.escudoMs }), { id: e.id, x: e.x, y: e.y, habilidadeId: 'ult_forma_primordial' }, null, saida);
}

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
    e.formaPrazoDesdeTick = estado.tick;
    saida.push({ t: 'formaMudou', tick: estado.tick, id: e.id, corpo: a, doador: null, antes: null });
  }
  e.giganteAteTick = estado.tick + ticksDe(duracaoMs);
  curarAoDespertar(estado, ctx, e, saida);
  // 12/12/2026: a forma dura pelo menos o tanto do gigante (o prazo dela espera a ultimate).
  if (e.formaPausaTick === undefined && e.giganteAteTick > (e.formaAteTick ?? 0)) e.formaAteTick = e.giganteAteTick;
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
