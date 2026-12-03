import type { AreaVfx, CenaVfx, DefAssinatura, P } from '../cena';
import { arcoDeGolpe, brotar, circuloNoChao, clarao, ondaDeChoque, tween } from '../blocos';
import { em, poeira } from '../emissoes';

const lasca = em({ textura: 'lasca', quantidade: 3, cor: 0xb4afa5, vidaMs: [120, 220], velocidade: [40, 80], escala: [0.3, 0.1] });
const garra = em({ textura: 'garra', quantidade: 1, vidaMs: [80, 130], escala: [0.4, 0.2], cor: 0xdfcbac });

export function mordida(c: CenaVfx, p: P, cor: number): void {
  for (const lado of [-1, 1]) tween(c, { textura: 'espinho', de: { x: p.x + lado * 0.32, y: p.y - 0.13 }, para: p,
    s: [0.65, 0.28], rot: [lado * 0.9, lado * 0.3], a: [1, 0], cor, ms: 180 });
}

function passada(c: CenaVfx, a: AreaVfx, pesada: boolean): void {
  const celulas = [...a.celulas].sort((p, q) =>
    Math.hypot(p.x - a.origem.x, p.y - a.origem.y) - Math.hypot(q.x - a.origem.x, q.y - a.origem.y));
  celulas.forEach((p, i) => {
    tween(c, { textura: pesada ? 'rachadura' : 'garra', de: p, noChao: true, s: pesada ? [0.8, 1.15] : [0.55, 0.7],
      rot: [i % 2 ? 0.18 : -0.18, 0], cor: pesada ? 0xbd9470 : 0xb1c0ae, ms: 250, atrasoMs: i * 32 });
  });
}

export const CLASSES_VFX = {
  cataclismo: { familia: 'arcano', impacto: [], naArea: (c, a) => {
    clarao(c, a.mira, a.cor, 1.7, 140);
    for (const p of a.celulas) c.marca('rachadura', p.x, p.y, a.cor, 0.77, 310, true);
    circuloNoChao(c, () => a.mira, 'runa2', a.cor, 1.5, 240, 0);
  } },
  salva_de_flechas: { familia: 'arqueiro', impacto: [lasca], naArea: (c, a) => {
    for (const p of a.celulas) {
      if ((p.x + p.y) % 2) continue;
      tween(c, { textura: 'flecha', de: p, rot: [2.91, 2.91], s: [.65, .65], a: [.96, 0], cor: 0xd2c09b, noChao: true, ms: 330 });
    }
  } },
  golpe_de_execucao: { familia: 'fisico', impacto: [lasca], aoAcertar: (c, a) => { arcoDeGolpe(c, a.de, a.ate, 0xd8c9b9, 0.7, 1, 120); } },
  tiro_de_supressao: { familia: 'arqueiro', corpo: [em({ textura: 'flecha', quantidade: 1, direcao: 'orientada', vidaMs: [45, 50], escala: [0.85, 0.85], cor: 0xabaeaa })],
    impacto: [lasca], naArea: (c, a) => { ondaDeChoque(c, a.mira, 0xc8d0cb, Math.max(0.65, a.raio), 180, 'choque', false); } },
  mordida_do_lobo: { familia: 'fisico', impacto: [garra], aoAcertar: (c, a) => { mordida(c, a.ate, 0xe5d5bf); } },
  esmagada_do_urso: { familia: 'terra', impacto: [poeira(4)], aoAcertar: (c, a) => {
    brotar(c, a.ate, 'garra', 0xbc9369, 0.8, 180);
    c.marca('rachadura', a.ate.x, a.ate.y, 0x856244, 0.95, 290);
  } },
  rosnar_do_lobo: { familia: 'fisico', impacto: [poeira(1)], naArea: (c, a) => { ondaDeChoque(c, a.origem, 0xb3c6b5, a.raio, 230, 'onda_som', false); } },
  rugido_do_urso: { familia: 'terra', impacto: [poeira(2)], naArea: (c, a) => { ondaDeChoque(c, a.origem, 0xc4a175, a.raio, 380, 'choque', false); } },
  garras_de_captura: { familia: 'falcao', impacto: [garra], aoAcertar: (c, a) => {
    arcoDeGolpe(c, a.de, a.ate, 0xcab699, 0.42, -1, 100);
  } },
  carga_do_lobo: { familia: 'fisico', impacto: [garra], naArea: (c, a) => { passada(c, a, false); } },
  carga_do_urso: { familia: 'terra', impacto: [poeira(2)], naArea: (c, a) => { passada(c, a, true); } },
  chamado_da_matilha: { familia: 'falcao', impacto: [], emSi: (c, a) => { ondaDeChoque(c, a.pos, 0xc4e1ce, 1.1, 320, 'onda_som', false); } },
  instinto_de_sobrevivencia: { familia: 'fisico', impacto: [], emSi: (c, a) => { clarao(c, a.pos, 0xb5d5c2, 0.8, 95); } },
  armadilha_do_explorador: { familia: 'fisico', impacto: [], naArea: (c, a) => { circuloNoChao(c, () => a.mira, 'elo', 0xa79167, 0.85, 140, 0); } },
} satisfies Record<string, DefAssinatura>;
