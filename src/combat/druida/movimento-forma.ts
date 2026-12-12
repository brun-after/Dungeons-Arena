// Marco 61 (12/12/2026, D-222): o que a forma muda nos três movimentos do Druida (data/movimentos.json → aventureiro,
// cada um com `forma`: disparada, salto ou esquiva). Os movimentos são os mesmos em humano e em qualquer forma; o corpo
// da forma (o 1º animal na quimera) muda a animação e no máximo um ajuste, todo em data/druida.json (`movimento`):
// - Disparada (a marcha): bônus a mais (lobo), atravessar corpos (falcão, tatu), um estado em si (urso firme), o que
//   encosta leva os efeitos de `contato` uma vez (a bola do tatu), os aliados perto ganham os de `aliados` (cervo) e
//   na água o bônus cresce (sapo);
// - Salto: mais longe (falcão), por cima do desnível alto (falcão, sapo), virar teleporte (a revoada se desfaz e se
//   refaz), queda maior (urso) e efeitos a mais na queda (lobo, tatu) e nos aliados (cervo);
// - Esquiva: o instante sem dano a mais (urso, tatu).
// Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade, type ModoDeMovimento } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { aplicarEfeito } from '../efeitos';
import { chebyshev } from '../geometria';
import type { MovimentoDaForma } from './dados';
import { definicaoDoAnimal, formaNada } from './formas';

/** O bloco de movimento do corpo da forma (null em humano). */
export function movimentoDaForma(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade): MovimentoDaForma | null {
  return e.formaCorpo ? definicaoDoAnimal(ctx, e.formaCorpo).movimento : null;
}

/** O que a Disparada leva no modo ao começar (bônus a mais, atravessar) e aplica em si. */
export function iniciarDisparada(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): Partial<ModoDeMovimento> {
  const m = movimentoDaForma(ctx, e)?.disparada;
  if (!m || !e.formaCorpo) return {};
  for (const ef of m.emSi) aplicarEfeito(estado, ctx, e, { ...ef }, { id: e.id, x: e.x, y: e.y }, null, saida);
  return { forma: e.formaCorpo, ...(m.atravessa && { atravessa: true }), ...(m.contato.length > 0 && { atingidos: [] }) };
}

/** O bônus a mais da Disparada pela forma, em % (somado ao da marcha). */
export function bonusDaDisparada(ctx: Pick<ContextoSimulacao, 'conteudo'>, modo: ModoDeMovimento): number {
  return modo.forma ? definicaoDoAnimal(ctx, modo.forma).movimento.disparada.viagemPct : 0;
}

/** Na água: quem nada (o sapo) não perde o passo, e na Disparada ganha o bônus da água. */
export function fatorNaAgua(ctx: ContextoSimulacao, e: Entidade, modo: ModoDeMovimento | undefined): number {
  if (!formaNada(ctx, e)) return ctx.balance.movimento.nadoMult;
  const extra = modo?.tipo === 'marcha' && !modo.semBuff && modo.forma ? definicaoDoAnimal(ctx, modo.forma).movimento.disparada.viagemNaAguaPct : 0;
  return 1 + extra / 100;
}

const PULSO_ALIADOS_MS = 500;

/** A cada tick da Disparada: o que encosta (uma vez cada) e os aliados perto. */
export function processarDisparada(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, modo: ModoDeMovimento, saida: EventoSimulacao[]): void {
  if (!modo.forma || modo.semBuff) return;
  const m = definicaoDoAnimal(ctx, modo.forma).movimento.disparada;
  const origem = { id: e.id, x: e.x, y: e.y };
  if (m.contato.length > 0) {
    const vistos = (modo.atingidos ??= []);
    for (const o of estado.entidades) {
      if (o === e || !vivo(o) || vistos.includes(o.id) || chebyshev(o, e) > 0 || !podeFerir(e, o, ctx.modo)) continue;
      vistos.push(o.id);
      for (const ef of m.contato) aplicarEfeito(estado, ctx, o, { ...ef }, origem, null, saida);
    }
  }
  if (m.aliados.length > 0 && (estado.tick - modo.desdeTick) % ticksDe(PULSO_ALIADOS_MS) === 0) {
    for (const o of estado.entidades) {
      if (o === e || !vivo(o) || chebyshev(o, e) > 3 || !podeAjudar(e, o, ctx.modo)) continue;
      for (const ef of m.aliados) aplicarEfeito(estado, ctx, o, { ...ef }, origem, null, saida, false);
    }
  }
}

/** O alcance do Salto na forma (o falcão plana mais longe). */
export function alcanceDoSalto(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, alcance: number): number {
  const m = movimentoDaForma(ctx, e)?.salto;
  return m ? Math.round(alcance * (1 + m.alcancePct / 100)) : alcance;
}

/** A queda do Salto na forma: o raio a mais e os efeitos a mais nos hostis e nos aliados em volta. */
export function quedaDaForma(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, forma: ModoDeMovimento['forma'], raio: number, saida: EventoSimulacao[]): number {
  if (!forma) return raio;
  const m = definicaoDoAnimal(ctx, forma).movimento.salto;
  const r = raio + m.raioQueda;
  const origem = { id: e.id, x: e.x, y: e.y };
  for (const o of estado.entidades) {
    if (!vivo(o) || chebyshev(o, e) > r) continue;
    if (o !== e && podeFerir(e, o, ctx.modo)) for (const ef of m.queda) aplicarEfeito(estado, ctx, o, { ...ef }, origem, null, saida);
    else if (podeAjudar(e, o, ctx.modo)) for (const ef of m.quedaAliados) aplicarEfeito(estado, ctx, o, { ...ef }, origem, null, saida);
  }
  return r;
}

/** O instante sem dano a mais da Esquiva na forma, em ms. */
export function imuneDaEsquiva(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade): number {
  return movimentoDaForma(ctx, e)?.esquiva.imuneMs ?? 0;
}
