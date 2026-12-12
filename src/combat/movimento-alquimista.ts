// Os movimentos do Alquimista (marco 60, 05/12/2026, D-215). Separado de movimento-classe.ts (o limite de linhas).
// - Solve et Coagula (05/12/2026): só vai a um círculo próprio. Atira o frasco no círculo, se dissolve e se refaz no
//   centro dele, e o círculo é liberado na chegada. De fora de um círculo, só alcança um a até `coagula.alcanceSemCirculo`
//   células (da borda); de dentro de um, vai a outro círculo seu a qualquer distância.
// - Caminho de Prata: dentro de um círculo com outro no chão, vai a ele na hora e liga os dois (a alimentação se
//   divide por um tempo); fora, desliza no mercúrio e deixa o rio no caminho: os aliados deslizam nele (mais rápidos)
//   e os hostis atolam, enquanto ele durar.
// - Vestir Filo: veste a matéria do chão e some para os seres das outras dimensões (o chefe sente de perto); correr não
//   desfaz, passa por baixo dos corpos; atacar desfaz; sair de propósito embosca com a matéria do chão.
// Puro e determinístico.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import type { ModoDeMovimento } from '../entities/movimento-estado';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { tipoEm } from '../world/fase';
import { fonteDaHabilidade } from './acao';
import { marcoDaMelhoria, melhoria, regrasDosCirculos } from './circulos/nucleo';
import { alimentar, liberar } from './circulos/respostas';
import { circuloProprioEm } from './circulos/sustento';
import { corpoNoCirculo, dentroDoCirculo, type CirculoAlquimico } from './circulos/tipos';
import { resolverHabilidade } from './compilar-habilidade';
import { comecarDeslize } from './deslize';
import { aplicarEfeito } from './efeitos';
import { teleportar } from './efeitos-instantaneos';
import { celulaOcupada, chebyshev } from './geometria';
import { aplicarImpacto } from './golpe';
import type { MovimentoDaClasse, ParametrosMovimento } from './movimentos-dados';
import { construirEfeito } from './registro-efeitos';

export const TIPOS_ALQUIMICOS: readonly MovimentoDaClasse['tipo'][] = ['coagula', 'prata', 'vestir'];

/** O que movimento-classe.ts empresta (gastar a carga, recusar, começar o modo, o ponto mirado e o rumo). */
export interface FerramentasDoMovimento {
  gastar: () => boolean;
  recusar: (motivo: string) => void;
  iniciar: (tipo: ModoDeMovimento['tipo'], extra?: Partial<ModoDeMovimento>) => void;
  destino: Celula;
  /** A célula mirada sem o limite do alcance (o Solve escolhe o círculo por ela). */
  mira: Celula | null;
  rumo: { dx: number; dy: number };
}

export function usarMovimentoAlquimico(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: MovimentoDaClasse, p: ParametrosMovimento, alcance: number, f: FerramentasDoMovimento, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  const r = regrasDosCirculos(ctx);
  const ir = (destino: Celula): boolean => {
    const { x, y } = e;
    if (!teleportar(estado, ctx, e, destino)) return false;
    saida.push({ t: 'deslocado', tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'teleporte' });
    comecarDeslize(ctx, e, tick, 'teleporte', x, y);
    return true;
  };
  switch (m.tipo) {
    case 'coagula': {
      const c = circuloDoSolve(estado, ctx, e, f.mira ?? f.destino);
      if (!c) { f.recusar(estado.circulos?.some((x) => x.donoId === e.id) ? 'circulo_longe' : 'sem_circulo'); return; }
      if (!f.gastar()) { f.recusar('recarga'); return; }
      const de = celulaOcupada(e);
      if (!ir({ x: c.x, y: c.y })) { f.recusar('bloqueado'); return; }
      // Dissolvido no caminho do frasco: nada o fere até se refazer.
      const ms = (Math.hypot(e.x - de.x, e.y - de.y) / Math.max(1, p.velocidade)) * 1000;
      aplicarEfeito(estado, ctx, e, construirEfeito('imune_dano', { duracaoMs: Math.max(100, Math.round(ms)) }), { id: e.id, x: de.x, y: de.y }, null, saida, false);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      // O frasco do Solve alimenta o círculo (o Andarilho, como um frasco direto) e o círculo libera na chegada.
      const peso = marcoDaMelhoria(ctx, e, 'solveAlimenta') > 0 ? r.pesos.direta : r.coagula.alimentaPeso;
      alimentar(estado, ctx, c, { tick, peso, partes: [c.runa ?? 'neutro'], origemId: e.id, direta: true }, saida);
      if (estado.circulos?.includes(c)) liberar(estado, ctx, c, saida);
      return;
    }
    case 'prata': {
      const aqui = circuloProprioEm(estado, e);
      const outro = aqui && estado.circulos?.filter((c) => c.donoId === e.id && c.id !== aqui.id).sort((a, b) => (a.id === aqui.parId ? -1 : b.id === aqui.parId ? 1 : a.id - b.id))[0];
      if (aqui && outro) {
        if (!f.gastar()) { f.recusar('recarga'); return; }
        if (!ir({ x: outro.x, y: outro.y })) { f.recusar('bloqueado'); return; }
        const ate = tick + ticksDe(r.prata.ligadoMs);
        Object.assign(aqui, { ligadoA: outro.id, ligadoAteTick: ate });
        Object.assign(outro, { ligadoA: aqui.id, ligadoAteTick: ate });
        saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
        return;
      }
      if (!f.gastar()) { f.recusar('recarga'); return; }
      f.iniciar('tirolesa', { rumoX: f.rumo.dx, rumoY: f.rumo.dy, restante: alcance, velocidade: p.velocidade, prata: true });
      // O rio de mercúrio fica no caminho (05/12/2026): os aliados deslizam nele e os hostis atolam (processarRiosDePrata).
      const celulas: Celula[] = [];
      for (let k = 0; k <= alcance; k++) {
        const c = { x: Math.round(e.x + f.rumo.dx * k), y: Math.round(e.y + f.rumo.dy * k) };
        if (!celulas.some((x) => x.x === c.x && x.y === c.y)) celulas.push(c);
      }
      e.alquimia = { ...e.alquimia, rio: { celulas, ateTick: tick + ticksDe(r.prata.rastroMs) } };
      banharNoRio(estado, ctx, e, saida);
      return;
    }
    case 'vestir': {
      if (!f.gastar()) { f.recusar('recarga'); return; }
      f.iniciar('vestido', { ateTick: tick + ticksDe(p.duracaoMs + melhoria(ctx, e, 'veuMs')) });
      return;
    }
  }
}

/** Quem está no rio, a cada pulso: o aliado (não o dono, que já desliza) ganha velocidade; o hostil atola. */
function banharNoRio(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, saida: EventoSimulacao[]): void {
  const rio = dono.alquimia?.rio;
  if (!rio) return;
  const p = regrasDosCirculos(ctx).prata;
  const origem = { id: dono.id, x: dono.x, y: dono.y };
  const vistos = new Set<string>([dono.id]);
  for (const c of rio.celulas) {
    for (const h of vizinhosDe(estado, c.x, c.y, 1)) {
      if (vistos.has(h.id) || !vivo(h) || chebyshev(c, celulaOcupada(h)) > 0) continue;
      vistos.add(h.id);
      if (podeAjudar(dono, h, ctx.modo)) aplicarEfeito(estado, ctx, h, construirEfeito('acelerado', { pct: p.aliadosPct, duracaoMs: p.pulsoMs + 100 }), origem, null, saida, false);
      else if (podeFerir(dono, h, ctx.modo)) aplicarEfeito(estado, ctx, h, construirEfeito('atolado', { duracaoMs: p.lentidaoMs, pct: p.lentidaoPct }), origem, null, saida);
    }
  }
}

/** A cada tick: os rios de mercúrio pulsam (a cada `pulsoMs`) e secam no fim. */
export function processarRiosDePrata(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const pulso = Math.max(1, ticksDe(regrasDosCirculos(ctx).prata.pulsoMs));
  for (const e of estado.entidades) {
    const rio = e.alquimia?.rio;
    if (!rio) continue;
    if (rio.ateTick <= estado.tick || !vivo(e)) {
      if (e.alquimia) delete e.alquimia.rio;
      continue;
    }
    if (estado.tick % pulso === 0) banharNoRio(estado, ctx, e, saida);
  }
}

/**
 * O círculo para onde o Solve vai: dos círculos do dono (menos aquele em que ele já está), os que ele alcança (de dentro
 * de um círculo, qualquer um; de fora, até `coagula.alcanceSemCirculo` células da borda); o que tem a mira dentro, ou o
 * mais perto da mira.
 */
export function circuloDoSolve(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, mira: Celula): CirculoAlquimico | undefined {
  const aqui = circuloProprioEm(estado, e);
  const limite = aqui ? Infinity : regrasDosCirculos(ctx).coagula.alcanceSemCirculo;
  const daBorda = (c: CirculoAlquimico): number => Math.max(0, Math.hypot(c.x - e.x, c.y - e.y) - c.raio);
  const longeDaMira = (c: CirculoAlquimico): number => Math.hypot(c.x - mira.x, c.y - mira.y);
  const validos = (estado.circulos ?? []).filter((c) => c.donoId === e.id && c.id !== aqui?.id && daBorda(c) <= limite);
  return validos.find((c) => dentroDoCirculo(c, mira)) ?? [...validos].sort((a, b) => longeDaMira(a) - longeDaMira(b) || a.id - b.id)[0];
}

const vestido = (e: Entidade): boolean => e.movimentoClasse?.modo?.tipo === 'vestido';

/**
 * O Véu esconde do ser de outra dimensão (o monstro sem ficha com `dimensao`): o chefe dela ainda sente de perto. Com o
 * Hermético, os aliados dentro de um círculo de quem está vestido também somem.
 */
export function veuOculta(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade): boolean {
  if (ator.bolsa) return false;
  const preset = ctx.conteudo.presets.get(ator.preset);
  if (!preset?.dimensao) return false;
  const escondido = vestido(alvo) || (!!estado.circulos && estado.circulos.some((c) => {
    if (!corpoNoCirculo(c, alvo)) return false;
    const dono = buscarEntidade(estado, c.donoId);
    return !!dono && dono.id !== alvo.id && vestido(dono) && marcoDaMelhoria(ctx, dono, 'veuAliados') > 0 && podeAjudar(dono, alvo, ctx.modo);
  }));
  if (!escondido) return false;
  return !(preset.chefe && chebyshev(celulaOcupada(ator), celulaOcupada(alvo)) <= regrasDosCirculos(ctx).veu.chefeRaio);
}

/** Saiu do Véu de propósito (ou no fim do tempo): a matéria do chão embosca os hostis em volta. Atacar sai sem ela. */
export function sairDoVeu(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, modo: ModoDeMovimento, saida: EventoSimulacao[]): void {
  if (modo.semBuff || !vivo(e)) return;
  const v = regrasDosCirculos(ctx).veu;
  const elemento = v.porTerreno[tipoEm(ctx.fase, e.x, e.y)] ?? null;
  const base = resolverHabilidade(ctx, e.ataqueBasico);
  if (!base?.formulaDano) return;
  const hab = { ...base, elemento, efeitos: [] };
  const fonte = fonteDaHabilidade(e, ctx, estado.tick, hab);
  const forte = { ...fonte, multDano: fonte.multDano * (1 + v.emboscadaPct / 100) };
  const estadoDoChao = elemento ? ctx.conteudo.elementos.get(elemento)?.estado : undefined;
  const alvos = vizinhosDe(estado, e.x, e.y, v.emboscadaRaio + 1)
    .filter((h) => vivo(h) && h.id !== e.id && chebyshev(celulaOcupada(e), celulaOcupada(h)) <= v.emboscadaRaio && podeFerir(e, h, ctx.modo))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  alvos.forEach((h, indice) => {
    if (estadoDoChao) aplicarEfeito(estado, ctx, h, estadoDoChao, { id: e.id, x: e.x, y: e.y }, null, saida);
    aplicarImpacto(estado, ctx, h, { acaoId: 0, fonte: forte, hab, indice, secundario: indice > 0, mira: celulaOcupada(e) }, saida);
  });
  saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: modo.id, fase: 'emboscada', elemento, alvos: alvos.map((h) => h.id) });
}
