// A corda do Arqueiro: as pontas que as skills de classe deixam para os próximos básicos (D-247) e a mistura que uma
// flecha leva. 26/12/2026 (D-251): as cargas e a forma vêm do campo `precisao` da skill, e a skill de classe usada com
// pontas na corda absorve uma carga de cada, levando no próprio tiro o que elas fazem.
// 26/12/2026 (D-253): a recarga da skill espera a ponta. Enquanto houver carga na corda, a skill fica presa e a recarga não
// anda; gasta a última, ela começa. Sem uso por duas recargas (`prazoEmRecargas`), a ponta cai e a skill volta pronta.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { definicaoDe, resolverHabilidade } from './compilar-habilidade';
import type { FonteDeDano } from './dano';
import type { Elemento } from './elementos';
import { celulaOcupada } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { precisaoDe } from './mira-de-precisao';
import { pontaDaAfinidade } from './movimento-extras';
import { perfilPara } from './perfil';
import { aplicarPontas } from './flechas-impacto';
import type { FormaDePrecisao } from './precisao';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

/** A skill deixa uma ponta na corda de quem a usa? */
export const modificadorDoArqueiro = (ctx: Ctx, e: Entidade, id: string): boolean => !!precisaoDe(ctx, e, id);
/** Quantos básicos levam a ponta da skill. */
export const cargasDaFlecha = (ctx: Ctx, id: string): number => definicaoDe(ctx, id)?.base.precisao?.cargas ?? 1;

export interface PreparoFlecha {
  id: string;
  chave: string;
  acaoId: number;
  restantes: number;
  /** D-253: a recarga que começa quando a última carga sair, em ticks. */
  recarga: number;
  /** D-253: quando a ponta cai da corda sem uso (e a skill volta pronta). */
  ateTick: number;
}

const chaveDaRecarga = (e: Entidade, id: string): string => `${e.id}_${id}`;

/** A ponta saiu da corda antes do prazo: a recarga começa agora (se outro efeito não a zerou no meio do caminho). */
function comecarRecarga(estado: EstadoJogo, e: Entidade, f: PreparoFlecha): void {
  const chave = chaveDaRecarga(e, f.id);
  // O save de antes da D-253 não tem `recarga`: a que já corria continua.
  if ((estado.recargas[chave] ?? 0) > estado.tick && f.recarga >= 0) estado.recargas[chave] = estado.tick + f.recarga;
}

/**
 * 25/12/2026 (D-247): a skill de classe dá o golpe dela na hora e deixa a ponta na corda para os próximos básicos
 * (antes, ela só preparava). Usar de novo repõe as cargas da mesma ponta.
 */
export function prepararFlecha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, h: Habilidade): void {
  const recarga = ticksDe(h.recargaMs * (1 + perfilPara(ctx, e, h).recargaPct / 100));
  const ateTick = estado.tick + Math.round(recarga * ctx.balance.ajustesClasses.arqueiro.precisao.prazoEmRecargas);
  e.flechasProntas = [...(e.flechasProntas ?? []).filter(f => f.id !== h.id),
    { id: h.id, chave: h.chave, acaoId: novoId(estado), restantes: cargasDaFlecha(ctx, h.id), recarga, ateTick }];
  // Quem lê `recargas` (o lançamento, a barra, a predição, os robôs) vê a skill presa até o prazo.
  estado.recargas[chaveDaRecarga(e, h.id)] = ateTick;
}

/** Tira todas as pontas da corda (a morte, a viagem): a recarga de cada skill começa. */
export function largarPontas(estado: EstadoJogo, e: Entidade): void {
  for (const f of e.flechasProntas ?? []) comecarRecarga(estado, e, f);
  delete e.flechasProntas;
}

/** A cada tick: a ponta sem uso cai no prazo, e a da skill esquecida sai na hora. */
export function limparPreparo(estado: EstadoJogo, e: Entidade): void {
  if (!e.flechasProntas) return;
  if (e.morto || e.hp <= 0) {
    largarPontas(estado, e);
    return;
  }
  const sai = (f: PreparoFlecha) => !e.habilidades.includes(f.id) || f.ateTick <= estado.tick;
  if (!e.flechasProntas.some(sai)) return;
  for (const f of e.flechasProntas) if (sai(f)) comecarRecarga(estado, e, f);
  e.flechasProntas = e.flechasProntas.filter(f => !sai(f));
  if (!e.flechasProntas.length) delete e.flechasProntas;
}

export function alcanceDaFlecha(ctx: ContextoSimulacao, e: Entidade, basico: Habilidade, normal: number) {
  if (basico.politicaImpacto !== 'projetil') return normal;
  for (const f of e.flechasProntas ?? []) normal = Math.max(normal, resolverHabilidade(ctx, f.chave)?.alcanceCelulas ?? 0);
  return normal;
}

export interface Ponta {
  id: string;
  /** D-251: o que a ponta faz no alvo; o código lê a forma, nunca o id. */
  forma: FormaDePrecisao;
  chave: string;
  acaoId: number;
  fonte: FonteDeDano;
  raioArea: number;
  alcanceCelulas: number;
  efeitos?: Habilidade['efeitos'];
  elemento?: Elemento;
}

/** O que uma flecha leva: as pontas que saíram da corda e, no tiro de uma skill, a forma dela (`tiro`). */
export interface PontaArqueiro extends Celula {
  pontas: Ponta[];
  cheia: boolean;
  travado?: string;
  /** D-253: em quem se mirou (a árvore quieta só recebe a flecha se foi ela). */
  presa?: string;
  espalhou: string[];
  /** D-251: a flecha é o tiro de precisão desta skill. */
  tiro?: Ponta;
  /** O leque já se abriu nesta flecha. */
  aberta?: boolean;
  /** Onde o olho solta a próxima onda (quanto falta do voo, em células). */
  ondaEm?: number;
}

export function elementoDaFlecha(ctx: ContextoSimulacao, e: Entidade, h: Habilidade, tick: number): Elemento {
  const ponta = h.elemento ?? h.runa ?? pontaDaAfinidade(ctx, e, tick);
  return ponta === 'fisico' ? 'raio' : ponta;
}

/** A ponta pronta para o impacto, com a força de agora. */
export function pontaDe(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, forma: FormaDePrecisao, acaoId: number, fonte: FonteDeDano, tick: number): Ponta {
  return { id: hab.id, forma, chave: hab.chave, acaoId, fonte, raioArea: hab.raioArea, alcanceCelulas: hab.alcanceCelulas,
    ...(hab.efeitosDoCombo && { efeitos: hab.efeitosDoCombo }),
    ...(forma === 'olho' && { elemento: elementoDaFlecha(ctx, e, hab, tick) }) };
}

/** O que o Olho da tempestade dá a quem atira: sai uma vez, no lançamento, e não por alvo atingido. */
export function efeitosProprios(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, acaoId: number, fonte: FonteDeDano, saida: EventoSimulacao[], semCritico = false): void {
  const efeitos = (hab.efeitosDoCombo ?? hab.efeitos).filter(ef => ef.em === 'conjurador' && !(semCritico && ef.tipo === 'critico_garantido'));
  if (!efeitos.length) return;
  const resto: Habilidade = { ...hab };
  delete resto.precisao;
  delete resto.efeitosDoCombo;
  aplicarImpacto(estado, ctx, e, { acaoId, fonte, indice: 0,
    hab: { ...resto, formulaDano: null, politicaAlvo: 'proprio', politicaImpacto: 'proprio', efeitos: efeitos.map(ef => ({ ...ef, em: 'alvo' as const })) } }, saida);
}

type UsoFlecha = { hab: Habilidade; fonte: FonteDeDano };

/** Gasta uma carga de cada ponta pronta e devolve a mistura que a flecha leva. */
export function prepararPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, prontas: PreparoFlecha[],
  cheia: boolean, saida: EventoSimulacao[], andando: boolean,
  preparar: (h: Habilidade, id: number, primeira: boolean) => UsoFlecha | undefined): PontaArqueiro | undefined {
  const mistura: PontaArqueiro = { ...celulaOcupada(e), cheia, pontas: [], espalhou: [],
    ...(e.alvoTravado && e.alvoSelecionado ? { travado: e.alvoSelecionado } : {}) };
  // A ordem das teclas importa para os combos. A resolução física independe da ordem das teclas.
  for (const f of prontas) {
    const original = resolverHabilidade(ctx, f.chave);
    const precisao = precisaoDe(ctx, e, f.id);
    if (!original || !precisao || !e.habilidades.includes(f.id)) continue;
    const primeira = f.restantes === precisao.cargas;
    const acaoId = primeira ? f.acaoId : novoId(estado);
    const uso = preparar(original, acaoId, primeira);
    if (!uso) continue;
    f.restantes--;
    if (!f.restantes) comecarRecarga(estado, e, f);
    const { hab, fonte } = uso;
    if (precisao.forma === 'olho' && primeira) efeitosProprios(estado, ctx, e, hab, acaoId, fonte, saida, true);
    const ponta = pontaDe(ctx, e, hab, precisao.forma, acaoId, fonte, estado.tick);
    // Andar (ou balançar na corda) e a corda cheia abrem mais o leque.
    if (precisao.forma === 'leque') ponta.raioArea += Number(andando || e.movimentoClasse?.modo?.id === 'chegada') + Number(cheia);
    mistura.pontas.push(ponta);
  }
  e.flechasProntas = prontas.filter(f => f.restantes > 0);
  if (!e.flechasProntas.length) delete e.flechasProntas;
  if (cheia || mistura.pontas.length >= 2) {
    for (const p of mistura.pontas) p.fonte = { ...p.fonte, preparoDefesa:cheia ? 'completo' : 'parcial' };
  }
  return mistura.pontas.length ? mistura : undefined;
}

/** A mistura cai em quem a flecha acertou, uma vez em cada um. Na linha, só o primeiro recebe a força inteira. */
export function impactoDaPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade,
  p: PontaArqueiro, indice: number, saida: EventoSimulacao[], emAcao = !!(alvo.acao || alvo.canal)) {
  if (p.espalhou.includes(alvo.id)) return;
  p.espalhou.push(alvo.id);
  const inteira = indice === 0 || (p.cheia && !p.tiro);
  aplicarPontas(estado, ctx, e, alvo, p, saida, indice, emAcao, inteira ? 1 : ctx.balance.ajustesClasses.arqueiro.precisao.absorvidoPct / 100);
}
