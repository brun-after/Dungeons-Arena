// Marco 58 (29/11/2026, D-212): o desenho dos 20 assinados novos e dos 50 combos de ofício (a skill de classe com
// qualquer skill comum de um núcleo), e dos elos de forma. Como em gestos-combos.ts, cada um desenha a frase do combo,
// feito à mão: o Míssil guia acende a mira onde o Cataclismo vai cair; o Cadafalso ergue a forca sobre o preso; o Bote
// fecha a mandíbula do lobo no agarrado. Só desenho.

import { arcoDeGolpe, brotar, cair, circuloNoChao, clarao, cupula, feixe, ondaDeChoque, orbitar, relampago, tween } from './blocos';
import { brasas, cintilar, faiscasMetal, fumacaEscura, nevoa, poeira } from './emissoes';
import { acima, cercar, chover, CORES as K, emVolta, estourar, fechar, lancar, soltar, subir, type Gesto } from './gestos-base';
import { elastica, sai } from './pincel';

export const GESTOS_DOS_OFICIOS: Readonly<Record<string, Gesto>> = {
  // ===================== Mago.
  /** Míssil guia: a mira acende sobre quem o míssil tocou e o céu responde. */
  missil_guia: (c, g) => { tween(c, { textura: 'mira_alvo', de: acima(g.em, 0.3), s: [2, 0.9], a: [0.4, 1], rot: [1.5, 0], cor: 0xc8a0ff, aditivo: true, ms: 460 }); cair(c, g.em, 'cintilar', 0xe0c8ff, { altura: 4, ms: 300, tamanho: 1.2, aditivo: true }); },
  /** Runa encarnada: o círculo troca de cor girando, a runa da encarnação no centro. */
  runa_encarnada: (c, g) => { circuloNoChao(c, () => g.em, 'runa1', K.fogo, 2.2, 800, 1.5); circuloNoChao(c, () => g.em, 'runa2', K.gelo, 1.4, 800, -1.5); },
  /** Orbe faminto: o orbe pula de um atingido ao outro deixando um risco violeta. */
  orbe_faminto: (c, g) => { relampago(c, () => g.de, () => g.em, 0xb070ff, 320, 0.6); estourar(c, g.em, 'cintilar', 0xd0a0ff, 6, 0.8, 300, 0.4); },
  /** Selo da cratera: as runas assentam no fundo da cratera e o chão estala. */
  selo_da_cratera: (c, g) => { c.marca('rachadura', g.em.x, g.em.y, 0x2a1838, 2.4, 3000); circuloNoChao(c, () => g.em, 'runa0', 0xa080ff, 2.6, 1000, 0.4); c.tremor('leve'); },
  /** Rastro arcano: o projétil deixa um rastro de estrelas que o míssil segue. */
  rastro_arcano: (c, g) => { const de = g.de ?? g.em; for (let k = 1; k <= 5; k++) tween(c, { textura: 'cintilar', de: { x: de.x + ((g.em.x - de.x) * k) / 6, y: de.y + ((g.em.y - de.y) * k) / 6 }, s: [0.4, 0.1], a: [1, 0], cor: 0xd8c0ff, aditivo: true, ms: 500, atrasoMs: k * 40 }); },
  /** Condutor: a linha da Descarga fica azul por um instante e o projétil corre por ela. */
  condutor: (c, g) => { if (g.de) feixe(c, g.de, g.em, 0x9fd8ff, 0.35, 420); soltar(c, g.em, [cintilar(6)], K.gelo); },
  /** Alvo imóvel: o preso ganha um alvo no chão, e a sombra do Cataclismo cresce sobre ele. */
  alvo_imovel: (c, g) => { circuloNoChao(c, () => g.em, 'mira_alvo', 0xff8060, 1.8, 700, 0); tween(c, { textura: 'choque', de: g.em, s: [0.4, 1.8], sy: [0.2, 0.9], a: [0, 0.7], cor: 0x200818, ms: 600, noChao: true }); },
  /** Pele elemental: o escudo se veste da cor da encarnação, em hexágonos que fecham. */
  pele_elemental: (c, g) => { const quem = g.de ?? g.em; fechar(c, acima(quem, 0.5), 'hexagono', 0xffb060, 6, 1.1, 420, 0.5, () => { cupula(c, () => quem, 0x9fd8ff, 500, 0.7); }); },
  /** Glifo vivo: o campo brota dentro do círculo rúnico, as runas dos cantos acendem. */
  glifo_vivo: (c, g) => { emVolta(g.em, 1.6, 6, 0).forEach((p, k) => { brotar(c, p, 'runa1', 0xb8a0ff, 0.5, 900, true, k * 50); }); },
  /** Piscar e soltar: o vulto fica para trás e o orbe nasce no lugar dele. */
  piscar_e_soltar: (c, g) => { const quem = g.de ?? g.em; tween(c, { textura: 'alma', de: quem, s: [1, 1.3], a: [0.7, 0], cor: 0xd0b0ff, aditivo: true, ms: 420 }); clarao(c, quem, 0xb070ff, 1.2); },
  /** Condução: o amaldiçoado vira para-raios — dois arcos saem dele para os lados. */
  conducao: (c, g) => { for (const p of emVolta(g.em, 1.6, 2, 0.4)) relampago(c, () => g.em, () => p, 0x9fd8ff, 260, 0.5); },
  /** Estouro do orbe: o orbe incha, treme e estoura em pétalas violeta. */
  estouro_do_orbe: (c, g) => { tween(c, { textura: 'clarao', de: g.em, s: [0.6, 1.6], a: [1, 0], cor: 0xc080ff, aditivo: true, ms: 280, curva: elastica }); estourar(c, g.em, 'folha', 0xd8a0ff, 10, 1.6, 360, 0.5); },
  /** Anel duplo: o anel da nova encontra o do círculo e os dois prendem os pés. */
  anel_duplo: (c, g) => { ondaDeChoque(c, g.em, 0x9fd8ff, 1.8, 340); ondaDeChoque(c, g.em, 0xb8a0ff, 1.1, 340, 'choque', true); cercar(c, g.em, 'elo', 0xc8d8ff, 5, 1, 0.5, 900, true); },
  /** Escombros: a chuva vira pedra — blocos caem tortos e levantam poeira. */
  escombros: (c, g) => { chover(c, g.em, 'rocha', 0x9a8468, 5, 1.2, 0.8, (p) => { soltar(c, p, [poeira(4)], K.terra); }); },

  // ===================== Guerreiro.
  /** Lâmina girante: o giro deixa um anel de brasa no ar. */
  lamina_girante: (c, g) => { orbitar(c, () => g.em, 'lamina', 0xff8040, { n: 3, raio: 1.3, ms: 480, voltas: 1.5, tamanho: 0.9, aditivo: true, tangente: true, rastro: 4 }); soltar(c, g.em, [brasas(12)], K.fogo); },
  /** Desafio aceito: o carrasco ergue a arma e o brado sai dela, em ouro. */
  desafio_aceito: (c, g) => { const quem = g.de ?? g.em; tween(c, { textura: 'lamina', de: acima(quem, 0.9), s: [0.6, 1.4], a: [1, 0], rot: [-1.2, -1.2], cor: 0xe8c06a, aditivo: true, ms: 520 }); ondaDeChoque(c, quem, 0xe8c06a, 2, 420, 'onda_som', false); },
  /** Chão partido: a investida corre pela rachadura, que se acende atrás dela. */
  chao_partido: (c, g) => { c.marca('rachadura', g.em.x, g.em.y, 0x4a2a10, 2.6, 3000, true); lancar(c, g, 'rocha', 0xb89070, 1.2, 220, () => { soltar(c, g.em, [poeira(10)], K.terra); }); },
  /** Pancada final: os que o giro tocou recebem cada um um corte que cai de cima. */
  pancada_final: (c, g) => { emVolta(g.em, 1.2, 4, 0.2).forEach((p, k) => { cair(c, p, 'lamina', 0xffd0a0, { altura: 2.4, ms: 200, tamanho: 0.9, atrasoMs: k * 60, aditivo: true }); }); },
  /** Rodopio: o giro solta a investida, num redemoinho de poeira que vai junto. */
  rodopio: (c, g) => { orbitar(c, () => g.em, 'arco_golpe', 0xe0d0b8, { n: 3, raio: 1.6, ms: 560, voltas: 2, tamanho: 1.1, aditivo: false }); soltar(c, g.em, [poeira(8)], K.terra); },
  /** Dupla carga: duas setas de vento, a segunda mais longa, empurram o alvo. */
  dupla_carga: (c, g) => { if (g.de) for (let k = 0; k < 2; k++) tween(c, { textura: 'arco_golpe', de: g.de, para: g.em, s: [0.7, 1.3 + k * 0.5], a: [0.9, 0], cor: 0xf0f0ff, aditivo: true, ms: 220, atrasoMs: k * 140 }); },
  /** Cadafalso: a forca se ergue sobre o preso e a lâmina desce. */
  cadafalso: (c, g) => { brotar(c, acima(g.em, 0.2), 'feixe', 0x3a2a20, 1.6, 700); cair(c, g.em, 'lamina', 0xd83040, { altura: 3, ms: 220, tamanho: 1.5, atrasoMs: 300, aditivo: true }); },
  /** Coro de guerra: as ondas do grito e do brado se somam e chegam aos aliados. */
  coro_de_guerra: (c, g) => { const quem = g.de ?? g.em; for (let k = 0; k < 2; k++) ondaDeChoque(c, quem, k ? 0xff9a40 : 0xe8c06a, 1.6 + k * 0.8, 360 + k * 120, 'onda_som', false); },
  /** Muralha em marcha: o escudo racha em pedaços que voam para a frente com a investida. */
  muralha_em_marcha: (c, g) => { const quem = g.de ?? g.em; estourar(c, acima(quem, 0.4), 'hexagono', 0xd8e0e8, 6, 0.9, 260, 0.5); lancar(c, g, 'hexagono', 0xffffff, 1.2, 240); },
  /** Brasa contida: a postura acende a brasa, que recolhe para dentro do peito. */
  brasa_contida: (c, g) => { const quem = g.de ?? g.em; fechar(c, acima(quem, 0.6), 'cintilar', 0xff7040, 8, 1.3, 420, 0.4, () => { clarao(c, acima(quem, 0.6), K.fogo, 0.8); }); },
  /** Desabamento: o muro tomba em blocos sobre quem está ao lado. */
  desabamento: (c, g) => { cair(c, g.em, 'rocha', 0x8a7458, { altura: 2, ms: 260, tamanho: 2, inclinacao: 0.8, aoChegar: () => { ondaDeChoque(c, g.em, K.terra, 1.8, 360); c.tremor('forte'); } }); },
  /** Ferida aberta: a maldição entra pelo corte e escorre em gotas escuras. */
  ferida_aberta: (c, g) => { arcoDeGolpe(c, g.de, g.em, K.sangue, 1.2, -1); subir(c, g.em, 'gota_viva', 0x5a0a20, 4, -0.8, 700, 0.4, false); },
  /** Céu que cai: o chão rachado puxa a chuva — riscos verticais finos sobre os derrubados. */
  ceu_que_cai: (c, g) => { emVolta(g.em, 1, 5, 0).forEach((p, k) => { cair(c, p, 'feixe', 0xd8e0ff, { altura: 5, ms: 180, tamanho: 0.5, atrasoMs: k * 30, aditivo: true }); }); },
  /** Turbilhão: o giro vira funil e puxa tudo para o centro antes da nova. */
  turbilhao: (c, g) => { fechar(c, g.em, 'arco_golpe', 0xe8f4ff, 8, 2.2, 460, 0.7, () => { ondaDeChoque(c, g.em, 0xffffff, 2.2, 300); }); },

  // ===================== Arqueiro.
  /** Alvo da chuva: o tiro deixa um anel de flechas cravadas em volta do alvo. */
  alvo_da_chuva: (c, g) => { cercar(c, g.em, 'espinho', 0xd8c8a8, 8, 1.4, 0.6, 1200); },
  /** Silêncio marcado: o selo da marca fecha a boca do alvo, num risco que cruza. */
  silencio_marcado: (c, g) => { for (const rot of [0.8, -0.8]) tween(c, { textura: 'feixe', de: acima(g.em, 0.8), s: [0.9, 0.9], sy: [0.15, 0.15], a: [1, 0], rot: [rot, rot], cor: 0xff6050, aditivo: true, ms: 600 }); },
  /** Rede de aço: as flechas da saraivada esticam fios de geada entre si. */
  rede_de_aco: (c, g) => { const ps = emVolta(g.em, 1.2, 4, 0.3); ps.forEach((p, k) => { const q = ps[(k + 1) % ps.length] ?? p; feixe(c, p, q, 0xc8e8ff, 0.15, 600); }); },
  /** Calmaria: o vento para — penas pousam devagar em volta do arqueiro. */
  calmaria: (c, g) => { const quem = g.de ?? g.em; chover(c, quem, 'pena', 0xe8f4ff, 4, 0.8, 0.5); },
  /** Presa no laço: a mira fecha sobre quem a armadilha prendeu. */
  presa_no_laco: (c, g) => { tween(c, { textura: 'mira_alvo', de: acima(g.em, 0.4), s: [1.6, 0.7], a: [0.6, 1], cor: 0xffd060, aditivo: true, ms: 320 }); fechar(c, g.em, 'elo', 0xa08060, 5, 1, 300, 0.4); },
  /** Campo minado: os dentes da armadilha brotam de novo na área da chuva. */
  campo_minado_de_flechas: (c, g) => { emVolta(g.em, 1.1, 3, 0.5).forEach((p, k) => { brotar(c, p, 'espinho', 0xb0a080, 0.7, 600, false, k * 90); }); },
  /** Sinal: a flecha marcadora deixa um olho sobre o amaldiçoado. */
  sinal: (c, g) => { tween(c, { textura: 'olho', de: acima(g.em, 1.3), s: [0.3, 0.9], sy: [0.05, 0.8], a: [1, 0], cor: 0xffa040, aditivo: true, ms: 800, curva: elastica }); },
  /** Tiro de recuo: o rastro do recuo vira o arco esticado do tiro. */
  tiro_de_recuo: (c, g) => { const quem = g.de ?? g.em; tween(c, { textura: 'arco_golpe', de: quem, s: [1.4, 0.8], a: [1, 0], rot: [1.57, 1.57], cor: 0xe8f4ff, aditivo: true, ms: 300 }); soltar(c, quem, [poeira(5)], K.terra); },
  /** Ricochete: a flecha bate no muro e volta numa faísca. */
  ricochete: (c, g) => { soltar(c, g.em, [faiscasMetal(10)], K.aco); if (g.de) tween(c, { textura: 'lamina', de: g.em, para: g.de, s: [0.6, 0.4], a: [1, 0], cor: 0xffffff, aditivo: true, ms: 220 }); },
  /** Flechas embebidas: as pontas saem do campo pingando veneno. */
  flechas_embebidas: (c, g) => { chover(c, g.em, 'espinho', 0x8fd14f, 5, 1, 0.5, (p) => { soltar(c, p, [nevoa(2)], K.veneno); }); },
  /** Pregado: uma flecha prega o preso no chão, o elo aperta. */
  pregado: (c, g) => { cair(c, g.em, 'espinho', 0xe0d8c8, { altura: 2, ms: 160, tamanho: 1.1, aditivo: false }); fechar(c, g.em, 'algema', 0xc8c0b0, 3, 0.8, 360, 0.5); },
  /** Mira longa: o olho da tempestade estica a linha do feixe para mais longe. */
  mira_longa: (c, g) => { if (g.de) feixe(c, g.de, { x: g.em.x + (g.em.x - g.de.x) * 0.5, y: g.em.y + (g.em.y - g.de.y) * 0.5 }, 0xfff2a0, 0.1, 500); },
  /** Rastro: do marcado, uma pegada brilhante aponta o próximo da cadeia. */
  rastro_de_caca: (c, g) => { brotar(c, g.em, 'garra', 0xffa040, 0.6, 700, true); relampago(c, () => g.em, () => acima(g.em, -1.4), 0xffe070, 240, 0.4); },
  /** Silêncio estrondoso: a explosão sai muda — um anel claro sem som, e o tremor depois. */
  silencio_estrondoso: (c, g) => { ondaDeChoque(c, g.em, 0xf0f0ff, 2, 520, 'choque', false); c.tremor('leve'); },

  // ===================== Necromante.
  /** Alma devolvida: as almas colhidas voltam ao necromante em fios verdes. */
  alma_devolvida: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 2, 3, 0.4)) tween(c, { textura: 'alma', de: p, para: quem, s: [0.6, 0.3], a: [0.9, 0], cor: K.vida, aditivo: true, ms: 520 }); },
  /** Véu de ossos: o véu se rasga em tiras que pousam sobre os mortos. */
  veu_de_ossos: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 1.4, 4, 0)) tween(c, { textura: 'folha', de: acima(quem, 1), para: p, s: [0.7, 0.4], a: [0.9, 0], cor: K.osso, ms: 600 }); },
  /** Ordem explosiva: a caveira corre até o alvo e acende antes de estourar. */
  ordem_explosiva: (c, g) => { lancar(c, g, 'mao_ossea', K.osso, 0.9, 300, () => { estourar(c, g.em, 'cintilar', 0x8fe08f, 8, 1.4, 320, 0.5); }); },
  /** Mortalha cortante: a borda do véu vira foice e alcança longe. */
  mortalha_cortante: (c, g) => { arcoDeGolpe(c, g.de, g.em, 0x7a4fb0, 1.8, 1, 260); soltar(c, g.em, [fumacaEscura(6)], K.trevas); },
  /** Alma marcada: a seta busca o amaldiçoado por um caminho curvo de fumaça. */
  alma_marcada: (c, g) => { tween(c, { textura: 'alma', de: g.de ?? acima(g.em, 2), para: g.em, s: [0.7, 0.5], a: [1, 0.2], cor: 0x9a6ad0, aditivo: true, ms: 360, subir: 20 }); },
  /** Praga colhida: a maldição pula dos puxados em gotas violeta. */
  praga_colhida: (c, g) => { estourar(c, g.em, 'gota_viva', 0x8040a0, 7, 1.6, 420, 0.4); },
  /** Sangue que levanta: o sangue drenado pinga no chão e a mão óssea sobe dele. */
  sangue_que_levanta: (c, g) => { soltar(c, g.em, [fumacaEscura(4)], K.sangue); brotar(c, g.em, 'mao_ossea', K.osso, 1, 800, false, 200); },
  /** Cinza fúnebre: a cinza da explosão assenta e vira o chão do campo. */
  cinza_funebre: (c, g) => { soltar(c, g.em, [nevoa(10), poeira(6)], 0x6a6070); circuloNoChao(c, () => g.em, 'hexagono', 0x5a5060, 2, 1200, 0.2); },
  /** Legião: a ordem corre pelo chão até cada criatura, em linhas verdes. */
  legiao: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 1.8, 5, 0.1)) feixe(c, quem, p, 0x70e0a0, 0.12, 420); },
  /** Ceifa presa: a foice prende o puxado — o cabo fica cravado no chão. */
  ceifa_presa: (c, g) => { tween(c, { textura: 'lamina', de: g.em, s: [1.6, 1.2], a: [1, 0], rot: [0.4, 0.4], cor: 0xa080d0, ms: 700 }); fechar(c, g.em, 'elo', 0x7a4fb0, 4, 1, 300, 0.4); },
  /** Passo fantasma: o recuo some dentro do véu, deixando só os olhos. */
  passo_fantasma: (c, g) => { const quem = g.de ?? g.em; tween(c, { textura: 'olho', de: acima(quem, 0.8), s: [0.6, 0.6], sy: [0.4, 0.05], a: [1, 0], cor: 0xd0c0ff, aditivo: true, ms: 900 }); soltar(c, quem, [fumacaEscura(8)], K.trevas); },
  /** Lamento que chama: a onda do grito desce ao chão e uma cova se abre. */
  lamento_que_chama: (c, g) => { ondaDeChoque(c, g.em, 0x9a90b0, 1.4, 400, 'onda_som', true); c.marca('rachadura', g.em.x, g.em.y, 0x1a1020, 1.2, 2500); },
  /** Alma bebida: o dreno puxa a alma da seta inteira, em espiral. */
  alma_bebida: (c, g) => { const quem = g.de ?? g.em; orbitar(c, () => quem, 'alma', 0x9a6ad0, { n: 2, raio: 0.8, ms: 600, voltas: 1.5, tamanho: 0.5, aditivo: true }); },
  /** Morte anunciada: o sinal da marca cresce em anel antes da explosão. */
  morte_anunciada: (c, g) => { tween(c, { textura: 'choque', de: g.em, s: [0.4, 2.6], sy: [0.2, 1.3], a: [0.9, 0], cor: 0x5a1a40, ms: 520, noChao: true, curva: sai }); },

  // ===================== Aventureiro.
  /** Mergulho no exposto: o falcão desce em parafuso sobre o exposto. */
  mergulho_no_exposto: (c, g) => { cair(c, g.em, 'pena', 0xf0e0c0, { altura: 4.5, ms: 260, tamanho: 1.2, inclinacao: 0.4, aoChegar: () => { estourar(c, g.em, 'pena', 0xf0e0c0, 6, 1, 300, 0.4); } }); },
  /** Isca viva: a armadilha abre a boca bem embaixo do agarrado. */
  isca_viva: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'garra', de: { x: g.em.x + lado * 0.5, y: g.em.y }, para: g.em, s: [0.8, 0.8], a: [1, 0], rot: [lado * 1.2, 0], cor: 0xa08060, ms: 240 }); },
  /** Uivo da matilha: a onda do grito chama pegadas que chegam correndo. */
  uivo_da_matilha: (c, g) => { ondaDeChoque(c, g.em, 0xd8c0a0, 2.2, 480, 'onda_som', false); cercar(c, g.em, 'garra', 0xc8b090, 4, 1.8, 0.5, 700); },
  /** Fuga em bando: as criaturas fecham um escudo de penas e pelos em volta. */
  fuga_em_bando: (c, g) => { const quem = g.de ?? g.em; orbitar(c, () => quem, 'pena', 0xe8dcc0, { n: 6, raio: 1, ms: 900, voltas: 1, tamanho: 0.4 }); },
  /** Fera curada: a folha da cura desce sobre o companheiro e o golpe sai verde. */
  fera_curada: (c, g) => { chover(c, g.em, 'folha', 0x8fe08f, 3, 0.5, 0.6); arcoDeGolpe(c, g.de, g.em, 0x70e0a0, 1.1); },
  /** Olhar atento: o olho do falcão abre sobre o grupo e as folhas giram em volta. */
  olhar_atento: (c, g) => { const quem = g.de ?? g.em; tween(c, { textura: 'olho', de: acima(quem, 1.6), s: [0.4, 1], sy: [0.05, 0.9], a: [1, 0], cor: 0x8fe0c0, aditivo: true, ms: 700 }); orbitar(c, () => quem, 'folha', 0x8fe08f, { n: 3, raio: 1.2, ms: 900, voltas: 1, tamanho: 0.4 }); },
  /** Trilha de caça: uma corda corre de armadilha a armadilha. */
  trilha_de_caca: (c, g) => { if (g.de) feixe(c, g.de, g.em, 0xb09070, 0.1, 900); brotar(c, g.em, 'espinho', 0xa08060, 0.6, 500); },
  /** Bote: a mandíbula do lobo fecha sobre o agarrado. */
  bote: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'garra', de: acima(g.em, lado * 0.6), para: acima(g.em, 0), s: [1, 0.8], a: [1, 0], rot: [lado * 1.57, lado * 1.57], cor: 0xffffff, aditivo: true, ms: 200 }); },
  /** Clamor de cavalgada: a poeira da carga ecoa em ondas de som atrás dela. */
  clamor_de_cavalgada: (c, g) => { soltar(c, g.em, [poeira(10)], K.terra); ondaDeChoque(c, g.em, 0xe8d0a0, 2.4, 440, 'onda_som', false); },
  /** Arreio blindado: hexágonos cobrem o flanco da montaria. */
  arreio_blindado: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 0.7, 3, 0)) brotar(c, p, 'hexagono', 0xc8d8e8, 0.5, 600, true); },
  /** Caça ao ferido: o falcão risca o céu até quem o projétil acertou. */
  caca_ao_ferido: (c, g) => { tween(c, { textura: 'pena', de: acima(g.em, 3), para: acima(g.em, 0.4), s: [0.8, 0.6], a: [1, 0], rot: [0.6, 0.6], cor: 0xf0e0c0, ms: 280 }); tween(c, { textura: 'mira_alvo', de: acima(g.em, 0.4), s: [1.2, 0.6], a: [0.8, 0], cor: 0xffa040, aditivo: true, ms: 420, atrasoMs: 260 }); },
  /** Matilha em roda: a nova sai de cada criatura, em anéis pequenos que se cruzam. */
  matilha_em_roda: (c, g) => { for (const p of emVolta(g.em, 1.3, 3, 0.2)) ondaDeChoque(c, p, 0xd8c0a0, 0.9, 320); },
  /** Faro de sangue: uma trilha de gotas aponta o alvo do companheiro, longe. */
  faro_de_sangue: (c, g) => { const de = g.de ?? g.em; for (let k = 1; k <= 4; k++) tween(c, { textura: 'gota_viva', de: { x: de.x + ((g.em.x - de.x) * k) / 5, y: de.y + ((g.em.y - de.y) * k) / 5 }, s: [0.3, 0.2], a: [1, 0], cor: K.sangue, ms: 800, atrasoMs: k * 70, noChao: true }); },
  /** Chão de toca: o chão afunda onde o companheiro bateu e a terra fica revolvida. */
  chao_de_toca: (c, g) => { c.marca('rachadura', g.em.x, g.em.y, 0x3a2818, 1.4, 2500); soltar(c, g.em, [poeira(8)], K.terra); },
};

/** Os elos de forma (D-212): o que a anterior deixou e a de agora cobrou, e a detonação. */
export const GESTOS_DOS_ELOS: Readonly<Record<string, Gesto>> = {
  /** Chão preparado: o chão tomado acende e sobe junto com a magia. */
  chao_preparado: (c, g) => { circuloNoChao(c, () => g.em, 'runa0', g.cor, 2, 600, 2); subir(c, g.em, 'cintilar', g.cor, 6, 1.6, 600, 0.4); },
  /** Derrubar e cair: o derrubado no chão e a sombra que cresce sobre ele. */
  derrubar_e_cair: (c, g) => { tween(c, { textura: 'choque', de: g.em, s: [1.6, 0.4], sy: [0.8, 0.2], a: [0, 0.8], cor: 0x101018, ms: 420, noChao: true }); },
  /** Preso não desvia: o elo do preso pisca quando o golpe lento chega. */
  preso_nao_desvia: (c, g) => { tween(c, { textura: 'algema', de: acima(g.em, 0.5), s: [0.6, 1.1], a: [1, 0], cor: 0xffe070, aditivo: true, ms: 380 }); },
  /** Fissuras: as trincas dos grãos se abrem todas ao mesmo tempo. */
  fissuras: (c, g) => { estourar(c, g.em, 'estilhaco', 0xffffff, 9, 1.2, 280, 0.4); c.tremor('leve'); },
  /** Exposição herdada: o fio do feixe ainda brilha e o golpe entra por ele. */
  exposicao_herdada: (c, g) => { if (g.de) feixe(c, g.de, g.em, g.cor, 0.2, 260); clarao(c, g.em, g.cor, 1.2); },
  /** Cerco: os círculos que ficaram disparam de novo, em linhas finas até o alvo. */
  cerco: (c, g) => { const de = g.de ?? g.em; for (const p of emVolta(de, 1.2, 4, Math.PI / 4)) feixe(c, acima(p, 0.6), g.em, g.cor, 0.15, 300); },
  /** Órbita carregada: a carga que girou em volta solta faíscas na salva. */
  orbita_carregada: (c, g) => { const de = g.de ?? g.em; orbitar(c, () => de, 'cintilar', g.cor, { n: 4, raio: 0.9, ms: 300, voltas: 1, tamanho: 0.4, aditivo: true }); },
  /** Ida e volta: a vida que voltou sai de novo, em gotas que vão até o alvo. */
  ida_e_volta: (c, g) => { if (g.de) for (let k = 0; k < 3; k++) tween(c, { textura: 'gota_viva', de: g.de, para: g.em, s: [0.4, 0.3], a: [1, 0.3], cor: K.vida, aditivo: true, ms: 300, atrasoMs: k * 60 }); },
  /** Detonação: tudo o que estava preparado sobe em colunas. */
  detonacao: (c, g) => { for (const p of emVolta(g.em, 1.2, 6, 0.2)) brotar(c, p, 'feixe', g.cor, 1, 420, true); ondaDeChoque(c, g.em, g.cor, 2, 360); },
};
