// O estilo no círculo de conjuração e no golpe da ultimate (marco 59, 05/12/2026, D-214). O estilo mais forte de quem
// lança põe o enfeite do eixo dele no círculo, com a cor de acento do próprio estilo, e mais forte quanto maior a faixa:
// a Artilharia abre um anel tracejado de alcance, a Lâmina rúnica crava pontas em volta, o Ocultismo deixa um eco do
// anel que pulsa atrasado, o Encanto fecha correntes, a Guarda põe raios que saem para os aliados, a Caça trava miras, a
// Horda faz mãos subirem... No golpe, `toqueDoEstilo` repete o gesto no ponto do impacto. Só desenho.

import type { Eixo } from '../../../combat/eixos';
import type { P } from '../cena';
import { clarear, ondaDeChoque, orbitar, relampago, tween, brotar } from '../blocos';
import { sai, type Pincel } from '../pincel';
import type { Geometria } from './circulo';
import { anel, pontosEm, type PalcoUltimate } from './palco';

/** A cor de acento de cada estilo (o eixo diz a forma do enfeite; o estilo, a tinta). */
const ACENTO: Readonly<Record<string, number>> = {
  artilheiro: 0xff9a4a, ocultista: 0xb06ae0, encantador: 0x7ad8ff, guardiao: 0x8fe3b0, lamina_runica: 0xe8eef4,
  carniceiro: 0xd83040, duelista: 0xf4d03f, runico: 0x9ab8ff, comandante: 0xe8c06a, baluarte: 0xb8c0c8,
  atirador: 0xf9e79f, mira_firme: 0xffffff, inabalavel: 0xa0c4a8, cacador: 0xd4ac0d, flecheiro_arcano: 0xc08aff,
  senhor_da_horda: 0x9a7ad8, mestre_de_elite: 0xe0c060, pestilento: 0x7ad04a, pacto_de_sangue: 0xc0203a, ceifador: 0xc8c8d8,
  mestre_de_feras: 0xc39a63, batedor: 0xd8c08a, implacavel: 0xe05a3a, sobrevivente: 0x8fd18f, pergaminhista: 0xa8e0ff,
  prismatico: 0xd8f4ff, hermetico: 0x9ad8a8, artifice: 0xe8b860, condensador: 0xb8a0ff, andarilho_de_prata: 0xd0d8e8,
};

export const acentoDo = (estilo: string | undefined, reserva: number): number => (estilo ? (ACENTO[estilo] ?? reserva) : reserva);

/** O enfeite do estilo mais forte no círculo (desenhado a cada quadro). `alpha` já traz a força do círculo. */
export function enfeitesDoEstilo(pincel: Pincel, g: Geometria, p: PalcoUltimate, ms: number, alpha: number): void {
  const e = p.estilo;
  if (!e || e.faixa <= 0 || alpha <= 0) return;
  const k = Math.min(1, e.faixa / 10);
  const a = alpha * (0.35 + 0.65 * k);
  const cor = acentoDo(e.id, p.clara);
  const n = 3 + Math.round(k * 5);
  const giro = ms * 0.0009;
  switch (e.eixo) {
    case 'area': {
      // O anel tracejado de alcance, um pouco fora do círculo.
      for (let i = 0; i < 24; i++) {
        if (i % 2) continue;
        const q0 = g.em((i / 24) * Math.PI * 2 + giro * 0.3, g.r * (1.25 + 0.15 * k));
        const q1 = g.em(((i + 1) / 24) * Math.PI * 2 + giro * 0.3, g.r * (1.25 + 0.15 * k));
        pincel.esticar('feixe', q0, q1, 3, { alpha: a, cor, aditivo: true });
      }
      break;
    }
    case 'alvos': {
      // Círculos menores satélites, girando.
      for (let i = 0; i < n; i++) {
        const q = g.em((i / n) * Math.PI * 2 + giro * 1.5, g.r * 1.3);
        pincel.desenhar('circulo_runico', q.x, q.y, { sx: 0.5 * g.sx + 0.1, sy: 0.5 * g.sy + 0.1, alpha: a, cor, aditivo: true });
      }
      break;
    }
    case 'perfuracao': {
      // Pontas para fora, como uma coroa de lanças.
      for (let i = 0; i < n + 2; i++) {
        const ang = (i / (n + 2)) * Math.PI * 2 - giro;
        const q = g.em(ang, g.r * 1.12);
        const fora = g.em(ang, g.r * 1.5);
        pincel.desenhar('espinho', q.x, q.y, { sx: 0.5, sy: 0.8, rot: Math.atan2(fora.y - q.y, fora.x - q.x) + Math.PI / 2, alpha: a, cor });
      }
      break;
    }
    case 'eco': {
      // Um segundo anel que pulsa atrasado, como um eco.
      const t = ((ms % 900) / 900);
      const s = ((g.r * 2) / 32) * (1 + 0.35 * sai(t));
      pincel.desenhar('circulo_runico', g.centro.x, g.centro.y, { sx: s * g.sx, sy: s * g.sy, alpha: a * (1 - t), cor, aditivo: true });
      break;
    }
    case 'controle': {
      // Correntes fechando em volta do anel.
      for (let i = 0; i < n * 3; i++) {
        const ang = (i / (n * 3)) * Math.PI * 2 + giro * 0.6;
        const q = g.em(ang, g.r * 1.18);
        pincel.desenhar(i % 2 ? 'elo_lado' : 'elo', q.x, q.y, { sx: 0.45, sy: 0.5, rot: ang + Math.PI / 2, alpha: a, cor });
      }
      break;
    }
    case 'sustento': {
      // Gotas de vida que sobem do anel.
      for (let i = 0; i < n; i++) {
        const fase = ((ms / 1100 + i / n) % 1);
        const q = g.em((i / n) * Math.PI * 2 + giro, g.r * 0.9);
        pincel.desenhar('gota_viva', q.x, q.y - fase * 40, { sx: 0.4, alpha: a * (1 - fase), cor, aditivo: true });
      }
      break;
    }
    case 'grupo': {
      // Raios curtos que saem para fora (para os aliados).
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + giro * 0.4;
        pincel.esticar('feixe', g.em(ang, g.r), g.em(ang, g.r * (1.35 + 0.2 * Math.sin(ms * 0.006 + i))), 5, { alpha: a, cor, aditivo: true });
      }
      break;
    }
    case 'marca': {
      // As miras que travam em volta.
      for (let i = 0; i < Math.max(2, n - 2); i++) {
        const q = g.em((i / Math.max(2, n - 2)) * Math.PI * 2 - giro * 1.2, g.r * 1.25);
        pincel.desenhar('mira_alvo', q.x, q.y, { sx: 0.5, sy: 0.5 * (g.vertical ? 1 : g.sy * 2), rot: ms * 0.003, alpha: a, cor, aditivo: true });
      }
      break;
    }
    case 'invocacao': {
      // Mãos e penas que sobem da borda.
      for (let i = 0; i < n; i++) {
        const fase = ((ms / 1300 + i / n) % 1);
        const q = g.em((i / n) * Math.PI * 2 - giro, g.r * 1.05);
        pincel.desenhar(p.classe === 'aventureiro' ? 'pena' : 'mao_ossea', q.x, q.y - 6 - fase * 16, { sx: 0.5, sy: 0.5 * Math.min(1, fase * 3), alpha: a * (1 - fase * 0.6), cor: p.classe === 'aventureiro' ? cor : 0xece4d0 });
      }
      break;
    }
  }
}

/**
 * O estilo no golpe: no ponto de impacto, o gesto do eixo dele (a onda maior da área, os saltos dos alvos, o eco que
 * volta, as correntes do controle, a luz que sobe do sustento, os escudos do grupo, as miras da marca, a ponta que
 * fura, a mão que sobe). Mais forte quanto maior a faixa.
 */
export function toqueDoEstilo(p: PalcoUltimate, em: P, raio: number, atrasoMs: number): void {
  const e = p.estilo;
  if (!e || e.faixa <= 0) return;
  const c = p.c;
  const k = Math.min(1, e.faixa / 10);
  const cor = acentoDo(e.id, p.clara);
  const ms = atrasoMs;
  const depois = (fn: () => void, extra = 0): void => { c.tocar({ ms: 1, atrasoMs: ms + extra, desenhar: () => false, aoFim: fn }); };
  switch (eixoDo(e.eixo)) {
    case 'area':
      depois(() => { ondaDeChoque(c, em, cor, raio + 1 + k, 520); });
      break;
    case 'alvos':
      depois(() => {
        for (const alvo of pontosEm(em, raio + 2.5, 2 + Math.round(k * 2))) relampago(c, () => em, () => alvo, cor, 240, 0.6);
      });
      break;
    case 'eco':
      depois(() => {
        ondaDeChoque(c, em, cor, raio + 0.5, 420);
        tween(c, { textura: 'clarao', de: em, s: [0.4, 1.6 + k], a: [0.7, 0], cor, aditivo: true, ms: 380 });
      }, 900);
      break;
    case 'controle':
      depois(() => { orbitar(c, () => em, 'elo', cor, { n: 6 + Math.round(k * 4), raio: raio + 0.3, ms: 700, voltas: 0.6, tamanho: 0.6 }); });
      break;
    case 'sustento':
      depois(() => {
        for (const q of anel(em, raio * 0.6, 4 + Math.round(k * 4))) tween(c, { textura: 'gota_viva', de: q, s: [0.5, 0.3], a: [1, 0], cor, aditivo: true, ms: 700, subir: -40 });
      });
      break;
    case 'grupo':
      depois(() => { ondaDeChoque(c, em, clarear(cor, 0.3), raio + 1.5, 600, 'hexagono'); });
      break;
    case 'marca':
      depois(() => {
        for (const q of pontosEm(em, raio, 2 + Math.round(k * 3))) tween(c, { textura: 'mira_alvo', de: q, s: [1.2, 0.5], a: [0, 1], rot: [1, 0], cor, aditivo: true, ms: 420, curva: sai });
      });
      break;
    case 'perfuracao':
      depois(() => {
        for (const q of anel(em, raio * 0.8 + 0.4, 5 + Math.round(k * 3))) brotar(c, q, 'espinho', cor, 0.6 + 0.4 * k, 600);
      });
      break;
    case 'invocacao':
      depois(() => {
        for (const q of pontosEm(em, raio, 2 + Math.round(k * 3))) brotar(c, q, p.classe === 'aventureiro' ? 'garra' : 'mao_ossea', p.classe === 'aventureiro' ? cor : 0xece4d0, 0.7, 800);
      });
      break;
  }
}

const eixoDo = (e: Eixo): Eixo => e;
