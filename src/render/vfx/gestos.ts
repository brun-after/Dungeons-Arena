// D-173 (14/11/2026): liga os gestos (reações, ressonâncias e combos de papel e assinados) aos eventos da simulação.
// A reação vem no `impacto` (a lista `sinergias`); a ressonância, no evento `ressonancia`; o combo, no `comboFeito`
// (os 35 combos antigos seguem com o desenho deles, em render/combos-taticos.ts). Só desenho.

import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import interacoes from '../../data/interacoes.json';
import ressonancias from '../../data/ressonancias.json';
import type { PontoVisual } from '../../entities/entidade';
import type { DiretorVfx } from './diretor';
import { MAGIAS_DA_FOGUEIRA } from '../../mundo/magias-fogueira';
import { CORES, fechar, estourar, subir, lancar, faiscar, cercar, type Gesto } from './gestos-base';
import { GESTOS_DOS_COMBOS } from './gestos-combos';
import { GESTOS_DOS_ELOS } from './gestos-oficios';
import { GESTOS_DAS_REACOES } from './gestos-reacoes';
import { GESTOS_DAS_RESSONANCIAS } from './gestos-ressonancias';

const cor = (elemento: string | null | undefined): number => (elemento && elemento in CORES ? CORES[elemento as keyof typeof CORES] : 0xffffff);
const COR_DA_REACAO = new Map(interacoes.sinergias.map((s) => [s.id, cor(s.elemento)]));
const COR_DA_RESSONANCIA = new Map(ressonancias.ressonancias.map((r) => [r.id, cor(r.elemento)]));
const COR_DO_COMBO = 0xffe070;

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
  bus.on('ritualAcampamento', ev => {
    const centro = { x: ev.x, y: ev.y };
    const tinta = ev.chama ? MAGIAS_DA_FOGUEIRA[ev.chama].cor : ev.barreira ? cor(ev.barreira) : ev.barreira === null ? 0x90dfff : 0xff9438;
    diretor.gesto((c, g) => {
      const ator = g.de ?? centro;
      fechar(c, ator, 'brilho', tinta, 8, 1.4, 420, .65, () => {
        lancar(c, g, 'brilho', tinta, 1.5, 300, () => {
          if (ev.barreira !== undefined) {
            estourar(c, centro, 'brilho', tinta, 16, ev.raio, 440, .9);
            cercar(c, centro, 'brilho', tinta, 12, ev.raio, .95, 720, true);
          } else {
            subir(c, centro, 'brilho', tinta, 10, 2, 700, .75);
            if (ev.chama === 'atrair') fechar(c, centro, 'brilho', tinta, 12, 3);
            if (ev.chama === 'afastar') estourar(c, centro, 'brilho', tinta, 12, 3);
            if (ev.chama === 'revelar') cercar(c, centro, 'brilho', tinta, 8, 1.5);
            if (ev.chama === 'enfraquecer') faiscar(c, centro, tinta, 7, 1.4, 550);
          }
        });
      });
    }, { de: pos(ev.id), em: centro, cor: tinta }, ev.id);
  });
  bus.on('investidaNoEscudo', ev => {
    const tinta = ev.elemento ? cor(ev.elemento) : 0xc3e7ff;
    diretor.gesto((c, g) => { lancar(c, g, 'brilho', tinta, 0.8, 130, () => { faiscar(c, g.em, tinta, 5, .8, 240); }); },
      { de: pos(ev.fonteId), em: { x: ev.x, y: ev.y }, cor: tinta });
  });
  bus.on('orbeDeSelo', ev => {
    const tinta = ev.elemento === 'vento' ? 0xcfe8f2 : cor(ev.elemento);
    diretor.gesto((c, g) => { cercar(c, ev.origem, 'brilho', tinta, 4, .45, .4, 290, true);
      lancar(c, g, 'brilho', tinta, 1.3, ev.viagemMs, () => { faiscar(c, g.em, tinta, 4, .7, 180); }); }, { de: ev.origem, em: { x: ev.x, y: ev.y }, cor: tinta });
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
    for (const s of ev.sinergias) diretor.gesto(gestoDaReacao(s), { de: pos(ev.fonteId), em, cor: COR_DA_REACAO.get(s) ?? 0xffffff }, ev.fonteId);
  });
  bus.on('ressonancia', (ev) => {
    diretor.gesto(gestoDaRessonancia(ev.ressonancia), { de: pos(ev.id), em: pos(ev.alvoId) ?? { x: ev.x, y: ev.y }, cor: COR_DA_RESSONANCIA.get(ev.ressonancia) ?? 0xffffff }, ev.id);
  });
  // Combos, círculos e movimentos são encenados pelo Grimório.
  // Marco 58 (29/11/2026, D-212): o elo de forma, no alvo ou no ponto onde fechou.
  bus.on('eloDeForma', (ev) => {
    const g = GESTOS_DOS_ELOS[ev.elo];
    const em = (ev.alvoId ? pos(ev.alvoId) : null) ?? { x: ev.x, y: ev.y };
    if (g) diretor.gesto(g, { de: pos(ev.id), em, cor: COR_DO_COMBO }, ev.id);
  });
}
