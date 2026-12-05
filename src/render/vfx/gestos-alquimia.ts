// Marco 60 (05/12/2026, D-215): o desenho dos 20 combos do Alquimista (data/combos-papel.json). Cada um desenha a
// frase do combo, feito à mão, com o círculo de transmutação no centro: os Cacos no chão espalham os cacos sobre a
// pedra que nasce; o Peso invertido vira o círculo de cabeça para baixo; o Recuo em par risca o fio de prata entre
// onde se estava e o par novo. Só desenho.

import { cair, circuloNoChao, clarao, cupula, ondaDeChoque, orbitar, tween } from './blocos';
import { cintilar, nevoa, poeira } from './emissoes';
import { acima, chover, CORES as K, emVolta, estourar, fechar, soltar, subir, type Gesto } from './gestos-base';
import { elastica } from './pincel';

const MERCURIO = 0xc8d4e0;
const LATAO = 0xd8b060;
const VIDRO = 0x9ccc65;

export const GESTOS_DA_ALQUIMIA: Readonly<Record<string, Gesto>> = {
  // ===================== Entre os círculos.
  /** Cacos no chão: os cacos da refração caem sobre o círculo e viram pedra. */
  cacos_no_chao: (c, g) => { circuloNoChao(c, () => g.em, 'circulo_alquimico', K.terra, 2.6, 800, 0.6); chover(c, g.em, 'caco', 0xe0f0ff, 6, 1.1, 0.5, (p) => { soltar(c, p, [poeira(3)], K.terra); }); },
  /** Estátua estilhaçada: a pedra racha e solta os cacos para fora. */
  estatua_estilhacada: (c, g) => { c.marca('rachadura', g.em.x, g.em.y, 0x6a5a48, 1.2, 1600); estourar(c, acima(g.em, 0.4), 'caco', 0xe0f0ff, 9, 1.5, 360, 0.45); },
  /** Carga dividida: a carga guardada se parte em fatias que giram e saem. */
  carga_dividida: (c, g) => { orbitar(c, () => g.em, 'fatia_aro', LATAO, { n: 3, raio: 0.9, ms: 600, voltas: 1, tamanho: 0.9, aditivo: true }); estourar(c, g.em, 'caco', 0xffe8a0, 6, 1.2, 320, 0.4); },
  /** Peso invertido: o círculo gira ao contrário e afunda. */
  peso_invertido: (c, g) => { circuloNoChao(c, () => g.em, 'circulo_alquimico', K.trevas, 2.4, 700, -2); tween(c, { textura: 'circulo_alquimico', de: acima(g.em, 1.2), para: g.em, s: [1.4, 0.6], a: [0.8, 0], cor: K.trevas, aditivo: true, ms: 520 }); },
  /** Espelho do outro lado: a parede de mercúrio abre larga a partir do par. */
  espelho_do_outro_lado: (c, g) => { if (g.de) tween(c, { textura: 'cintilar', de: g.de, para: g.em, s: [0.5, 0.8], a: [1, 0.5], cor: MERCURIO, aditivo: true, ms: 360 }); ondaDeChoque(c, g.em, MERCURIO, 1.8, 480); },
  /** Reflexo que cura: o brilho do espelho vira folhas verdes sobre os aliados. */
  reflexo_que_cura: (c, g) => { cupula(c, () => g.em, MERCURIO, 620, 0.9); subir(c, g.em, 'folha', K.vida, 5, 1.3, 760, 0.5); },
  /** Natureza pesada: o vidro com a natureza nova cai e prende o círculo. */
  natureza_pesada: (c, g) => { cair(c, g.em, 'frasco', VIDRO, { altura: 5, ms: 320, tamanho: 0.9, aoChegar: () => { estourar(c, g.em, 'caco', VIDRO, 6, 1, 300, 0.4); } }); },
  /** Troca de natureza: dois círculos trocam de cor, um dentro do outro. */
  troca_de_natureza: (c, g) => { circuloNoChao(c, () => g.em, 'circulo_alquimico', K.veneno, 2.4, 760, 1.4); circuloNoChao(c, () => g.em, 'runa_alquimista', K.fogo, 1.4, 760, -1.4); },
  /** Pedra deslocada: a pedra sobe com quem conjura e vira casca. */
  pedra_deslocada: (c, g) => { const quem = g.de ?? g.em; subir(c, quem, 'caco', K.terra, 5, 1, 600, 0.45, false); cupula(c, () => quem, K.terra, 640, 0.8); },
  /** Vidro de outra natureza: o espelho nasce com a cor trocada e brilha. */
  vidro_de_outra_natureza: (c, g) => { tween(c, { textura: 'feixe', de: acima(g.em, 0.6), s: [1.8, 1.8], sy: [0.25, 0.4], a: [0, 1], cor: K.psiquico, aditivo: true, ms: 420, curva: elastica }); clarao(c, acima(g.em, 0.6), MERCURIO, 1.4); },
  // ===================== De ofício (uma skill comum antes).
  /** Chuva nos cacos: a chuva molha o chão e o círculo abre. */
  chuva_nos_cacos: (c, g) => { chover(c, g.em, 'gota_viva', K.veneno, 6, 1.3, 0.4); circuloNoChao(c, () => g.em, 'circulo_alquimico', K.veneno, 2.8, 760, 0.8); },
  /** Prisão de pedra: os elos da prisão endurecem em pedra. */
  prisao_de_pedra: (c, g) => { fechar(c, acima(g.em, 0.4), 'elo', K.terra, 6, 1.1, 380, 0.5, () => { soltar(c, g.em, [poeira(6)], K.terra); }); },
  /** Escudo invertido: o escudo vira do avesso e passa para os aliados. */
  escudo_invertido: (c, g) => { for (const p of emVolta(g.em, 1.2, 4)) tween(c, { textura: 'hexagono', de: g.em, para: p, s: [0.6, 0.9], a: [1, 0.3], cor: K.sagrado, aditivo: true, ms: 420 }); },
  /** Maldição da natureza: a marca da maldição desce para o círculo. */
  maldicao_da_natureza: (c, g) => { tween(c, { textura: 'runa_alquimista', de: acima(g.em, 1.4), para: g.em, s: [0.8, 1.3], a: [1, 0.4], cor: K.trevas, aditivo: true, ms: 460 }); soltar(c, g.em, [nevoa(5)], K.trevas); },
  /** Recuo em par: o fio de prata entre onde se estava e o par novo. */
  recuo_em_par: (c, g) => { const de = g.de ?? acima(g.em, 1.5); for (let k = 0; k <= 5; k++) tween(c, { textura: 'cintilar', de: { x: de.x + ((g.em.x - de.x) * k) / 5, y: de.y + ((g.em.y - de.y) * k) / 5 }, s: [0.4, 0.2], a: [1, 0], cor: MERCURIO, aditivo: true, ms: 520, atrasoMs: k * 50 }); },
  // ===================== De ofício (o círculo antes).
  /** Explosão condensada: a carga guardada sobe do círculo e estoura junto. */
  explosao_condensada: (c, g) => { tween(c, { textura: 'circulo_alquimico', de: g.em, s: [0.6, 2], a: [1, 0], cor: LATAO, aditivo: true, ms: 380 }); clarao(c, acima(g.em, 0.3), K.fogo, 1.8); },
  /** Muro espelhado: o muro ganha a pele de mercúrio. */
  muro_espelhado: (c, g) => { tween(c, { textura: 'feixe', de: acima(g.em, 0.5), s: [2, 2], sy: [0.3, 0.5], a: [0, 0.9], cor: MERCURIO, aditivo: true, ms: 460, curva: elastica }); soltar(c, g.em, [cintilar(6)], MERCURIO); },
  /** Cura invertida: o círculo da inversão abre e a cura sai mais larga. */
  cura_invertida: (c, g) => { circuloNoChao(c, () => g.em, 'circulo_alquimico', K.vida, 3, 820, -0.8); subir(c, g.em, 'folha', K.vida, 6, 1.4, 760, 0.45); },
  /** Projétil refratado: o projétil se parte em cacos que saltam. */
  projetil_refratado: (c, g) => { estourar(c, g.em, 'caco', 0xe0f0ff, 7, 1.6, 300, 0.4); clarao(c, g.em, 0xe0f0ff, 1); },
  /** Campo de pedra: o campo nasce sobre a pedra, com as rachaduras. */
  campo_de_pedra: (c, g) => { c.marca('rachadura', g.em.x, g.em.y, 0x6a5a48, 1.6, 2200); soltar(c, g.em, [poeira(8)], K.terra); },
};
