// As assinaturas do Alquimista (marco 60, 05/12/2026, D-215), feitas à mão: os oito frascos das armas (o vidro que gira
// em arco e quebra em cacos e respingos), os sete círculos de transmutação (o círculo que se traça no chão e o gesto
// de cada tipo quando ele responde a um golpe) e as três etapas da ultimate. O círculo que fica no chão (o aro com a
// mistura em fatias, a carga, o espelho) é desenhado à parte, pelo estado (render/circulos-alquimicos.ts).

import type { AssinaturaVisual } from '../../../combat/assinaturas-visuais';
import type { Emissao } from '../../presets-particula';
import { cair, circuloNoChao, clarao, feixe, ondaDeChoque, orbitar, tween } from '../blocos';
import type { Acerto, AreaVfx, CenaVfx, DefAssinatura } from '../cena';
import { cintilar, em, nevoa, poeira } from '../emissoes';
import { sai } from '../pincel';

const VIDRO = 0xe8f4f0;

/** O frasco girando no ar (o corpo do projétil). */
const frascoNoAr = (cor: number, escala = 0.55): Emissao[] => [
  em({ textura: 'frasco', quantidade: 1, vidaMs: [40, 50], escala: [escala, escala], alpha: [1, 0.95], cor, giro: [10, 14] }),
];
/** A esteira: gotas do líquido que pingam no caminho. */
const pingos = (cor: number | null = null): Emissao[] => [
  em({ textura: 'gota_viva', quantidade: 1, vidaMs: [220, 340], velocidade: [10, 30], direcao: 'cima', gravidade: 300, escala: [0.16, 0.08], alpha: [0.8, 0], raio: 1, cor }),
];
/** Os cacos e os respingos do frasco que quebra. */
const cacos = (n: number): Emissao => em({ textura: 'caco', quantidade: n, vidaMs: [280, 480], velocidade: [80, 170], direcao: 'cima', abertura: 1.2, gravidade: 560, escala: [0.3, 0.16], alpha: [1, 0.2], raio: 4, cor: VIDRO, giro: [-12, 12] });
const respingos = (n: number, cor: number | null = null): Emissao => em({ textura: 'gota_viva', quantidade: n, vidaMs: [300, 520], velocidade: [70, 160], direcao: 'cima', abertura: 1.3, gravidade: 520, escala: [0.22, 0.12], alpha: [1, 0.3], raio: 5, cor, esticar: 0.2 });
const bolhas = (n: number, cor: number | null = null): Emissao => em({ textura: 'bolha', quantidade: n, vidaMs: [500, 800], velocidade: [10, 40], direcao: 'cima', gravidade: -30, escala: [0.15, 0.35], alpha: [0.9, 0], raio: 10, cor });

/** A raridade da arma soma o brilho, a poça no chão e, na Última, o clarão com o anel (como nas outras armas). */
function raridade(c: CenaVfx, a: Acerto, cor: number): void {
  const tier = a.tier ?? 0;
  if (tier >= 1) c.particulas.emitirLista([cintilar(3 + tier * 2)], a.ate.x, a.ate.y, cor);
  if (tier >= 2) c.marca('poca_veneno', a.ate.x, a.ate.y, cor, 0.6 + 0.15 * tier, 900, true);
  if (tier >= 3) {
    clarao(c, a.ate, cor, 2, 220);
    ondaDeChoque(c, a.ate, cor, 1.3, 420, 'choque', false);
  }
}

type Gesto = (c: CenaVfx, a: Acerto, cor: number) => void;

/** Um frasco de arma: o corpo, a esteira, os cacos e o gesto próprio no primeiro alvo. */
function frasco(cor: number, gesto: Gesto, extra: readonly Emissao[] = [], escala = 0.55): DefAssinatura {
  return {
    familia: 'veneno',
    corpo: frascoNoAr(cor, escala),
    rastro: pingos(cor),
    impacto: [cacos(5), respingos(5, cor), ...extra],
    aoAcertar: (c, a) => {
      if (a.indice === 0) gesto(c, a, cor);
      raridade(c, a, cor);
    },
  };
}

/** O estalo do vidro: o anel curto do respingo no chão. */
const estalo: Gesto = (c, a, cor) => {
  tween(c, { textura: 'choque', de: a.ate, s: [0.3, 1.1 * a.escala], sy: [0.2, 0.6], a: [0.8, 0], cor, aditivo: true, ms: 260, curva: sai, noChao: true });
};

const FRASCOS: Readonly<Record<Extract<AssinaturaVisual, `arma_frasco_${string}`>, DefAssinatura>> = {
  // O frasco de sempre: quebra num respingo verde e deixa uma mancha que some.
  arma_frasco_essencia: frasco(0x8fd16a, (c, a, cor) => {
    estalo(c, a, cor);
    c.marca('poca_veneno', a.ate.x, a.ate.y, cor, 0.45, 600, true);
  }, [bolhas(2, 0x8fd16a)]),
  // O latão quica: um arco curto e o brilho metálico.
  arma_frasco_latao: frasco(0xd8b45a, (c, a, cor) => {
    estalo(c, a, cor);
    tween(c, { textura: 'onda_som', de: a.ate, s: [0.4, 1], a: [0.7, 0], cor, aditivo: true, ms: 240 });
  }, [em({ textura: 'faisca', quantidade: 4, vidaMs: [160, 260], velocidade: [140, 260], escala: [0.45, 0.15], alpha: [1, 0], aditivo: true, raio: 3, cor: 0xffe0a0, esticar: 1 })]),
  // O cobre: os gêmeos estouram em brasa.
  arma_frasco_cobre: frasco(0xe07a3a, (c, a, cor) => {
    estalo(c, a, cor);
    clarao(c, a.ate, cor, 1, 160);
  }, [em({ textura: 'brasa', quantidade: 4, vidaMs: [300, 520], velocidade: [40, 110], direcao: 'cima', gravidade: -40, escala: [0.3, 0.1], alpha: [1, 0], aditivo: true, raio: 4, cor: 0xffa060 })], 0.5),
  // A prata segue o alvo: o fio de mercúrio que desenha a curva e escorre no acerto.
  arma_frasco_prata: frasco(0xc8d3dc, (c, a, cor) => {
    if (a.de) feixe(c, a.de, a.ate, cor, 0.25, 220);
    tween(c, { textura: 'gota_viva', de: a.ate, s: [0.6, 0.2], sy: [0.3, 0.9], a: [1, 0], cor, ms: 380, subir: 10 });
  }, [em({ textura: 'gelo', quantidade: 3, vidaMs: [380, 600], velocidade: [80, 160], gravidade: 380, escala: [0.3, 0.18], alpha: [1, 0], raio: 4, cor: 0xe8f6ff, giro: [-8, 8] })]),
  // O oricalco: o círculo pequeno pisca no acerto, na cor do elemento da vez.
  arma_frasco_oricalco: frasco(0xf0d070, (c, a, cor) => {
    circuloNoChao(c, () => a.ate, 'circulo_alquimico', cor, 1.1 * a.escala, 420, 1.2);
    clarao(c, a.ate, cor, 1.2, 180);
  }, [em({ textura: 'estrela', quantidade: 3, vidaMs: [400, 600], velocidade: [40, 100], direcao: 'cima', gravidade: 160, escala: [0.3, 0.14], alpha: [1, 0], aditivo: true, raio: 6, cor: 0xffe070, giro: [-6, 6] })]),
  // A bandoleira: três estalos menores, um ao lado do outro.
  arma_frasco_bandoleira: frasco(0x6fbf5a, (c, a, cor) => {
    for (const d of [-0.3, 0, 0.3]) tween(c, { textura: 'choque', de: { x: a.ate.x + d, y: a.ate.y - d * 0.5 }, s: [0.2, 0.6], sy: [0.15, 0.4], a: [0.8, 0], cor, aditivo: true, ms: 220, curva: sai, noChao: true });
  }, [], 0.45),
  // O cinto: o frasco de chumbo pesa, racha o chão e levanta poeira.
  arma_frasco_cinto: frasco(0x8a8f96, (c, a, cor) => {
    c.marca('rachadura', a.ate.x, a.ate.y, 0x5a4636, 0.7 * a.escala, 800);
    ondaDeChoque(c, a.ate, cor, 1 * a.escala, 340);
  }, [poeira(4, { forma: 'ponto' })], 0.65),
  // O alforje: a poça escura que ferve (o solo pulsa duas vezes).
  arma_frasco_alforje: {
    ...frasco(0x6a4a8a, (c, a, cor) => {
      c.marca('poca_veneno', a.ate.x, a.ate.y, cor, 0.8 * a.escala, 1200, true);
    }, [bolhas(5, 0x9a7ac8), nevoa(2, { cor: 0x4a3a5a })]),
  },
};

/** O círculo que se traça no chão quando a skill é inscrita (o aro gira e assenta). */
function tracar(c: CenaVfx, a: AreaVfx, cor: number, giro: number): void {
  const r = Math.max(1, a.raio) * 2 + 1;
  tween(c, { textura: 'circulo_alquimico', de: a.centro, s: [0.4 * r, r], a: [0, 1], rot: [giro * 1.2, 0], cor, aditivo: true, ms: 380, curva: sai, noChao: true });
  c.particulas.emitirLista([em({ textura: 'runa2', quantidade: 4, vidaMs: [500, 800], velocidade: [10, 30], direcao: 'cima', escala: [0.25, 0.4], alpha: [1, 0], aditivo: true, raio: r * 14, cor: null })], a.centro.x, a.centro.y, cor);
}

/** Um círculo: o traço ao inscrever e o gesto do tipo em cada golpe da resposta e do liberar. */
function circulo(cor: number, giro: number, gesto: Gesto, impacto: readonly Emissao[]): DefAssinatura {
  return {
    familia: 'arcano',
    conjuracao: [em({ textura: 'runa1', quantidade: 1, vidaMs: [400, 600], velocidade: [10, 30], direcao: 'cima', escala: [0.2, 0.35], alpha: [1, 0], aditivo: true, raio: 6, cor })],
    impacto,
    naArea: (c, a) => { tracar(c, a, cor, giro); },
    aoAcertar: (c, a) => { gesto(c, a, a.cor || cor); },
  };
}

const CIRCULOS: Readonly<Record<Exclude<Extract<AssinaturaVisual, `circulo_${string}`>, 'circulo_de_amparo'>, DefAssinatura>> = {
  // Refração: a lasca de luz sai do círculo e voa ao alvo.
  circulo_refracao: circulo(0xd8e8ff, 1, (c, a, cor) => {
    if (a.de) tween(c, { textura: 'estilhaco', de: a.de, para: a.ate, s: [0.5, 0.35], a: [1, 0.6], rot: [0, 6], cor, aditivo: true, ms: 200 });
    clarao(c, a.ate, cor, 0.8, 140);
  }, [em({ textura: 'estilhaco', quantidade: 3, vidaMs: [220, 380], velocidade: [90, 180], escala: [0.3, 0.1], alpha: [1, 0], aditivo: true, raio: 3, cor: 0xe8f4ff, giro: [-10, 10] })]),
  // Condensação: a gota que caiu do centro estoura de uma vez.
  circulo_condensacao: circulo(0x7ac8e8, -1, (c, a, cor) => {
    cair(c, a.ate, 'gota_viva', cor, { altura: 3.5, ms: 240, tamanho: 1.2 * a.escala, aoChegar: () => { ondaDeChoque(c, a.ate, cor, 1.4 * a.escala, 380); c.tremor('leve'); } });
  }, [respingos(8, 0x9ad8f0)]),
  // Petrificação: as rachaduras sobem pelas pernas.
  circulo_petrificacao: circulo(0xb08a5a, 1, (c, a, cor) => {
    c.marca('rachadura', a.ate.x, a.ate.y, 0x5a4636, 0.8, 900);
    tween(c, { textura: 'rocha', de: a.ate, s: [0.3, 0.6], a: [1, 0], cor, ms: 420, subir: -12 });
  }, [em({ textura: 'rocha', quantidade: 4, vidaMs: [450, 700], velocidade: [80, 160], direcao: 'cima', abertura: 1.1, gravidade: 620, escala: [0.26, 0.18], alpha: [1, 0.7], raio: 6, cor: 0x8a7258, giro: [-6, 6] })]),
  // Inversão: dois anéis giram em sentidos opostos no alvo.
  circulo_inversao: circulo(0xe0a8f0, -1, (c, a, cor) => {
    for (const g of [1, -1]) tween(c, { textura: 'circulo_runico', de: a.ate, s: [0.9, 0.6], a: [0.9, 0], rot: [0, g * 2.4], cor: g > 0 ? cor : 0xa8f0e0, aditivo: true, ms: 380, noChao: true });
  }, [em({ textura: 'cintilar', quantidade: 4, vidaMs: [260, 420], velocidade: [40, 100], escala: [0.4, 0.1], alpha: [1, 0], aditivo: true, raio: 6, cor: null })]),
  // Transposição: o fio de prata liga o par e o golpe sai pelo outro lado.
  circulo_transposicao: circulo(0xc8d3dc, 1, (c, a, cor) => {
    if (a.de) feixe(c, a.de, a.ate, cor, 0.35, 260);
    clarao(c, a.ate, cor, 1, 160);
  }, [em({ textura: 'gota_viva', quantidade: 4, vidaMs: [300, 480], velocidade: [60, 140], direcao: 'cima', gravidade: 480, escala: [0.2, 0.1], alpha: [1, 0.3], raio: 4, cor: 0xdfe8f0 })]),
  // Espelho: o mercúrio desaba e empurra.
  circulo_espelho: circulo(0xb8c4cc, -1, (c, a, cor) => {
    ondaDeChoque(c, a.ate, cor, 1.2 * a.escala, 320, 'onda_som');
    tween(c, { textura: 'gota_viva', de: a.ate, s: [0.8, 0.3], sy: [1.2, 0.4], a: [0.9, 0], cor, ms: 320 });
  }, [respingos(6, 0xdfe8f0)]),
  // Natureza: o glifo do elemento se grava no alvo.
  circulo_natureza: circulo(0x8fd16a, 1, (c, a, cor) => {
    tween(c, { textura: 'runa3', de: a.ate, s: [1.2, 0.5], a: [0, 1], rot: [0.8, 0], cor, aditivo: true, ms: 360, subir: -14 });
    orbitar(c, () => c.ondeEsta(a.alvoId) ?? a.ate, 'runa2', cor, { n: 3, raio: 0.5, ms: 520, voltas: 0.6, tamanho: 0.35, aditivo: true });
  }, [em({ textura: 'folha', quantidade: 3, vidaMs: [600, 900], velocidade: [20, 60], direcao: 'cima', gravidade: -10, escala: [0.3, 0.2], alpha: [1, 0], raio: 8, cor: 0x9ad07a, giro: [-3, 3] })]),
};

const ETAPAS: Readonly<Record<'etapa_chuva_de_frascos' | 'etapa_elixir_volatil' | 'etapa_muralha_de_sal', DefAssinatura>> = {
  // Os frascos caem em arco sobre a área e quebram.
  etapa_chuva_de_frascos: {
    familia: 'veneno',
    impacto: [cacos(4), respingos(5)],
    naArea: (c, a) => {
      a.celulas.slice(0, 9).forEach((p, k) => { cair(c, p, 'frasco', a.cor, { altura: 4, ms: 280, tamanho: 0.6, atrasoMs: k * 45, aoChegar: () => { c.particulas.emitirLista([cacos(3), respingos(3)], p.x, p.y, a.cor); } }); });
    },
  },
  // O frasco estoura no alto e a névoa clara desce.
  etapa_elixir_volatil: {
    familia: 'luz',
    impacto: [nevoa(3, { cor: 0xe8fff0 }), cintilar(4)],
    emSi: (c, s) => {
      cair(c, s.pos, 'frasco', 0xc8ffe0, { altura: 2.5, ms: 260, tamanho: 0.7, aoChegar: () => { clarao(c, s.pos, 0xc8ffe0, 1.6, 240); } });
    },
  },
  // Os cristais de sal brotam em volta dos aliados.
  etapa_muralha_de_sal: {
    familia: 'terra',
    impacto: [em({ textura: 'gelo', quantidade: 5, vidaMs: [500, 800], velocidade: [40, 100], direcao: 'cima', gravidade: 300, escala: [0.35, 0.2], alpha: [1, 0], raio: 6, cor: 0xf4f0e8, giro: [-4, 4] })],
    emSi: (c, s) => {
      orbitar(c, () => c.ondeEsta(s.id) ?? s.pos, 'gelo', 0xf4f0e8, { n: 6, raio: 0.8, ms: 900, voltas: 0.25, tamanho: 0.6 });
    },
  },
};

/** As assinaturas do Alquimista, uma por nome da lista fechada. */
export const ALQUIMIA_VFX = { ...FRASCOS, ...CIRCULOS, ...ETAPAS };
