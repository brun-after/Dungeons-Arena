import type { DefAssinatura } from '../cena';
import { arcoDeGolpe, circuloNoChao, clarao, ondaDeChoque, tween } from '../blocos';
import { em } from '../emissoes';

const lasca = em({ textura: 'lasca', quantidade: 3, cor: 0xb4afa5, vidaMs: [120, 220], velocidade: [40, 80], escala: [0.3, 0.1] });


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
} satisfies Record<string, DefAssinatura>;
