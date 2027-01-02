// O Vórtice Espacial, os propulsores e o Remanejar do Artífice.
import { ticksDe } from '../core/tempo';
import { corpoCabe } from '../world/corpo';
import { livreParaDeslocamento, teleportar } from './efeitos-instantaneos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { plantar, tirarPecas } from './artifice/construtos';
import { consertar, ehPlantado } from './artifice/estado';
import type { FerramentasDoMovimento } from './movimento-alquimista';
import type { MovimentoDaClasse, ParametrosMovimento } from './movimentos-dados';

export const TIPOS_DO_ARTIFICE: readonly MovimentoDaClasse['tipo'][] = ['vortice', 'jetpack', 'remanejar'];

/** Os construtos plantados deste Artífice, na ordem em que nasceram. */
export const plantadosDe = (estado: EstadoJogo, dono: Entidade): Entidade[] => estado.entidades.filter((e) => ehPlantado(e) && vivo(e) && e.invocacao?.donoId === dono.id);

export function alternarAltura(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const m = e.movimentoClasse?.modo;
  if (m?.tipo !== 'voo' || !m.jetpack || e.tecno?.maquina) return;
  if (m.jetpack === 'alto' && !corpoCabe(ctx.fase, e.px, e.py, ctx.balance.movimento.raioCorpo)) {
    saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: m.id, fase: 'recusado', motivo: 'pouso' });
    return;
  }
  m.jetpack = m.jetpack === 'alto' ? 'baixo' : 'alto';
  m.trocaAlturaTick = estado.tick;
}

/** O corpo muda de ponto entre as duas espirais. Revalida a chegada se alguém entrou na mira. */
export function atravessarVortice(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const m = e.movimentoClasse?.modo;
  if (!m || m.x === undefined || m.y === undefined || m.ateTick === undefined || estado.tick * 2 < m.desdeTick + m.ateTick) return;
  const { x, y } = e;
  const destino = { x: m.x, y: m.y };
  delete m.x;
  delete m.y;
  if (teleportar(estado, ctx, e, destino)) {
    saida.push({ t: 'deslocado', tick: estado.tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'teleporte', habilidadeId: m.id });
  } else saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: m.id, fase: 'recusado', motivo: 'bloqueado' });
}

export function usarMovimentoDoArtifice(
  estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: MovimentoDaClasse, p: ParametrosMovimento, f: FerramentasDoMovimento, saida: EventoSimulacao[],
): void {
  const tick = estado.tick;
  switch (m.tipo) {
    case 'vortice': {
      const { x, y } = f.destino;
      if ((x === e.x && y === e.y) || !livreParaDeslocamento(estado, ctx, e, x, y)) { f.recusar('bloqueado'); return; }
      if (!f.gastar()) { f.recusar('recarga'); return; }
      e.escalada = null;
      f.iniciar('vortice', { x, y, ateTick: tick + ticksDe(p.duracaoMs) });
      return;
    }
    case 'jetpack': {
      if (!f.gastar()) { f.recusar('recarga'); return; }
      f.iniciar('voo', { jetpack: 'baixo', ateTick: tick + ticksDe(p.duracaoMs) });
      return;
    }
    case 'remanejar': {
      const meus = plantadosDe(estado, e);
      if (meus.length === 0) { f.recusar('sem_construto'); return; }
      if (!f.gastar()) { f.recusar('recarga'); return; }
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      for (const corpo of meus) {
        const de = { ...corpo };
        const pecas = tirarPecas(estado, ctx, corpo, () => true);
        if (p.reparoPct > 0) consertar(pecas, (pecas.reduce((s, q) => s + q.max, 0) * p.reparoPct) / 100);
        const novo = plantar(estado, ctx, e, de, pecas, f.destino, saida);
        if (novo.x !== de.x || novo.y !== de.y) (e.perfuracao ??= {}).aposRemanejar = true;
      }
    }
  }
}
