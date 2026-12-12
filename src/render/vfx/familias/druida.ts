// Marco 61 (12/12/2026, D-223): os efeitos do Druida, feitos à mão por golpe (o efeito segue a narrativa de cada um):
// - a entrada de cada forma (o corpo que muda e o golpe que vem junto): o falcão mergulha em penas, o lobo deixa o
//   risco do bote, o urso racha o chão em volta, o sapo estica a língua, o tatu rola levantando terra, a revoada se
//   abre em corvos e o cervo floresce sob os aliados;
// - os três golpes de cada animal (o básico em forma), as peças doadas (o 3º golpe da quimera) e as garras.

import type { CenaVfx, DefAssinatura, P } from '../cena';
import { arcoDeGolpe, brotar, circuloNoChao, clarao, ondaDeChoque, orbitar, tween } from '../blocos';
import { em, poeira } from '../emissoes';

const penas = (n: number, cor = 0xe2d7c1) => em({ textura: 'pena', quantidade: n, vidaMs: [500, 850], velocidade: [40, 120], gravidade: 40, arrasto: 1.5, escala: [0.4, 0.25], alpha: [1, 0], raio: 6, cor, giro: [-5, 5] });
const penasNegras = (n: number) => penas(n, 0x2b2a36);
const folhas = (n: number) => em({ textura: 'folha', quantidade: n, vidaMs: [700, 1100], velocidade: [20, 70], direcao: 'cima', gravidade: -12, escala: [0.32, 0.2], alpha: [1, 0], raio: 10, cor: 0x7ad07a, giro: [-3, 3] });
const terra = (n: number) => em({ textura: 'rocha', quantidade: n, vidaMs: [400, 650], velocidade: [80, 180], direcao: 'cima', abertura: 1.1, gravidade: 600, escala: [0.24, 0.16], alpha: [1, 0.6], raio: 6, cor: 0x8a7258, giro: [-6, 6] });
const sangue = (n: number) => em({ textura: 'gota_viva', quantidade: n, vidaMs: [300, 480], velocidade: [80, 160], direcao: 'cima', abertura: 1.2, gravidade: 600, escala: [0.18, 0.1], alpha: [1, 0.3], raio: 3, cores: [0xd83040, 0x7a1020], esticar: 0.2 });
const garra = em({ textura: 'garra', quantidade: 1, vidaMs: [90, 140], escala: [0.45, 0.22], cor: 0xe3d2b4 });
const lingua = (c: CenaVfx, de: P | null, ate: P, cor = 0xd06a7a) => {
  if (de) tween(c, { textura: 'feixe', de, para: ate, s: [0.25, 0.18], a: [1, 0], cor, ms: 200 });
  brotar(c, ate, 'gota_viva', 0xa8d07a, 0.5, 220);
};

/** Três riscos paralelos de garra (o rasgo). */
function riscos(c: CenaVfx, p: P, cor: number, lado: 1 | -1 = 1, tamanho = 0.6): void {
  for (const i of [-1, 0, 1]) {
    tween(c, { textura: 'corte', de: { x: p.x + i * 0.12 * lado, y: p.y - 0.25 }, para: { x: p.x + i * 0.12 * lado - 0.18 * lado, y: p.y + 0.25 }, s: [tamanho, tamanho * 0.7], rot: [lado * 0.7, lado * 0.7], a: [1, 0], cor, ms: 160, atrasoMs: (i + 1) * 25 });
  }
}

/** A mordida: duas presas que se fecham. */
function presas(c: CenaVfx, p: P, cor: number): void {
  for (const lado of [-1, 1]) tween(c, { textura: 'espinho', de: { x: p.x + lado * 0.32, y: p.y - 0.13 }, para: p, s: [0.65, 0.28], rot: [lado * 0.9, lado * 0.3], a: [1, 0], cor, ms: 180 });
}

/** A transformação: o anel de raízes e runas que se fecha em quem muda de corpo. */
function mudarDeCorpo(c: CenaVfx, p: P, cor: number): void {
  circuloNoChao(c, () => p, 'circulo_runico', cor, 1.6, 420, 1.5);
  brotar(c, p, 'runa_aventureiro', cor, 0.7, 380, true);
}

export const DRUIDA_VFX = {
  // --- As entradas das formas.
  forma_falcao: { familia: 'falcao', conjuracao: [penas(2)], impacto: [penas(7)], aoAcertar: (c, a) => {
    if (a.de) mudarDeCorpo(c, a.de, 0x7fbde8);
    if (a.de) tween(c, { textura: 'asa', de: { x: a.de.x, y: a.de.y - 1.2 }, para: a.ate, s: [0.8, 1.1], a: [1, 0.2], cor: 0xd8e6f0, ms: 230 });
    ondaDeChoque(c, a.ate, 0xbfd8ea, 0.9, 260, 'choque');
  } },
  forma_lobo: { familia: 'fisico', impacto: [sangue(5), poeira(2)], aoAcertar: (c, a) => {
    if (a.de) mudarDeCorpo(c, a.de, 0xa1887f);
    if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xcbbba8, 0.7, 1, 180);
    presas(c, a.ate, 0xeee2cf);
  } },
  forma_urso: { familia: 'terra', impacto: [terra(5)], naArea: (c, a) => {
    mudarDeCorpo(c, a.origem, 0x6e4b3a);
    ondaDeChoque(c, a.origem, 0xa88664, a.raio + 0.6, 360, 'choque');
    for (const p of a.celulas) c.marca('rachadura', p.x, p.y, 0x7a5a3e, 0.9, 320, true);
  } },
  forma_sapo: { familia: 'veneno', impacto: [poeira(2)], aoAcertar: (c, a) => {
    if (a.de) mudarDeCorpo(c, a.de, 0x6aa84f);
    lingua(c, a.de, a.ate);
    c.marca('poca_veneno', a.ate.x, a.ate.y, 0x6b7b3a, 0.7, 360, true);
  } },
  forma_tatu: { familia: 'terra', impacto: [terra(4)], naArea: (c, a) => {
    mudarDeCorpo(c, a.origem, 0x9c8463);
    const celulas = [...a.celulas].sort((p, q) => Math.hypot(p.x - a.origem.x, p.y - a.origem.y) - Math.hypot(q.x - a.origem.x, q.y - a.origem.y));
    celulas.forEach((p, i) => { tween(c, { textura: 'rachadura', de: p, noChao: true, s: [0.7, 0.9], rot: [0.2, 0], cor: 0x8f7556, ms: 260, atrasoMs: i * 40 }); });
  } },
  forma_revoada: { familia: 'trevas', impacto: [penasNegras(4)], naArea: (c, a) => {
    mudarDeCorpo(c, a.origem, 0x3b3a4a);
    orbitar(c, () => a.origem, 'pena', 0x2b2a36, { n: 9, raio: a.raio * 0.8, ms: 520, voltas: 1 });
  } },
  forma_cervo: { familia: 'luz', impacto: [folhas(4)], naArea: (c, a) => {
    mudarDeCorpo(c, a.origem, 0x7fae6a);
    circuloNoChao(c, () => a.origem, 'folha', 0x8ed07a, a.raio * 1.2, 700, 0.6);
    for (const p of a.celulas) brotar(c, p, 'folha', 0x9fdb86, 0.5, 600, false, 80);
  } },

  // --- Os golpes dos animais.
  fera_falcao_1: { familia: 'falcao', impacto: [penas(2)], aoAcertar: (c, a) => { brotar(c, a.ate, 'espinho', 0xe8dcc6, 0.45, 140); } },
  fera_falcao_2: { familia: 'falcao', impacto: [penas(2)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xe0d2bb, -1, 0.5); } },
  fera_falcao_3: { familia: 'falcao', impacto: [penas(4)], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xc6dceb, 0.6, -1, 160); } },
  fera_lobo_1: { familia: 'fisico', impacto: [garra], aoAcertar: (c, a) => { presas(c, a.ate, 0xeee2cf); } },
  fera_lobo_2: { familia: 'fisico', impacto: [garra], aoAcertar: (c, a) => { riscos(c, a.ate, 0xd8c8b0, 1, 0.6); } },
  fera_lobo_3: { familia: 'fisico', impacto: [sangue(4)], aoAcertar: (c, a) => { presas(c, a.ate, 0xeee2cf); presas(c, { x: a.ate.x + 0.15, y: a.ate.y }, 0xd9c7b2); } },
  fera_urso_1: { familia: 'terra', impacto: [poeira(2)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xc9a982, 1, 0.85); } },
  fera_urso_2: { familia: 'terra', impacto: [poeira(3)], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xb8916b, 0.9, 1, 220); } },
  fera_urso_3: { familia: 'terra', impacto: [terra(4)], aoAcertar: (c, a) => { c.marca('rachadura', a.ate.x, a.ate.y, 0x7a5a3e, 0.8, 280, true); clarao(c, a.ate, 0xd8b78f, 0.9, 120); } },
  fera_sapo_1: { familia: 'veneno', impacto: [], aoAcertar: (c, a) => { lingua(c, a.de, a.ate); } },
  fera_sapo_2: { familia: 'veneno', impacto: [poeira(2)], aoAcertar: (c, a) => { ondaDeChoque(c, a.ate, 0x9fc07a, 0.5, 200, 'choque'); } },
  fera_sapo_3: { familia: 'veneno', impacto: [], aoAcertar: (c, a) => { lingua(c, a.de, a.ate, 0xe07a8a); if (a.de) tween(c, { textura: 'gota_viva', de: a.ate, para: a.de, s: [0.3, 0.2], a: [1, 0], cor: 0xa8d07a, ms: 220 }); } },
  fera_tatu_1: { familia: 'terra', impacto: [terra(2)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xb79b74, 1, 0.5); } },
  fera_tatu_2: { familia: 'terra', impacto: [poeira(2)], aoAcertar: (c, a) => { if (a.de) brotar(c, a.de, 'hexagono', 0xb4a07c, 0.7, 260); } },
  fera_tatu_3: { familia: 'terra', impacto: [terra(4)], aoAcertar: (c, a) => { if (a.de) tween(c, { textura: 'rachadura', de: a.de, para: a.ate, noChao: true, s: [0.6, 0.8], cor: 0x8f7556, ms: 220 }); } },
  fera_revoada_1: { familia: 'trevas', impacto: [penasNegras(3)], aoAcertar: (c, a) => { brotar(c, a.ate, 'espinho', 0x45434f, 0.4, 130); } },
  fera_revoada_2: { familia: 'trevas', impacto: [penasNegras(4)], naArea: (c, a) => { orbitar(c, () => a.origem, 'pena', 0x2b2a36, { n: 6, raio: 0.9, ms: 360, voltas: 1 }); } },
  fera_revoada_3: { familia: 'trevas', impacto: [penasNegras(3)], aoAcertar: (c, a) => { brotar(c, a.ate, 'olho', 0x6c6880, 0.5, 260); } },
  fera_cervo_1: { familia: 'luz', impacto: [folhas(2)], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xc9d9a8, 0.7, 1, 180); } },
  fera_cervo_2: { familia: 'luz', impacto: [poeira(2)], aoAcertar: (c, a) => { ondaDeChoque(c, a.ate, 0xc8b892, 0.5, 200, 'choque'); } },
  fera_cervo_3: { familia: 'luz', impacto: [folhas(4)], aoAcertar: (c, a) => { brotar(c, a.ate, 'folha', 0x9fdb86, 0.6, 400); if (a.de) brotar(c, a.de, 'folha', 0x9fdb86, 0.5, 500, false, 120); } },

  // --- As peças doadas (o 3º golpe da quimera).
  peca_falcao: { familia: 'vento', impacto: [penas(4)], naArea: (c, a) => { tween(c, { textura: 'asa', de: a.origem, para: a.mira, s: [0.9, 1.3], a: [0.9, 0], cor: 0xd8e6f0, ms: 260 }); } },
  peca_lobo: { familia: 'fisico', impacto: [sangue(4)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xb8aa98, -1, 0.7); } },
  peca_urso: { familia: 'terra', impacto: [terra(4)], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xa88664, 1.2, 1, 240); riscos(c, a.ate, 0xc9a982, 1, 0.9); } },
  peca_sapo: { familia: 'veneno', impacto: [], aoAcertar: (c, a) => { lingua(c, a.de, a.ate, 0xe07a8a); } },
  peca_tatu: { familia: 'terra', impacto: [poeira(2)], aoAcertar: (c, a) => { if (a.de) brotar(c, a.de, 'hexagono', 0xb4a07c, 0.8, 320); } },
  peca_revoada: { familia: 'trevas', impacto: [penasNegras(5)], naArea: (c, a) => { orbitar(c, () => a.origem, 'pena', 0x2b2a36, { n: 7, raio: 1, ms: 420, voltas: 1 }); } },
  peca_cervo: { familia: 'luz', impacto: [folhas(3)], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xc9d9a8, 0.8, -1, 200); brotar(c, a.ate, 'folha', 0x9fdb86, 0.5, 400); } },

  // --- As garras (o básico em humano e o 1º golpe da quimera).
  arma_garras_ferro: { familia: 'fisico', impacto: [garra], aoAcertar: (c, a) => { riscos(c, a.ate, 0xd8d2c4, 1, 0.55); } },
  arma_garras_serrilhadas: { familia: 'fisico', impacto: [sangue(4)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xd88a6a, 1, 0.6); } },
  arma_garras_osso: { familia: 'trevas', impacto: [garra], aoAcertar: (c, a) => { riscos(c, a.ate, 0xece4d0, -1, 0.6); } },
  arma_garras_espinho: { familia: 'terra', impacto: [garra], aoAcertar: (c, a) => { riscos(c, a.ate, 0x9fb87a, 1, 0.55); brotar(c, a.ate, 'espinho', 0x7f9f5a, 0.4, 200); } },
  arma_garras_gemeas: { familia: 'raio', impacto: [garra], aoAcertar: (c, a) => { riscos(c, a.ate, 0xbfd8f8, 1, 0.5); riscos(c, a.ate, 0xbfd8f8, -1, 0.5); } },
  arma_garras_raiz: { familia: 'terra', impacto: [folhas(2)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xa8c48a, 1, 0.55); c.marca('rachadura', a.ate.x, a.ate.y, 0x6b7b3a, 0.5, 220, true); } },
  arma_garras_presa: { familia: 'gelo', impacto: [garra], aoAcertar: (c, a) => { presas(c, a.ate, 0xe8f6ff); } },
  arma_garras_pedra: { familia: 'terra', impacto: [terra(3)], aoAcertar: (c, a) => { riscos(c, a.ate, 0xa89a88, 1, 0.8); clarao(c, a.ate, 0xc8b8a0, 0.7, 110); } },
  arma_garras_vento: { familia: 'vento', impacto: [garra], aoAcertar: (c, a) => { if (a.de) arcoDeGolpe(c, a.de, a.ate, 0xd8ecf4, 0.7, 1, 160); riscos(c, a.ate, 0xd8ecf4, 1, 0.5); } },
} satisfies Record<string, DefAssinatura>;
