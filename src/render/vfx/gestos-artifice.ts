// Marco 63 (23/12/2026, D-236): o desenho dos 20 combos do Artífice (data/combos-papel.json), um por frase, feito à mão
// como os das outras classes: as placas se abrem antes do tiro, a pólvora corre até a explosão, a estática sai pelo cano,
// a sucata arremessada volta a ser peça. Só desenho.

import { arcoDeGolpe, brotar, cair, circuloNoChao, clarao, cupula, feixe, ondaDeChoque, orbitar, relampago, tween } from './blocos';
import { brasas, cintilar, faiscasMetal, poeira } from './emissoes';
import { acima, cercar, chover, CORES as K, emVolta, estourar, faiscar, fechar, lancar, soltar, subir, type Gesto } from './gestos-base';

const LATAO = 0xd9a657, COBRE = 0xb8713c, VIDRO = 0xd9f2ff, VAPOR = 0xf0f4f4;

export const GESTOS_DO_ARTIFICE: Readonly<Record<string, Gesto>> = {
  /** Salva de Abertura: as placas da Barreira se afastam e o estampido passa entre elas. */
  salva_de_abertura: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'hexagono', de: acima(g.em, 0.4), para: { x: g.em.x + lado * 1.1, y: g.em.y - 0.4 }, s: [0.8, 0.6], a: [1, 0], cor: K.aco, ms: 300 }); clarao(c, g.em, 0xffd890, 1.7, 200); ondaDeChoque(c, g.em, 0xffc070, 1.8, 320); },
  /** Pólvora Solta: o rastro de pólvora queima até o alvo e abre mais longe. */
  polvora_solta: (c, g) => { const de = g.de ?? g.em; for (let k = 0; k < 5; k++) brotar(c, { x: de.x + ((g.em.x - de.x) * k) / 4, y: de.y + ((g.em.y - de.y) * k) / 4 }, 'brasa', K.fogo, 0.45, 260, true, k * 55); ondaDeChoque(c, g.em, 0xffa040, 2.4, 420); c.marca('queimado', g.em.x, g.em.y, 0x2a1a10, 1.6, 2200); },
  /** Estática no Cano: o fio enrola no cano e o raio sai com a bala. */
  estatica_no_cano: (c, g) => { relampago(c, () => g.de ?? acima(g.em, 2), () => g.em, K.raio, 260, 0.8); tween(c, { textura: 'onda_som', de: acima(g.em, 0.3), s: [0.3, 1.3], a: [1, 0], cor: K.raio, aditivo: true, ms: 380 }); faiscar(c, g.em, K.raio, 3, 0.9, 200); },
  /** Fôlego Longo: o fole enche e o vapor se abre em dois anéis. */
  folego_longo: (c, g) => { const quem = g.de ?? g.em; circuloNoChao(c, () => quem, 'fumaca3', VAPOR, 2.6, 620, 0.3); circuloNoChao(c, () => quem, 'fumaca2', K.vida, 1.6, 460, -0.3); subir(c, quem, 'cintilar', K.vida, 5, 1.3, 760, 0.45); },
  /** Trilho de Dentes: a serra corre rente ao chão na frente da investida. */
  trilho_de_dentes: (c, g) => { const de = g.de ?? acima(g.em, 2); tween(c, { textura: 'tec_serra', de, para: g.em, noChao: true, s: [0.9, 0.9], a: [1, 0.4], rot: [0, 9], cor: K.aco, ms: 300 }); chover(c, g.em, 'gota_viva', K.sangue, 3, 0.5, 0.4); soltar(c, g.em, [faiscasMetal(8)], LATAO); },
  /** Lâmina no Cano: o corte passa onde a bala entrou. */
  lamina_no_cano: (c, g) => { arcoDeGolpe(c, g.de, g.em, K.aco, 1.2, -1, 220); tween(c, { textura: 'brasa', de: acima(g.em, 0.3), s: [0.9, 0.2], a: [1, 0], cor: K.fogo, aditivo: true, ms: 320, atrasoMs: 90 }); },
  /** Ponto de Fogo: a mira de vidro fecha e a luz queima num ponto só. */
  ponto_de_fogo: (c, g) => { tween(c, { textura: 'mira_alvo', de: acima(g.em, 0.4), s: [1.8, 0.5], a: [0.3, 1], cor: VIDRO, aditivo: true, ms: 240, aoFim: () => { clarao(c, acima(g.em, 0.4), 0xffffff, 1.6, 160); estourar(c, g.em, 'caco', VIDRO, 6, 1.1, 300, 0.35); } }); },
  /** Casa de Máquinas: as placas se fecham em volta de quem respira o vapor. */
  casa_de_maquinas: (c, g) => { const quem = g.de ?? g.em; for (const p of emVolta(quem, 1, 6)) brotar(c, p, 'hexagono', K.aco, 0.6, 760, true); subir(c, quem, 'fumaca1', VAPOR, 4, 1.2, 800, 0.6, false); },
  /** Quebra de Maré: a onda de som chega nas placas e elas cravam no chão. */
  quebra_de_mare: (c, g) => { for (const i of [0, 1]) circuloNoChao(c, () => g.em, 'onda_som', K.raio, 2.4 - i * 0.8, 260 + i * 140, 0); fechar(c, g.em, 'hexagono', K.aco, 5, 1.6, 340, 0.55, () => { c.marca('rachadura', g.em.x, g.em.y, 0x3a3430, 1.2, 2000); }); },
  /** Caldeira Cheia: o vapor jorra pelas costas do punho e ele chega vermelho. */
  caldeira_cheia: (c, g) => { const de = g.de ?? acima(g.em, 2); for (let k = 0; k < 4; k++) tween(c, { textura: 'fumaca2', de, para: { x: de.x - (g.em.x - de.x) * 0.3 * k, y: de.y - (g.em.y - de.y) * 0.3 * k }, s: [0.4, 1.1], a: [0.7, 0], cor: VAPOR, ms: 420, atrasoMs: k * 30 }); lancar(c, g, 'tec_braco', 0xff9a60, 0.9, 200, () => { clarao(c, g.em, 0xffb070, 1.5); c.tremor('leve'); }); },
  /** Moinho: o punho dá o embalo e as lâminas abrem uma volta maior. */
  moinho: (c, g) => { const quem = g.de ?? g.em; orbitar(c, () => quem, 'lamina', K.aco, { n: 6, raio: 1.9, ms: 620, voltas: 1.6, tamanho: 0.7 }); circuloNoChao(c, () => quem, 'tec_serra', LATAO, 3.2, 620, 2.4); },
  /** Luz que Corta: o vidro serrado sai em lascas e cada uma deixa um risco. */
  luz_que_corta: (c, g) => { for (const p of emVolta(g.em, 0.9, 5, 0.4)) tween(c, { textura: 'corte', de: p, para: g.em, s: [0.7, 0.3], a: [1, 0], cor: 0xffe0e6, aditivo: true, ms: 280 }); subir(c, g.em, 'gota_viva', K.sangue, 3, 0.8, 420, 0.35, false); },
  /** Vidro e Fio: os cacos ficam no ar e o ruído pula de um para o outro. */
  vidro_e_fio: (c, g) => { const pontos = emVolta(acima(g.em, 0.5), 1.4, 5); pontos.forEach((p, i) => { brotar(c, p, 'caco', VIDRO, 0.5, 620, true, i * 30); const outro = pontos[(i + 2) % 5] ?? p; relampago(c, () => p, () => outro, K.raio, 320, 0.45); }); },
  /** Sucata em Voo: os destroços arremessados voltam e se montam no cano. */
  sucata_em_voo: (c, g) => { const quem = g.de ?? g.em; for (const [i, p] of emVolta(g.em, 1.6, 6, 0.7).entries()) tween(c, { textura: 'engrenagem', de: p, para: acima(quem, 0.5), s: [0.55, 0.35], a: [1, 0.6], rot: [0, 7], cor: LATAO, ms: 320, atrasoMs: i * 25 }); tween(c, { textura: 'tec_canhao', de: acima(quem, 0.6), s: [0.3, 1], a: [1, 0], cor: LATAO, aditivo: true, ms: 460, atrasoMs: 260 }); },
  /** Parede de Refugo: a sucata se empilha e as placas prendem nela. */
  parede_de_refugo: (c, g) => { cercar(c, g.em, 'engrenagem', COBRE, 7, 1.3, 0.6, 800); chover(c, g.em, 'hexagono', K.aco, 3, 0.7, 0.6, (p) => { soltar(c, p, [poeira(3)], K.terra); }); },
  /** Alvo na Bancada: as garras da bancada travam a presa e o punho desce reto. */
  alvo_na_bancada: (c, g) => { for (const lado of [-1, 1]) tween(c, { textura: 'gancho', de: { x: g.em.x + lado, y: g.em.y }, para: { x: g.em.x + lado * 0.35, y: g.em.y }, s: [0.8, 0.8], a: [1, 0], rot: [lado * 1.57, lado * 1.57], cor: K.aco, ms: 420 }); cair(c, g.em, 'tec_braco', LATAO, { altura: 3.2, ms: 240, tamanho: 1.2, aoChegar: () => { c.marca('rachadura', g.em.x, g.em.y, 0x4a4038, 1.6, 2400); c.tremor('leve'); } }); },
  /** Campo de Latão: as engrenagens rolam no campo e cada uma vira dente. */
  campo_minado_de_latao: (c, g) => { orbitar(c, () => g.em, 'engrenagem', LATAO, { n: 8, raio: 2, ms: 760, voltas: 0.7, tamanho: 0.5 }); soltar(c, g.em, [faiscasMetal(6), brasas(4)], LATAO); },
  /** Tiro pela Lente: o vidro para no ar na frente e o tiro sai do outro lado. */
  tiro_pela_lente: (c, g) => { const de = g.de ?? acima(g.em, 2.5), meio = { x: (de.x + g.em.x) / 2, y: (de.y + g.em.y) / 2 }; tween(c, { textura: 'tec_lente', de: acima(meio, 0.3), s: [0.6, 0.9], a: [1, 0], cor: VIDRO, aditivo: true, ms: 420 }); feixe(c, meio, { x: g.em.x + (g.em.x - meio.x) * 0.6, y: g.em.y + (g.em.y - meio.y) * 0.6 }, VIDRO, 0.6, 300); },
  /** Couraça Dobrada: a segunda placa entra por dentro da primeira. */
  couraca_dobrada: (c, g) => { const quem = g.de ?? g.em; for (const [i, s] of [1.5, 1].entries()) tween(c, { textura: 'tec_barreira', de: acima(quem, 0.5), s: [s * 1.3, s], a: [0, 1], cor: i ? LATAO : K.aco, ms: 300, atrasoMs: i * 120 }); cupula(c, () => quem, 0xe0d0b0, 620, 0.8); },
  /** Eco do Ruído: a nova sai e o som volta, já sem voz. */
  eco_do_ruido: (c, g) => { ondaDeChoque(c, g.em, K.raio, 2.2, 300, 'onda_som', false); tween(c, { textura: 'onda_som', de: g.em, noChao: true, s: [2.4, 0.4], a: [0.7, 0], cor: 0xb8b0d0, aditivo: true, ms: 420, atrasoMs: 280 }); soltar(c, g.em, [cintilar(5)], K.raio); },
};
