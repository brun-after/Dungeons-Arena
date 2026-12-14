// As partículas da transformação elemental do Mago (marco 62, 13/12/2026, D-225): o que sai do corpo tomado pelo
// elemento, por cima do shader (cena3d/transformacao3d.ts) e também na cena 2D. O fogo envolve em chamas altas, o gelo
// solta geada e lascas, o raio estala em arcos, a terra solta poeira e cascalho, o veneno pinga e borbulha, as trevas
// soltam fumaça NEGRA (sem mistura aditiva), a luz irradia. `sobrecarga_cheia` é o anel do aviso; `descarga_*`, o
// estouro em volta de quem descarregou. Dado puro, no formato de presets-particula.ts (que espalha estes no catálogo).

import type { Emissao } from './presets-particula';

export type NomePresetTransformacao =
  | 'trans_fogo' | 'trans_gelo' | 'trans_raio' | 'trans_terra' | 'trans_veneno' | 'trans_trevas' | 'trans_sagrado'
  | 'sobrecarga_cheia' | 'onda_sobrecarga';

const CORPO = { alturaInicial: 22, raio: 12 } as const;

export const PRESETS_TRANSFORMACAO: Readonly<Record<NomePresetTransformacao, readonly Emissao[]>> = {
  trans_fogo: [
    { ...CORPO, textura: 'chama', quantidade: 3, vidaMs: [420, 700], velocidade: [30, 70], direcao: 'cima', gravidade: -90, escala: [1.1, 0.2], alpha: [1, 0], aditivo: true, cor: 0xffd27a, corFinal: 0xc0392b, turbulencia: 40 },
    { ...CORPO, textura: 'ponto', quantidade: 2, vidaMs: [600, 1000], velocidade: [20, 50], direcao: 'cima', gravidade: -40, escala: [0.4, 0.1], alpha: [1, 0], aditivo: true, cor: 0xffb347 },
    { ...CORPO, alturaInicial: 34, textura: 'fumaca', quantidade: 1, vidaMs: [700, 1100], velocidade: [10, 25], direcao: 'cima', gravidade: -15, escala: [0.5, 1.3], alpha: [0.35, 0], aditivo: false, cor: 0x2a2220, arrasto: 0.4 },
  ],
  trans_gelo: [
    { ...CORPO, textura: 'cristal', quantidade: 1, vidaMs: [500, 800], velocidade: [10, 30], direcao: 'livre', gravidade: 40, escala: [0.6, 0.3], alpha: [1, 0], aditivo: true, cor: 0xe8f6ff, corFinal: 0x74b9ff, giro: [-3, 3] },
    { ...CORPO, textura: 'floco', quantidade: 2, vidaMs: [800, 1200], velocidade: [6, 18], direcao: 'baixo', gravidade: 10, escala: [0.45, 0.2], alpha: [0.9, 0], aditivo: true, cor: 0xffffff, giro: [-2, 2] },
    { ...CORPO, alturaInicial: 6, textura: 'fumaca', quantidade: 1, vidaMs: [800, 1200], velocidade: [6, 14], direcao: 'livre', gravidade: 0, escala: [0.6, 1.4], alpha: [0.3, 0], aditivo: false, cor: 0xdff4ff, arrasto: 0.5 },
  ],
  trans_raio: [
    { ...CORPO, textura: 'arco', quantidade: 1, vidaMs: [90, 160], velocidade: [0, 20], direcao: 'livre', gravidade: 0, escala: [0.9, 0.6], alpha: [1, 0], aditivo: true, cor: 0xdbe9ff, giro: [-6, 6] },
    { ...CORPO, textura: 'faisca', quantidade: 3, vidaMs: [140, 260], velocidade: [90, 200], direcao: 'livre', gravidade: 260, escala: [0.7, 0.2], alpha: [1, 0], aditivo: true, cor: 0xfff07a, arrasto: 0.6, esticar: 0.02 },
  ],
  trans_terra: [
    { ...CORPO, alturaInicial: 10, textura: 'lasca', quantidade: 1, vidaMs: [400, 650], velocidade: [20, 60], direcao: 'livre', gravidade: 420, escala: [0.6, 0.4], alpha: [1, 0.2], aditivo: false, cor: 0x8d6e63, giro: [-5, 5] },
    { ...CORPO, alturaInicial: 2, textura: 'fumaca', quantidade: 1, vidaMs: [700, 1000], velocidade: [8, 20], direcao: 'livre', gravidade: -4, escala: [0.5, 1.2], alpha: [0.3, 0], aditivo: false, cor: 0xa1887f, arrasto: 0.5 },
  ],
  trans_veneno: [
    { ...CORPO, textura: 'gota', quantidade: 1, vidaMs: [400, 700], velocidade: [10, 30], direcao: 'baixo', gravidade: 280, escala: [0.6, 0.4], alpha: [1, 0], aditivo: false, cor: 0x58d68d },
    { ...CORPO, textura: 'bolha', quantidade: 1, vidaMs: [600, 900], velocidade: [10, 25], direcao: 'cima', gravidade: -20, escala: [0.3, 0.6], alpha: [0.8, 0], aditivo: false, cor: 0x8ef06a },
  ],
  trans_trevas: [
    // A fumaça negra: escura e sem somar luz, subindo devagar do corpo roxo.
    { ...CORPO, textura: 'fumaca', quantidade: 2, vidaMs: [900, 1400], velocidade: [12, 30], direcao: 'cima', gravidade: -18, escala: [0.6, 1.8], alpha: [0.7, 0], aditivo: false, cor: 0x07030b, arrasto: 0.5, turbulencia: 25 },
    { ...CORPO, textura: 'ponto', quantidade: 1, vidaMs: [400, 700], velocidade: [20, 40], direcao: 'cima', gravidade: 0, escala: [0.35, 0.05], alpha: [0.9, 0], aditivo: true, cor: 0xa56cf0 },
  ],
  trans_sagrado: [
    { ...CORPO, textura: 'brilho', quantidade: 2, vidaMs: [500, 800], velocidade: [30, 60], direcao: 'fora', gravidade: -10, escala: [0.8, 0.1], alpha: [1, 0], aditivo: true, cor: 0xfff3c4 },
    { ...CORPO, textura: 'estrela', quantidade: 1, vidaMs: [500, 800], velocidade: [10, 25], direcao: 'cima', gravidade: 0, escala: [0.5, 0.2], alpha: [1, 0], aditivo: true, cor: 0xffffff, giro: [-2, 2] },
  ],
  // A crista da onda da descarga: um clarão que sobe do chão em cada ponto do contorno.
  onda_sobrecarga: [
    { textura: 'brilho', quantidade: 3, vidaMs: [260, 420], velocidade: [20, 60], direcao: 'cima', gravidade: -30, escala: [1.2, 0.2], alpha: [1, 0], aditivo: true, raio: 6, cor: null },
    { textura: 'faisca', quantidade: 3, vidaMs: [200, 340], velocidade: [80, 160], direcao: 'fora', gravidade: 120, escala: [0.7, 0.2], alpha: [1, 0], aditivo: true, raio: 4, cor: null, arrasto: 0.6 },
  ],
  sobrecarga_cheia: [
    { ...CORPO, alturaInicial: 18, textura: 'brilho', quantidade: 20, vidaMs: [360, 520], velocidade: [80, 120], direcao: 'fora', gravidade: 0, escala: [0.8, 0.2], alpha: [1, 0], aditivo: true, raio: 14, cor: null, forma: 'anel', arrasto: 0.5 },
    { ...CORPO, alturaInicial: 18, textura: 'faisca', quantidade: 10, vidaMs: [200, 360], velocidade: [120, 220], direcao: 'fora', gravidade: 0, escala: [0.8, 0.2], alpha: [1, 0], aditivo: true, cor: null, arrasto: 0.6 },
  ],
};
