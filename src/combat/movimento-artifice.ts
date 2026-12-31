// Os movimentos do Artífice (marco 63, 23/12/2026, D-239). Separado de movimento-classe.ts (o limite de linhas).
// - Deslize de Engate (Shift): escorrega à frente nos pistões das botas e veste os construtos plantados por onde passa.
// - Monorroda (V): as peças viram uma roda e ele viaja nela; os plantados a até `raio` células vão de carona, dobrados
//   ao lado, e voltam para o chão onde a viagem acaba.
// - Remanejar (X): os plantados, onde estiverem no alcance, voam à mira e se encaixam ali.
// Nenhum deles causa dano. Puro e determinístico.

import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { derrubarParede, plantar, tirarPecas, vestirPlantado } from './artifice/construtos';
import { consertar, ehPlantado, regrasDe } from './artifice/estado';
import { comecarDeslize } from './deslize';
import { avancar } from './efeitos-instantaneos';
import type { FerramentasDoMovimento } from './movimento-alquimista';
import type { MovimentoDaClasse, ParametrosMovimento } from './movimentos-dados';

export const TIPOS_DO_ARTIFICE: readonly MovimentoDaClasse['tipo'][] = ['engate', 'monorroda', 'remanejar'];

/** Os construtos plantados deste Artífice, na ordem em que nasceram. */
export const plantadosDe = (estado: EstadoJogo, dono: Entidade): Entidade[] => estado.entidades.filter((e) => ehPlantado(e) && vivo(e) && e.invocacao?.donoId === dono.id);

/** A distância do corpo à linha que o deslize percorreu. */
function longeDaLinha(e: Entidade, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const vx = b.x - a.x, vy = b.y - a.y;
  const n2 = vx * vx + vy * vy || 1;
  const k = Math.max(0, Math.min(1, ((e.px - a.x) * vx + (e.py - a.y) * vy) / n2));
  return Math.hypot(e.px - a.x - vx * k, e.py - a.y - vy * k);
}

export function usarMovimentoDoArtifice(
  estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: MovimentoDaClasse, p: ParametrosMovimento, alcance: number, duracaoTicks: number, f: FerramentasDoMovimento, saida: EventoSimulacao[],
): void {
  const tick = estado.tick;
  switch (m.tipo) {
    case 'engate': {
      if (!f.gastar()) { f.recusar('recarga'); return; }
      const de = { x: e.px, y: e.py };
      const { x, y } = e;
      if (!avancar(estado, ctx, e, f.destino, alcance)) { f.recusar('bloqueado'); return; }
      saida.push({ t: 'deslocado', tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'avanco' });
      comecarDeslize(ctx, e, tick, 'avanco', x, y);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      const fim = { x: e.px, y: e.py };
      for (const corpo of plantadosDe(estado, e)) if (longeDaLinha(corpo, de, fim) <= regrasDe(ctx).aliadoRaio / 2) vestirPlantado(estado, ctx, e, corpo, saida);
      return;
    }
    case 'monorroda': {
      if (!f.gastar()) { f.recusar('recarga'); return; }
      f.iniciar('marcha', { ateTick: tick + duracaoTicks });
      plantadosDe(estado, e).filter((c) => Math.hypot(c.px - e.px, c.py - e.py) <= p.raio).forEach((c, i) => {
        if (!c.tecno) return;
        c.tecno.carona = i === 0 ? -1 : 1;
        derrubarParede(estado, c.id);
      });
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

/** A roda parou (ou o dono se foi): os construtos de carona voltam ao chão, um de cada lado. */
function desembarcarCarona(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, dono: Entidade | undefined, saida: EventoSimulacao[]): void {
  if (!corpo.tecno) return;
  delete corpo.tecno.carona;
  if (dono) plantar(estado, ctx, dono, dono, tirarPecas(estado, ctx, corpo, () => true), { x: corpo.x, y: corpo.y }, saida);
}

/** Depois de todos andarem: quem está de carona na Monorroda acompanha o Artífice. */
export function levarCarona(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const corpo of estado.entidades.filter((e) => e.tecno?.carona)) {
    const dono = buscarEntidade(estado, corpo.invocacao?.donoId ?? '');
    const modo = dono && vivo(dono) ? dono.movimentoClasse?.modo : undefined;
    if (!dono || modo?.id !== 'monorroda') {
      desembarcarCarona(estado, ctx, corpo, dono, saida);
      continue;
    }
    // Atrás e de lado, dobrado no reboque; sem lugar ali, segue em cima da roda.
    const n = Math.hypot(dono.rumoX, dono.rumoY) || 1;
    const [dx, dy] = [dono.rumoX / n, dono.rumoY / n];
    const lado = (corpo.tecno?.carona ?? 1) * 0.55;
    posicionar(corpo, dono.px - dx * 0.8 - dy * lado, dono.py - dy * 0.8 + dx * lado);
  }
}
