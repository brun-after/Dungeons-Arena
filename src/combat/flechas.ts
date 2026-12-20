import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { resolverHabilidade } from './compilar-habilidade';
import type { FonteDeDano } from './dano';
import type { Elemento } from './elementos';
import { celulaOcupada } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { impactoEmArea } from './impacto-area';
import { miraCheia, temMira } from './mira';
import { pontaDaAfinidade } from './movimento-extras';
import { aplicarPontas } from './flechas-impacto';

export const CARGAS_FLECHA = new Map([
  ['marca_do_cacador', 3], ['flecha_explosiva', 3], ['olho_de_aguia', 2],
  ['flecha_perfurante', 1], ['tiro_em_leque', 1],
]);
export const modificadorDoArqueiro = (e: Entidade, id: string) => temMira(e) && CARGAS_FLECHA.has(id);
export interface PreparoFlecha {
  id: string;
  chave: string;
  acaoId: number;
  restantes: number;
  puxada?: number;
}

export function armarFlecha(estado: EstadoJogo, e: Entidade, h: Habilidade, custoMana: number, custoVida: number, saida: EventoSimulacao[]) {
  const tick = estado.tick, acaoId = novoId(estado);
  (e.flechasProntas ??= []).push({ id: h.id, chave: h.chave, acaoId, restantes: CARGAS_FLECHA.get(h.id) ?? 1,
    ...(e.acao && { puxada: e.acao.acaoId }) });
  saida.push({ t: 'acaoIniciada', tick, atorId: e.id, acaoId, habilidadeId: h.id, chave: h.chave,
    custoMana, custoVida, inicioTick: tick, lancamentoTick: tick, impactoPrevistoTick: tick, alvoId: e.id, alvoX: e.x, alvoY: e.y });
  return true;
}

export function limparPreparo(e: Entidade) {
  if (!e.flechasProntas) return;
  if (e.morto || e.hp <= 0) delete e.flechasProntas;
  else if (e.flechasProntas.some(f => !e.habilidades.includes(f.id))) {
    e.flechasProntas = e.flechasProntas.filter(f => e.habilidades.includes(f.id));
    if (!e.flechasProntas.length) delete e.flechasProntas;
  }
}

export function alcanceDaFlecha(ctx: ContextoSimulacao, e: Entidade, basico: Habilidade, normal: number) {
  if (basico.politicaImpacto !== 'projetil') return normal;
  for (const f of e.flechasProntas ?? []) normal = Math.max(normal, resolverHabilidade(ctx, f.chave)?.alcanceCelulas ?? 0);
  return normal;
}

export interface Ponta {
  id: string;
  chave: string;
  acaoId: number;
  fonte: FonteDeDano;
  raioArea: number;
  alcanceCelulas: number;
  efeitos?: Habilidade['efeitos'];
  elemento?: Elemento;
}

export interface PontaArqueiro extends Celula {
  pontas: Ponta[];
  cheia: boolean;
  travado?: string;
  espalhou: string[];
}

export function elementoDaFlecha(ctx: ContextoSimulacao, e: Entidade, h: Habilidade, tick: number): Elemento {
  const ponta = h.elemento ?? h.runa ?? pontaDaAfinidade(ctx, e, tick);
  return ponta === 'fisico' ? 'raio' : ponta;
}

type UsoFlecha = { hab: Habilidade; fonte: FonteDeDano };

export function prepararPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, prontas: PreparoFlecha[], basicoId: number,
  disparo: FonteDeDano, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[], andando: boolean,
  preparar: (h: Habilidade, id: number, primeira: boolean) => UsoFlecha | undefined) {
  const origem = celulaOcupada(e);
  const ponto = alvo ? celulaOcupada(alvo) : mira;
  const cheia = miraCheia(ctx, e, estado.tick);
  const mistura: PontaArqueiro = { ...origem, cheia, pontas: [], espalhou: [],
    ...(e.alvoTravado && e.alvoSelecionado ? { travado: e.alvoSelecionado } : {}) };
  let leque: (UsoFlecha & { acaoId: number }) | undefined;
  // A ordem das teclas importa para os combos. A resolução física independe da ordem das teclas.
  for (const f of prontas) {
    const original = resolverHabilidade(ctx, f.chave);
    if (!original || !e.habilidades.includes(f.id) || !modificadorDoArqueiro(e, f.id)) continue;
    const primeira = f.restantes === CARGAS_FLECHA.get(f.id);
    const acaoId = primeira ? f.acaoId : novoId(estado);
    const uso = preparar(original, acaoId, primeira);
    if (!uso) continue;
    f.restantes--;
    const { hab, fonte } = uso;
    if (cheia) fonte.d20Minimo = Math.max(fonte.d20Minimo ?? 0, ctx.balance.ajustesClasses.arqueiro.mira.d20Minimo);
    if (hab.id === 'olho_de_aguia' && primeira) {
      if (f.puxada === basicoId) disparo.d20Minimo = 20;
      const propria = { ...hab, efeitos: hab.efeitos.filter(ef => ef.tipo !== 'critico_garantido') };
      aplicarImpacto(estado, ctx, e, { acaoId, fonte, hab: propria, indice: 0 }, saida);
    }
    if (hab.id === 'tiro_em_leque') {
      const passo = Number(andando || e.movimentoClasse?.modo?.id === 'chegada') + Number(cheia);
      leque = { acaoId, fonte, hab: { ...hab, raioArea: hab.raioArea + passo, alcanceCelulas: hab.alcanceCelulas + passo } };
      continue;
    }
    mistura.pontas.push({ id: hab.id, chave: hab.chave, acaoId, fonte,
      raioArea: hab.raioArea, alcanceCelulas: hab.alcanceCelulas,
      ...(hab.efeitosDoCombo && { efeitos: hab.efeitosDoCombo }),
      ...(hab.id === 'olho_de_aguia' && { elemento: elementoDaFlecha(ctx, e, hab, estado.tick) }) });
  }
  e.flechasProntas = prontas.filter(f => f.restantes > 0);
  if (!e.flechasProntas.length) delete e.flechasProntas;
  if (leque) {
    const atingidos = impactoEmArea(estado, ctx, e, leque.hab, { ...leque, mira: ponto }, origem, ponto, saida);
    // A flecha central ainda viaja. Cada lateral leva a mistura inteira uma vez.
    if (mistura.pontas.length) for (const o of atingidos) {
      if (o === alvo && o.hp > 0) continue;
      aplicarPontas(estado, ctx, e, o, mistura, saida);
      mistura.espalhou.push(o.id);
    }
  }
  return mistura.pontas.length ? mistura : undefined;
}

export function impactoDaPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade,
  p: PontaArqueiro, indice: number, saida: EventoSimulacao[], emAcao = !!(alvo.acao || alvo.canal)) {
  if (p.espalhou.includes(alvo.id)) return;
  aplicarPontas(estado, ctx, e, alvo, p, saida, indice, emAcao);
}
