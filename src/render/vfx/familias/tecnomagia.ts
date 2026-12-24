// Marco 63 (23/12/2026, D-239): os efeitos do Artífice. A peça de verdade, o cano, a serra, o punho, é modelo em 3D
// (render/cena3d/artifice/); aqui fica o que salta dela: a runa que acende, o estampido, a limalha, o som que se vê e o
// vapor. Uma por runa, porque a tecnomagia só funciona com ela acesa:
// - tec_*: os golpes das peças, dos encaixes e das máquinas;
// - construto_*: o desmonte, a peça que se abre num golpe em volta e vira sucata.

import type { AreaVfx, CenaVfx, DefAssinatura, P } from '../cena';
import { arcoDeGolpe, brotar, circuloNoChao, clarao, feixe, ondaDeChoque, orbitar, relampago, tween } from '../blocos';
import { em, faiscasMetal, poeira } from '../emissoes';
import type { TexturaRica } from '../texturas';

const LATAO = 0xd9a657;
const ACO = 0xdfe6ee;

const limalha = (n: number) => em({ textura: 'faisca', quantidade: n, vidaMs: [160, 340], velocidade: [140, 280], gravidade: 460, escala: [0.42, 0.14], alpha: [1, 0], aditivo: true, raio: 3, cores: [0xffffff, 0xffd890, 0xd9a657], esticar: 1.4 });
const pecinhas = (n: number) => em({ textura: 'engrenagem', quantidade: n, vidaMs: [420, 700], velocidade: [90, 190], direcao: 'cima', abertura: 1.2, gravidade: 620, escala: [0.26, 0.18], alpha: [1, 0.7], raio: 6, cores: [LATAO, 0xb8b2aa, 0xe8c98c], giro: [-9, 9] });
const vapor = (n: number) => em({ textura: 'fumaca2', quantidade: n, vidaMs: [500, 900], velocidade: [20, 60], direcao: 'cima', gravidade: -40, escala: [0.35, 1.05], alpha: [0.5, 0], raio: 10, cor: 0xf0f4f4 });
const cacos = (n: number) => em({ textura: 'caco', quantidade: n, vidaMs: [280, 480], velocidade: [90, 190], direcao: 'cima', abertura: 1.3, gravidade: 460, escala: [0.26, 0.12], alpha: [1, 0.2], raio: 4, cor: null, giro: [-8, 8] });

/** A runa acende onde o golpe nasce ou pega: sobe um palmo e se apaga. */
const acender = (c: CenaVfx, p: P, runa: TexturaRica, cor: number, tamanho = 0.62, ms = 360): void => {
  tween(c, { textura: runa, de: p, para: { x: p.x, y: p.y - 0.35 }, s: [tamanho * 0.7, tamanho], a: [1, 0], cor, ms });
};

/** O desmonte: a runa cresce no chão, o anel passa e as engrenagens voam. */
const desmonte = (runa: TexturaRica) => (c: CenaVfx, a: AreaVfx): void => {
  circuloNoChao(c, () => a.centro, runa, a.cor, 1.7, 460, 0.4);
  ondaDeChoque(c, a.centro, a.cor, a.raio + 0.7, 300, 'choque');
  orbitar(c, () => a.centro, 'engrenagem', LATAO, { n: 5, raio: a.raio * 0.85 + 0.2, ms: 360, voltas: 0.6, tamanho: 0.4 });
};
const SUCATA = [pecinhas(3), limalha(4), poeira(2)];

export const TECNOMAGIA_VFX = {
  // --- Disparo: o estampido do cano e a bala que racha.
  tec_disparo: { familia: 'arcano', corpo: [em({ textura: 'cintilar', quantidade: 1, vidaMs: [70, 110], escala: [0.5, 0.2], alpha: [1, 0], aditivo: true, raio: 1, cor: null })],
    rastro: [em({ textura: 'fumaca1', quantidade: 1, vidaMs: [180, 300], velocidade: [4, 14], escala: [0.16, 0.4], alpha: [0.4, 0], raio: 2, cor: 0xd8dce4 })],
    impacto: [limalha(5), poeira(1)], aoAcertar: (c, a) => {
      if (a.indice === 0 && a.de) acender(c, a.de, 'tec_canhao', a.cor, 0.5, 260);
      ondaDeChoque(c, a.ate, a.cor, 0.7 * a.escala, 220, 'choque', false);
    } },
  // --- Guarda: a placa que bate de frente.
  tec_guarda: { familia: 'fisico', impacto: [faiscasMetal(4)], naArea: (c, a) => { acender(c, a.origem, 'tec_barreira', a.cor, 0.8); },
    aoAcertar: (c, a) => { tween(c, { textura: 'hexagono', de: a.ate, s: [0.4, 0.85], a: [0.95, 0], cor: a.cor, ms: 240 }); },
    emSi: (c, e) => { acender(c, e.pos, 'tec_barreira', e.cor, 0.8); circuloNoChao(c, () => e.pos, 'hexagono', e.cor, 1.5, 420, 0.3); } },
  // --- Ruído: o som que se vê, em ondas que se quebram.
  tec_ruido: { familia: 'raio', impacto: [limalha(2)], naArea: (c, a) => {
      acender(c, a.origem, 'tec_bobina', a.cor, 0.7);
      for (const i of [0, 1, 2]) circuloNoChao(c, () => a.centro, 'onda_som', a.cor, (a.raio + 0.5) * (0.6 + i * 0.35), 260 + i * 120, 0.15);
    }, aoAcertar: (c, a) => {
      tween(c, { textura: 'onda_som', de: a.ate, s: [0.3, 0.9], a: [1, 0], cor: a.cor, ms: 260 });
      if (a.de && a.indice < 3) relampago(c, () => a.de, () => a.ate, a.cor, 150, 0.45);
    } },
  // --- Sopro: o vapor do fole.
  tec_sopro: { familia: 'luz', impacto: [vapor(3)], naArea: (c, a) => { acender(c, a.origem, 'tec_fole', a.cor, 0.7, 460); circuloNoChao(c, () => a.centro, 'fumaca3', 0xf0f6f2, a.raio + 1, 520, 0.4); },
    aoAcertar: (c, a) => { brotar(c, a.ate, 'cintilar', a.cor, 0.7, 420, true); },
    emSi: (c, e) => { acender(c, e.pos, 'tec_fole', e.cor, 0.7, 460); } },
  // --- Impacto: o punho que chega com o peso inteiro.
  tec_impacto: { familia: 'terra', impacto: [faiscasMetal(4), poeira(3)], naArea: (c, a) => { if (a.tipoArea !== 'unico') { ondaDeChoque(c, a.centro, a.cor, a.raio + 0.6, 300, 'choque'); c.marca('rachadura', a.centro.x, a.centro.y, 0x4a4038, 0.8 + a.raio * 0.35, 900); } },
    aoAcertar: (c, a) => {
      if (a.indice === 0 && a.de) acender(c, a.de, 'tec_braco', a.cor, 0.6, 280);
      clarao(c, a.ate, a.cor, 1.1 * a.escala, 130);
      ondaDeChoque(c, a.ate, ACO, 0.8 * a.escala, 210, 'choque', false);
    } },
  // --- Corte: os dentes que passam.
  tec_corte: { familia: 'fisico', impacto: [limalha(4)], aoAcertar: (c, a) => {
      arcoDeGolpe(c, a.de, a.ate, a.cor, 0.6 * a.escala, a.indice % 2 ? 1 : -1, 150);
      if (a.indice === 0) tween(c, { textura: 'tec_serra', de: a.ate, s: [0.55, 0.45], a: [0.9, 0], rot: [0, 3.2], cor: a.cor, ms: 220 });
    } },
  // --- Foco: a luz que sai mais forte do outro lado.
  tec_foco: { familia: 'arcano', impacto: [cacos(2), limalha(2)], aoAcertar: (c, a) => {
      if (a.de) feixe(c, a.de, a.ate, a.cor, 0.55 * a.escala, 170);
      if (a.indice === 0 && a.de) acender(c, a.de, 'tec_lente', a.cor, 0.6, 280);
      clarao(c, a.ate, a.cor, 0.9 * a.escala, 130);
    }, emSi: (c, e) => { acender(c, e.pos, 'tec_lente', e.cor, 0.7); } },

  // --- O desmonte de cada peça.
  construto_canhao: { familia: 'arcano', impacto: SUCATA, naArea: desmonte('tec_canhao'), camera: 'leve' },
  construto_barreira: { familia: 'fisico', impacto: SUCATA, naArea: desmonte('tec_barreira'), camera: 'leve' },
  construto_bobina: { familia: 'raio', impacto: SUCATA, naArea: desmonte('tec_bobina'), camera: 'leve' },
  construto_fole: { familia: 'luz', impacto: [...SUCATA, vapor(3)], naArea: desmonte('tec_fole'), camera: 'leve' },
  construto_braco: { familia: 'terra', impacto: SUCATA, naArea: desmonte('tec_braco'), camera: 'leve' },
  construto_serra: { familia: 'fisico', impacto: SUCATA, naArea: desmonte('tec_serra'), camera: 'leve' },
  construto_lente: { familia: 'arcano', impacto: [...SUCATA, cacos(3)], naArea: desmonte('tec_lente'), camera: 'leve' },

  // --- As Obras-primas: a máquina é o espetáculo; do inimigo salta limalha.
  ult_tecnoartifice: { familia: 'fisico', impacto: [limalha(6), pecinhas(2)] },
} satisfies Record<string, DefAssinatura>;
