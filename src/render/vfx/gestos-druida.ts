// Marco 61 (12/12/2026, D-223): o desenho dos 20 combos do Druida (data/combos.json), um por frase, feito à mão como
// os outros (gestos-combos.ts): as asas chegam ao bote do lobo; o urso abraça quem o lobo morde; os corvos cercam o lobo
// e param os projéteis; a bola do tatu rola na lama; as flores ficam no rastro. Só desenho.

import { arcoDeGolpe, brotar, cair, circuloNoChao, clarao, cupula, ondaDeChoque, orbitar, tween } from './blocos';
import { cintilar, poeira } from './emissoes';
import { acima, cercar, chover, CORES as K, emVolta, estourar, fechar, lancar, soltar, subir, type Gesto } from './gestos-base';

const PENA = 0xe8dcc0, PELO = 0xc8b090, CORVO = 0x2b2a36, FOLHA = 0x8fe08f, PLACA = 0xb4a07c, LAMA = 0x5a4a2a;

export const GESTOS_DO_DRUIDA: Readonly<Record<string, Gesto>> = {
  /** Lobisomem alado: as asas se abrem dos dois lados e o bote cai de cima. */
  lobisomem_alado: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'asa', de: { x: g.em.x + lado * 0.9, y: g.em.y - 1.2 }, s: [0.6, 1.2], a: [1, 0], rot: [lado * 0.6, lado * 0.2], cor: PENA, ms: 320 }); cair(c, g.em, 'garra', 0xffffff, { altura: 2, ms: 200, tamanho: 1.2, aditivo: true, aoChegar: () => { clarao(c, g.em, 0xffffff, 1.2); } }); },
  /** Abraço e mordida: os dois braços do urso fecham de lado e as presas descem no meio. */
  abraco_e_mordida: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'arco_golpe', de: { x: g.em.x + lado * 1.2, y: g.em.y }, para: g.em, s: [1.1, 0.7], a: [0.9, 0.2], rot: [lado * 1.57, 0], cor: 0xa88664, ms: 260 }); for (const lado of [-1, 1]) tween(c, { textura: 'garra', de: acima(g.em, lado * 0.5 + 0.4), para: acima(g.em, 0.4), s: [0.8, 0.6], a: [1, 0], rot: [lado * 1.57, lado * 1.57], cor: 0xffffff, aditivo: true, ms: 200, atrasoMs: 220 }); },
  /** Língua de rapina: a língua estica longe e o falcão desce pelo fio dela. */
  lingua_de_rapina: (c, g) => { const de = g.de ?? acima(g.em, 3); tween(c, { textura: 'corte', de, para: g.em, s: [0.3, 0.5], a: [0.9, 0], cor: 0xe07a8a, ms: 220 }); cair(c, g.em, 'pena', PENA, { altura: 3.5, ms: 260, tamanho: 1, inclinacao: 0.5, aoChegar: () => { estourar(c, g.em, 'pena', PENA, 6, 1, 300, 0.4); } }); },
  /** Couraça viva: as placas do tatu voam e fecham no corpo do urso que chega. */
  couraca_viva: (c, g) => { const quem = g.de ?? g.em; fechar(c, quem, 'hexagono', PLACA, 6, 1.6, 360, 0.5, () => { cupula(c, () => quem, 0xd8c8a0, 520, 0.7); }); },
  /** Matilha de penas: os corvos dão a volta no lobo, um escudo de asas pretas. */
  matilha_de_penas: (c, g) => { const quem = g.de ?? g.em; orbitar(c, () => acima(quem, 0.4), 'pena', CORVO, { n: 7, raio: 0.9, ms: 1000, voltas: 1.5, tamanho: 0.5, rastro: 2 }); },
  /** Galhada blindada: a bola rola com a galhada espetada por cima e o escudo acende. */
  galhada_blindada: (c, g) => { lancar(c, g, 'hexagono', PLACA, 1, 260, () => { brotar(c, g.em, 'espinho', 0xc9d9a8, 0.8, 500); cupula(c, () => g.de ?? g.em, 0xc8e0a0, 460, 0.6); }); },
  /** Queda do urso: a sombra cresce e o urso cai de cima, rachando o chão. */
  queda_do_urso: (c, g) => { tween(c, { textura: 'choque', de: g.em, noChao: true, s: [0.4, 1.6], a: [0.2, 0.7], cor: 0x1a1410, ms: 320 }); cair(c, g.em, 'garra', 0xa88664, { altura: 4, ms: 320, tamanho: 1.8, aoChegar: () => { c.marca('rachadura', g.em.x, g.em.y, 0x3a2818, 1.8, 2500); soltar(c, g.em, [poeira(10)], K.terra); c.tremor('leve'); } }); },
  /** Lodo e placa: a bola rola deixando um rastro de lama e quem ela pegou afunda. */
  lodo_e_placa: (c, g) => { const de = g.de ?? g.em; for (let k = 1; k <= 4; k++) c.marca('poca_veneno', de.x + ((g.em.x - de.x) * k) / 4, de.y + ((g.em.y - de.y) * k) / 4, LAMA, 0.7, 2200); chover(c, g.em, 'gota_viva', LAMA, 3, 0.4, 0.5); },
  /** Olhos do bando: os corvos pousam em roda e o olho aceso aponta a presa. */
  olhos_do_bando: (c, g) => { cercar(c, g.em, 'pena', CORVO, 5, 1.1, 0.5, 800); tween(c, { textura: 'olho', de: acima(g.em, 1.4), s: [0.4, 1], sy: [0.05, 0.9], a: [1, 0], cor: 0xffa040, aditivo: true, ms: 700 }); },
  /** Primavera feroz: flores brotam no rastro do lobo, uma atrás da outra. */
  primavera_feroz: (c, g) => { const de = g.de ?? g.em; for (let k = 0; k <= 4; k++) brotar(c, { x: de.x + ((g.em.x - de.x) * k) / 4, y: de.y + ((g.em.y - de.y) * k) / 4 }, 'folha', FOLHA, 0.5, 900, false, k * 90); },
  /** Seiva quente: a seiva sobe pelo corpo do urso, verde e depois âmbar. */
  seiva_quente: (c, g) => { const quem = g.de ?? g.em; subir(c, quem, 'gota_viva', 0x9fdb86, 4, 1.3, 700, 0.4); subir(c, quem, 'brasa', 0xffb060, 3, 1.6, 800, 0.4); },
  /** Faro alto: o uivo abre em anel e leva folhas aos aliados em volta. */
  faro_alto: (c, g) => { const quem = g.de ?? g.em; ondaDeChoque(c, quem, 0xd8c0a0, 2.4, 480, 'onda_som', false); for (const p of emVolta(quem, 1.8, 4, 0.3)) tween(c, { textura: 'folha', de: quem, para: p, s: [0.4, 0.5], a: [1, 0.3], cor: FOLHA, ms: 420, subir: -10 }); },
  /** Toca armada: a língua puxa para o buraco da armadilha e a terra fecha por cima. */
  toca_armada: (c, g) => { fechar(c, g.em, 'corte', 0xe07a8a, 4, 1.8, 360, 0.4, () => { c.marca('rachadura', g.em.x, g.em.y, 0x3a2818, 1.2, 2200); soltar(c, g.em, [poeira(6)], K.terra); }); },
  /** Presa presa: as mandíbulas do lobo fecham por cima das correntes. */
  presa_presa: (c, g) => { tween(c, { textura: 'elo', de: g.em, noChao: true, s: [0.9, 0.5], a: [0.9, 0], cor: 0xb09070, ms: 520 }); for (const lado of [-1, 1]) tween(c, { textura: 'garra', de: acima(g.em, lado * 0.6 + 0.3), para: acima(g.em, 0.3), s: [1, 0.8], a: [1, 0], rot: [lado * 1.57, lado * 1.57], cor: 0xffffff, aditivo: true, ms: 200 }); },
  /** Rugido longo: o grito sai em três anéis largos, cada um maior que o outro. */
  rugido_longo: (c, g) => { const quem = g.de ?? g.em; for (const [i, r] of [1.4, 2.2, 3].entries()) ondaDeChoque(c, quem, 0xc8a070, r, 420 + i * 80, 'onda_som', false); c.tremor('leve'); },
  /** Placas e escudo: a bola se abre num leque de placas que viram escudo. */
  placas_e_escudo: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 0.8, 4, 0.4)) brotar(c, p, 'hexagono', PLACA, 0.55, 600, true); cupula(c, () => quem, 0xd8c8a0, 480, 0.6); },
  /** Corvos no rastro: um corvo segue o projétil e bica quem ele acertou. */
  corvos_no_rastro: (c, g) => { const de = g.de ?? acima(g.em, 2); tween(c, { textura: 'pena', de, para: acima(g.em, 0.4), s: [0.6, 0.5], a: [1, 0.4], rot: [0.4, 0.4], cor: CORVO, ms: 300 }); tween(c, { textura: 'mira_alvo', de: acima(g.em, 0.4), s: [1.1, 0.6], a: [0.8, 0], cor: 0xffa040, aditivo: true, ms: 420, atrasoMs: 280 }); },
  /** Bando na nova: a nova estoura no meio do bando e espalha penas negras. */
  bando_na_nova: (c, g) => { ondaDeChoque(c, g.em, 0x6c6880, 2, 380); estourar(c, g.em, 'pena', CORVO, 10, 1.8, 420, 0.5); },
  /** Galhada no campo: a galhada risca o chão e o campo nasce em círculo de folhas. */
  galhada_no_campo: (c, g) => { if (g.de) arcoDeGolpe(c, g.de, g.em, 0xc9d9a8, 1.1); circuloNoChao(c, () => g.em, 'folha', FOLHA, 2.4, 800, 0.8); soltar(c, g.em, [cintilar(6)], K.vida); },
  /** Brejo na prisão: o chão vira brejo sob a prisão e as raízes saem da lama. */
  brejo_na_prisao: (c, g) => { c.marca('poca_veneno', g.em.x, g.em.y, LAMA, 2.2, 2600); cercar(c, g.em, 'espinho', 0x6b5a3a, 5, 1.2, 0.6, 800); chover(c, g.em, 'gota_viva', PELO, 2, 0.6, 0.4); },
};
