// D-173 (14/11/2026): liga os gestos (reações, ressonâncias e combos de papel e assinados) aos eventos da simulação.
// A reação vem no `impacto` (a lista `sinergias`); a ressonância, no evento `ressonancia`; o combo, no `comboFeito`
// (os 35 combos antigos seguem com o desenho deles, em render/combos-taticos.ts). Só desenho.

import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import interacoes from '../../data/interacoes.json';
import ressonancias from '../../data/ressonancias.json';
import type { PontoVisual } from '../../entities/entidade';
import type { DiretorVfx } from './diretor';
import { CORES, lancar, type Gesto } from './gestos-base';
import { gestoDoCirculo } from './gestos-circulos';
import { gestoDaEmboscada, gestoDaPonteDePrata, gestoDoSolve } from './gestos-movimento-alquimista';
import { GESTOS_DOS_COMBOS } from './gestos-combos';
import { GESTOS_DOS_ELOS } from './gestos-oficios';
import { GESTOS_DAS_REACOES } from './gestos-reacoes';
import { GESTOS_DAS_RESSONANCIAS } from './gestos-ressonancias';

const cor = (elemento: string | null | undefined): number => (elemento && elemento in CORES ? CORES[elemento as keyof typeof CORES] : 0xffffff);
const COR_DA_REACAO = new Map(interacoes.sinergias.map((s) => [s.id, cor(s.elemento)]));
const COR_DA_RESSONANCIA = new Map(ressonancias.ressonancias.map((r) => [r.id, cor(r.elemento)]));
const COR_DO_COMBO = 0xffe070;
/** O voo do frasco do Solve et Coagula, em células por segundo (a `velocidade` dele em movimentos.json). */
const VELOCIDADE_DO_SOLVE = 14;

export function gestoDaReacao(id: string): Gesto | undefined {
  return GESTOS_DAS_REACOES[id];
}
export function gestoDaRessonancia(id: string): Gesto | undefined {
  return GESTOS_DAS_RESSONANCIAS[id];
}
export function gestoDoCombo(id: string): Gesto | undefined {
  return GESTOS_DOS_COMBOS[id];
}

export function ligarGestos(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, pos: (id: string) => PontoVisual | null): void {
  bus.on('investidaNoEscudo', ev => {
    const tinta = ev.elemento ? cor(ev.elemento) : 0xc3e7ff;
    diretor.gesto((c, g) => { lancar(c, g, 'brilho', tinta, 0.8, 130); },
      { de: pos(ev.fonteId), em: { x: ev.x, y: ev.y }, cor: tinta });
  });
  bus.on('orbeDeSelo', ev => {
    const tinta = ev.elemento === 'vento' ? 0xcfe8f2 : cor(ev.elemento);
    diretor.gesto((c, g) => { lancar(c, g, 'brilho', tinta, 1, ev.viagemMs); }, { de: ev.origem, em: { x: ev.x, y: ev.y }, cor: tinta });
  });
  bus.on('pulsoDeSelo', ev => {
    const visual = { terra: 'estaca_de_pedra', fogo: 'bola_de_fogo', gelo: 'estilhaco_de_gelo', raio: 'relampago', sagrado: 'lanca_radiante', cura: 'cura', psiquico: 'agulha_mental', veneno: 'dardo_toxico', trevas: 'golpe_sombrio', vento: 'lufada' } as const;
    diretor.acertar(visual[ev.efeito], { chave: visual[ev.efeito], fonteId: '', alvoId: ev.alvoId, de: ev.origem,
      ate: { x: ev.x, y: ev.y }, cor: cor(ev.efeito === 'cura' ? 'sagrado' : ev.efeito), escala: 1, critico: false, indice: 0 }, undefined, true);
  });
  bus.on('impacto', (ev) => {
    if (ev.sinergias.length === 0 || ev.falha) return;
    const em = pos(ev.alvoId);
    if (!em) return;
    for (const s of ev.sinergias) diretor.gesto(gestoDaReacao(s), { de: pos(ev.fonteId), em, cor: COR_DA_REACAO.get(s) ?? 0xffffff });
  });
  bus.on('ressonancia', (ev) => {
    diretor.gesto(gestoDaRessonancia(ev.ressonancia), { de: pos(ev.id), em: pos(ev.alvoId) ?? { x: ev.x, y: ev.y }, cor: COR_DA_RESSONANCIA.get(ev.ressonancia) ?? 0xffffff });
  });
  bus.on('comboFeito', (ev) => {
    // A assinatura destas três etapas começa no impacto que a simulação agendou.
    if (ev.combo === 'tempestade_de_aco' || ev.combo === 'enxame_arcano' || ev.combo === 'orbita') return;
    const g = gestoDoCombo(ev.combo);
    if (!g) return;
    const em = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : ((ev.alvoId ? pos(ev.alvoId) : null) ?? pos(ev.id));
    if (em) diretor.gesto(g, { de: pos(ev.id), em, cor: COR_DO_COMBO });
  });
  // Marco 60 (05/12/2026, D-215): os círculos do Alquimista (inscrever, o frasco, alimentar, Liberar).
  bus.on('circulo', (ev) => {
    const de = ev.deX !== undefined && ev.deY !== undefined ? { x: ev.deX, y: ev.deY } : pos(ev.donoId);
    diretor.gesto(gestoDoCirculo(ev, pos), { de, em: { x: ev.x, y: ev.y }, cor: 0xffffff });
  });
  // D-215: os movimentos do Alquimista (o teleporte do mesmo tick diz de onde e para onde ele foi).
  const teleportes = new Map<string, { de: { x: number; y: number }; para: { x: number; y: number }; tick: number }>();
  bus.on('deslocado', (ev) => {
    if (ev.origemId === ev.id && ev.causa === 'teleporte') teleportes.set(ev.id, { de: { x: ev.deX, y: ev.deY }, para: { x: ev.paraX, y: ev.paraY }, tick: ev.tick });
  });
  bus.on('movimentoClasse', (ev) => {
    if (ev.fase === 'emboscada') {
      const em = pos(ev.id);
      const alvos = (ev.alvos ?? []).map((id) => pos(id)).filter((p): p is PontoVisual => !!p);
      if (em) diretor.gesto((c) => { gestoDaEmboscada(c, em, 2, ev.elemento ?? null, alvos); }, { de: null, em, cor: 0xffffff });
      return;
    }
    const t = teleportes.get(ev.id);
    teleportes.delete(ev.id);
    if (ev.fase !== 'inicio' || t?.tick !== ev.tick) return;
    if (ev.mov === 'solve_et_coagula') {
      const ms = Math.max(160, (Math.hypot(t.para.x - t.de.x, t.para.y - t.de.y) / VELOCIDADE_DO_SOLVE) * 1000);
      diretor.gesto((c) => { gestoDoSolve(c, t.de, t.para, ms); }, { de: t.de, em: t.para, cor: 0xffffff });
    } else if (ev.mov === 'caminho_de_prata') diretor.gesto((c) => { gestoDaPonteDePrata(c, t.de, t.para); }, { de: t.de, em: t.para, cor: 0xffffff });
  });
  // Marco 58 (29/11/2026, D-212): o elo de forma, no alvo ou no ponto onde fechou.
  bus.on('eloDeForma', (ev) => {
    const g = GESTOS_DOS_ELOS[ev.elo];
    const em = (ev.alvoId ? pos(ev.alvoId) : null) ?? { x: ev.x, y: ev.y };
    if (g) diretor.gesto(g, { de: pos(ev.id), em, cor: COR_DO_COMBO });
  });
}
