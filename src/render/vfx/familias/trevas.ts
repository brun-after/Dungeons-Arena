// Assinaturas de trevas e necromancia (marco 26, 29/10/2026, D-124). Crânio etéreo que voa com rastro de névoa, mãos de
// osso que brotam do chão, a foice espectral que arranca almas, o sudário de fumaça, o corpo que estoura em ossos, o
// círculo de onde os mortos levantam, os fios de vida verdes e os olhos que acendem nos servos.

import type { DefAssinatura } from '../cena';
import { arcoDeGolpe, brotar, circuloNoChao, clarao, feixe, ondaDeChoque, orbitar, PX, sortear, tremido, tween } from '../blocos';
import { em, fumacaEscura, nevoa } from '../emissoes';
import { sai } from '../pincel';
import type { Emissao } from '../../presets-particula';

const SOMBRA = (n: number, o: Partial<Emissao> = {}) => nevoa(n, { cor: 0x3a1a5a, raio: 10, ...o });
const ALMAS = (n: number, o: Partial<Emissao> = {}) => em({ textura: 'alma', quantidade: n, vidaMs: [600, 1000], velocidade: [30, 70], direcao: 'cima', abertura: 0.5, gravidade: -50, escala: [0.35, 0.55], alpha: [0.9, 0], curvaAlpha: 'entra', aditivo: true, raio: 8, cor: null, turbulencia: 20, ...o });
const OSSOS = (n: number, o: Partial<Emissao> = {}) => em({ textura: 'osso', quantidade: n, vidaMs: [450, 750], velocidade: [100, 220], direcao: 'cima', abertura: 1.1, gravidade: 600, escala: [0.3, 0.25], alpha: [1, 0.6], raio: 6, cor: 0xece4d0, giro: [-10, 10], ...o });
const SANGUE = (n: number, o: Partial<Emissao> = {}) => em({ textura: 'gota_viva', quantidade: n, vidaMs: [300, 500], velocidade: [80, 180], direcao: 'cima', abertura: 1.2, gravidade: 600, escala: [0.22, 0.14], alpha: [1, 0.3], raio: 4, cores: [0xd83040, 0x7a1020], esticar: 0.2, ...o });
/** 07/11/2026: quanto a lança de osso fica inteira e opaca antes de sumir. */
const VIDA_DA_LANCA_MS = 900;
/** 08/11/2026: a aura roxa das Lanças da escuridão. */
const COR_AURA_LANCA = 0x9b4dff;
const NASCER_MS = 180;
const SUMIR_MS = 420;
const CONJURA_TREVAS = [SOMBRA(1, { raio: 8, escala: [0.3, 0.8] }), em({ textura: 'runa1', quantidade: 1, vidaMs: [400, 600], velocidade: [10, 20], direcao: 'cima', escala: [0.3, 0.4], alpha: [0.8, 0], aditivo: true, raio: 12, cor: null })];

export const TREVAS = {
  /** Toque e Dardo funesto: o crânio etéreo voa com rastro de névoa e estoura em almas. */
  cranio: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    corpo: [em({ textura: 'cranio', quantidade: 1, vidaMs: [40, 50], escala: [0.55, 0.55], alpha: [1, 0.9], aditivo: true, cor: null }), em({ textura: 'brasa', quantidade: 1, vidaMs: [60, 80], escala: [1, 0.8], alpha: [0.5, 0.3], aditivo: true, cor: null })],
    rastro: [SOMBRA(1, { raio: 3, escala: [0.25, 0.7], vidaMs: [400, 600] }), em({ textura: 'alma', quantidade: 1, vidaMs: [260, 400], velocidade: [-30, -10], direcao: 'orientada', escala: [0.3, 0.15], alpha: [0.6, 0], aditivo: true, raio: 2, cor: null })],
    impacto: [ALMAS(3), SOMBRA(3)],
    aoAcertar: (c, a) => {
      if (a.indice === 0) tween(c, { textura: 'cranio', de: a.ate, s: [0.6, 1.4], a: [0.9, 0], cor: a.cor, aditivo: true, ms: 320, subir: -20, curva: sai });
    },
  },
  /** Garras do ossuário: mãos de osso brotam do chão pela área e agarram. */
  garras_do_ossuario: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [OSSOS(3), SOMBRA(2)],
    naArea: (c, a) => {
      sortear(a.celulas, c.reduzido ? 4 : 7).forEach((cel, i) => {
        const p = tremido(cel, 0.3);
        brotar(c, p, 'mao_ossea', 0xece4d0, 1.3, 900, false, i * 60);
        c.marca('rachadura', p.x, p.y, 0x1a1020, 0.9, 2000);
        c.particulas.emitirLista([SOMBRA(2, { raio: 6 })], p.x, p.y, a.cor);
      });
    },
  },
  /**
   * 07/11/2026 (D-136): Lanças da escuridão. Do peito do morto, espinhos de osso irrompem um atrás do outro pela linha até
   * a ponta (a maior), com lascas de osso voando no fim e névoa onde a lança nasce.
   */
  lanca_de_osso: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [SOMBRA(3, { cor: COR_AURA_LANCA }), ALMAS(2, { cor: COR_AURA_LANCA })],
    naArea: (c, a) => {
      const de = c.tela(a.origem);
      const ate = c.tela(a.mira);
      const giro = Math.atan2(ate.y - de.y, ate.x - de.x) + Math.PI / 2;
      const n = a.celulas.length;
      a.celulas.forEach((cel, i) => {
        const ponta = i === n - 1;
        const s = (ponta ? 1.25 : 0.8 + 0.3 * (i / Math.max(1, n))) * a.escala;
        // 07/11/2026: nasce rápido (0,18 s), fica inteiro e opaco por quase 1 s e só então some (0,42 s); a sombra escura
        // por baixo destaca o osso do chão. Um efeito só por espinho (a sombra e o osso no mesmo quadro).
        const total = NASCER_MS + VIDA_DA_LANCA_MS + SUMIR_MS;
        c.tocar({
          ms: total,
          atrasoMs: i * 35,
          desenhar: (_t, ms, p) => {
            const q = c.tela(cel);
            const nasce = sai(Math.min(1, ms / NASCER_MS));
            const some = Math.max(0, (ms - NASCER_MS - VIDA_DA_LANCA_MS) / SUMIR_MS);
            const alpha = 1 - some;
            const sx = s * (0.25 + 0.75 * nasce) * (1 - 0.15 * some);
            const sy = s * (0.2 + 1.3 * nasce) * (1 - 0.2 * some);
            // 08/11/2026: Lanças da escuridão — a lança preta com a aura roxa (aditiva, pulsando) em volta.
            const pulso = 0.8 + 0.2 * Math.sin(ms / 90);
            // 08/11/2026: o interior é preto sólido (duas camadas opacas); a aura roxa fica só na borda.
            p.desenhar('espinho', q.x, q.y, { sx: sx * 1.3, sy: sy * 1.15, alpha: alpha * 0.6 * pulso, rot: giro, cor: COR_AURA_LANCA, aditivo: true });
            p.desenhar('espinho', q.x, q.y, { sx, sy, alpha, rot: giro, cor: 0x000000, aditivo: false });
            p.desenhar('espinho', q.x, q.y, { sx: sx * 0.75, sy: sy * 0.9, alpha, rot: giro, cor: 0x000000, aditivo: false });
          },
        });
      });
      c.particulas.emitirLista([SOMBRA(2, { raio: 6 })], a.origem.x, a.origem.y, a.cor);
      const fim = a.celulas.at(-1);
      if (fim) c.particulas.emitirLista([SOMBRA(c.reduzido ? 2 : 4, { cor: COR_AURA_LANCA })], fim.x, fim.y, COR_AURA_LANCA);
    },
  },
  /**
   * 08/11/2026 (D-137): Juízo das trevas — o dardo preto com a aura roxa atravessa a linha inteira, deixando um rastro de
   * trevas; em cada célula por onde passa, a sombra roxa irrompe. As lanças dos mortos vêm pelo `lancaDeOsso`.
   */
  juizo_das_trevas: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [SOMBRA(4, { cor: COR_AURA_LANCA }), ALMAS(2, { cor: COR_AURA_LANCA })],
    naArea: (c, a) => {
      const fim = a.celulas.at(-1);
      if (!fim) return;
      const de = c.tela(a.origem);
      const ate = c.tela(fim);
      const giro = Math.atan2(ate.y - de.y, ate.x - de.x) + Math.PI / 2;
      const voo = 120 + 40 * a.celulas.length;
      c.tocar({
        ms: voo + 200,
        desenhar: (_t, ms, p) => {
          const k = Math.min(1, ms / voo);
          const alpha = ms <= voo ? 1 : 1 - (ms - voo) / 200;
          const x = de.x + (ate.x - de.x) * k;
          const y = de.y + (ate.y - de.y) * k;
          // 08/11/2026: o dardo é preto; a fumaça roxa sai dele pelo caminho (as emissões por célula, abaixo).
          p.desenhar('espinho', x, y, { sx: 1.05 * a.escala, sy: 2.1 * a.escala, alpha: alpha * 0.45, rot: giro, cor: COR_AURA_LANCA, aditivo: true });
          p.desenhar('espinho', x, y, { sx: 0.85 * a.escala, sy: 1.9 * a.escala, alpha, rot: giro, cor: 0x000000, aditivo: false });
          p.desenhar('espinho', x, y, { sx: 0.6 * a.escala, sy: 1.6 * a.escala, alpha, rot: giro, cor: 0x000000, aditivo: false });
        },
      });
      a.celulas.forEach((cel, i) => {
        c.tocar({ ms: 1, atrasoMs: 120 + 40 * i, desenhar: () => undefined, aoFim: () => { c.particulas.emitirLista([fumacaEscura(c.reduzido ? 2 : 5, { cor: COR_AURA_LANCA, raio: 8, velocidade: [10, 30], direcao: 'cima' }), SOMBRA(c.reduzido ? 1 : 2, { cor: COR_AURA_LANCA, raio: 6 })], cel.x, cel.y, COR_AURA_LANCA); } });
      });
    },
  },
  /** Ceifa de almas: a foice espectral varre o cone e arranca almas que sobem. */
  ceifa_de_almas: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [ALMAS(3, { velocidade: [60, 110] })],
    naArea: (c, a) => {
      const meio = { x: (a.origem.x * 2 + a.mira.x) / 3, y: (a.origem.y * 2 + a.mira.y) / 3 };
      arcoDeGolpe(c, a.origem, meio, a.cor, 2.4 * a.escala, 1, 320);
      arcoDeGolpe(c, a.origem, meio, 0xd8c8ff, 1.8 * a.escala, 1, 260);
      for (const cel of sortear(a.celulas, 4)) c.particulas.emitirLista([ALMAS(2), SOMBRA(1)], cel.x, cel.y, a.cor);
    },
  },
  /** Mortalha fúnebre: o sudário de fumaça escura que envolve e gira devagar. */
  mortalha: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [SOMBRA(3)],
    emSi: (c, a) => {
      orbitar(c, () => c.ondeEsta(a.id) ?? a.pos, 'fumaca2', 0x2a1440, { n: 6, raio: 0.7, ms: 1000, voltas: 0.8, tamanho: 1.4, tangente: false });
      c.particulas.emitirLista([SOMBRA(10, { forma: 'espiral', raio: 30, velocidade: [20, 50] }), ALMAS(2)], a.pos.x, a.pos.y, a.cor);
    },
    naArea: (c, a) => {
      orbitar(c, () => c.ondeEsta(a.atorId) ?? a.origem, 'fumaca2', 0x2a1440, { n: 8, raio: Math.max(1, a.raio), ms: 1000, voltas: 0.6, tamanho: 1.8, tangente: false });
      c.particulas.emitirLista([SOMBRA(14, { forma: 'anel', raio: Math.max(1, a.raio) * PX })], a.origem.x, a.origem.y, a.cor);
    },
  },
  /** Explosão cadavérica: o corpo estoura em ossos, sangue escuro e gosma. */
  explosao_cadaverica: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    camera: 'leve',
    naArea: (c, a) => {
      const p = a.centro;
      ondaDeChoque(c, p, a.cor, a.raio, 380);
      c.particulas.emitirLista([OSSOS(8, { velocidade: [140, 260] }), SANGUE(8), SOMBRA(3)], p.x, p.y, a.cor);
      c.marca('poca_sangue', p.x, p.y, 0x862638, 1.2, 2400);
      tween(c, { textura: 'brasa', de: p, s: [0.8, 3], a: [0.9, 0], cor: 0x7d3c98, aditivo: true, ms: 280, curva: sai });
    },
  },
  /** Levante profano: o círculo rúnico no chão e os mortos emergindo (mãos e almas). */
  levante_profano: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [ALMAS(3)],
    emSi: (c, a) => {
      circuloNoChao(c, () => a.pos, 'circulo_runico', a.cor, 3.2, 1100, 0.6);
      for (let i = 0; i < 4; i++) brotar(c, tremido(a.pos, 1.6), 'mao_ossea', 0xece4d0, 1.1, 900, false, 120 + i * 90);
      c.particulas.emitirLista([ALMAS(6, { raio: 30 }), SOMBRA(6, { raio: 30 })], a.pos.x, a.pos.y, a.cor);
    },
  },
  /** Dízimo vital: fios de vida verdes saem dos servos e correm até o necromante. */
  fios_de_vida: {
    familia: 'trevas',
    conjuracao: [em({ textura: 'brasa', quantidade: 1, vidaMs: [300, 500], velocidade: [10, 30], direcao: 'cima', escala: [0.3, 0.1], alpha: [0.9, 0], aditivo: true, raio: 10, cor: 0x7ee0bb })],
    impacto: [em({ textura: 'cintilar', quantidade: 4, vidaMs: [400, 600], velocidade: [20, 50], direcao: 'cima', escala: [0.1, 0.4], curvaEscala: 'pulso', alpha: [1, 0], aditivo: true, raio: 10, cor: 0x7ee0bb })],
    emSi: (c, a) => {
      // Os fios: brasas verdes que voam de pontos em volta até o corpo (a vida voltando).
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const de = { x: a.pos.x + Math.cos(ang) * 2.2, y: a.pos.y + Math.sin(ang) * 2.2 };
        tween(c, { textura: 'brasa', de, para: a.pos, s: [0.8, 0.4], a: [0.2, 1], cor: 0x7ee0bb, aditivo: true, ms: 420, atrasoMs: i * 50, curva: (t) => t * t });
        c.particulas.emitirLista([em({ textura: 'brasa', quantidade: 4, vidaMs: [300, 400], escala: [0.3, 0.05], alpha: [0.8, 0], aditivo: true, raio: 2, cor: 0x7ee0bb })], de.x, de.y, a.cor, a.pos);
      }
      clarao(c, a.pos, 0x7ee0bb, 1.6);
    },
  },
  /** Comando sepulcral: os olhos acendem sobre os servos e um pulso sai do necromante. */
  comando_sepulcral: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [em({ textura: 'olho', quantidade: 1, vidaMs: [600, 800], velocidade: [10, 20], direcao: 'cima', escala: [0.5, 0.7], alpha: [1, 0], aditivo: true, raio: 0, cor: null, alturaInicial: 26 })],
    emSi: (c, a) => {
      tween(c, { textura: 'olho', de: a.pos, s: [0.4, 1.4], a: [1, 0], cor: a.cor, aditivo: true, ms: 600, subir: -30, curva: sai });
      ondaDeChoque(c, a.pos, a.cor, 3, 520);
    },
  },
  /** O golpe sombrio (golpe demoníaco, punhal das sombras): o corte de sombra com névoa. */
  golpe_sombrio: {
    familia: 'trevas',
    impacto: [SOMBRA(3), em({ textura: 'faisca', quantidade: 4, vidaMs: [200, 300], velocidade: [80, 160], escala: [0.4, 0.1], alpha: [1, 0], aditivo: true, raio: 3, cor: null, esticar: 0.4 })],
    aoAcertar: (c, a) => {
      arcoDeGolpe(c, a.de, a.ate, a.cor, 1.2 * a.escala, 1, 200);
      arcoDeGolpe(c, a.de, a.ate, 0x2a0a3a, 1.4 * a.escala, -1, 260);
    },
  },
  dardo_de_sangue: {
    familia: 'trevas',
    corpo: [em({ textura: 'estilhaco', quantidade: 1, vidaMs: [60, 85], direcao: 'orientada', escala: [0.75, 0.18], cor: 0xd83040 })],
    rastro: [SANGUE(1)],
    impacto: [SANGUE(4)],
    aoAcertar: (c, a) => {
      if (!a.de) return;
      const dx = a.ate.x - a.de.x, dy = a.ate.y - a.de.y;
      const d = Math.hypot(dx, dy) || 1;
      feixe(c, a.ate, { x: a.ate.x + dx / d * .35, y: a.ate.y + dy / d * .35 }, 0xd83040, .1, 160);
    },
  },
  /** Raio vampírico: o feixe de sangue que vai ao alvo e as gotas que voltam para quem lança. */
  raio_vampirico: {
    familia: 'trevas',
    conjuracao: [SANGUE(1, { velocidade: [10, 30], gravidade: 100 })],
    corpo: [em({ textura: 'gota_viva', quantidade: 1, vidaMs: [40, 50], direcao: 'orientada', escala: [0.6, 0.6], alpha: [1, 0.9], cores: [0xd83040] }), em({ textura: 'brasa', quantidade: 1, vidaMs: [60, 80], escala: [0.9, 0.7], alpha: [0.5, 0.3], aditivo: true, cor: 0xa01020 })],
    rastro: [SANGUE(1, { velocidade: [0, 10], gravidade: 200 })],
    impacto: [SANGUE(8)],
    marca: 'poca_sangue',
    aoAcertar: (c, a) => {
      if (!a.de || a.indice > 0) return;
      for (let i = 0; i < 4; i++) tween(c, { textura: 'gota_viva', de: tremido(a.ate), para: a.de, s: [0.4, 0.3], a: [1, 0.6], cor: 0xd83040, ms: 360, atrasoMs: 80 + i * 50, curva: (t) => t * t, subir: -24 });
    },
  },
  /** Passo sombrio: a sombra se fecha onde estava e abre onde reaparece. */
  passo_sombrio: {
    familia: 'trevas',
    impacto: [SOMBRA(4)],
    emSi: (c, a) => {
      tween(c, { textura: 'choque', de: a.pos, s: [2.4, 0.2], a: [0.2, 0.9], cor: 0x2a1440, ms: 260, curva: (t) => t * t });
      c.particulas.emitirLista([SOMBRA(10, { velocidade: [20, 60] }), ALMAS(2)], a.pos.x, a.pos.y, a.cor);
    },
  },
  forma_espectral: {
    familia: 'trevas',
    conjuracao: [em({ textura: 'feixe', quantidade: 2, direcao: 'cima', raio: 7, alturaInicial: 5,
      vidaMs: [120, 190], velocidade: [8, 15], escala: [0.13, 0.05], alpha: [0.55, 0], cor: 0xc7b3ef })],
    emSi: (c, a) => {
      // As fibras se soltam junto à pele. A aparência que permanece é desenhada no próprio modelo.
      c.particulas.emitirLista([em({ textura: 'feixe', quantidade: c.reduzido ? 2 : 6, forma: 'anel', direcao: 'fora',
        raio: 6, alturaInicial: 12, vidaMs: [160, 270], velocidade: [12, 24], escala: [0.23, 0.05],
        alpha: [0.65, 0], cores: [0xa68ddd, 0xd2ecff], aditivo: true })], a.pos.x, a.pos.y, a.cor);
    },
  },
  /** Véu da noite: a fumaça escura sobe e cobre o corpo, que some no breu. */
  veu_da_noite: {
    familia: 'trevas',
    impacto: [SOMBRA(3)],
    emSi: (c, a) => {
      c.particulas.emitirLista([fumacaEscura(10, { cor: 0x160a24, raio: 14, velocidade: [10, 30] }), em({ textura: 'cintilar', quantidade: 5, vidaMs: [500, 800], velocidade: [5, 15], direcao: 'cima', escala: [0.05, 0.2], curvaEscala: 'pulso', alpha: [1, 0], aditivo: true, raio: 16, cor: 0xc8b0ff })], a.pos.x, a.pos.y, a.cor);
    },
  },
  /** Troca sombria: duas fendas de sombra, uma em cada ponta, e um fio entre elas. */
  troca_sombria: {
    familia: 'trevas',
    impacto: [SOMBRA(5), ALMAS(1)],
    aoAcertar: (c, a) => {
      if (!a.de) return;
      for (const p of [a.de, a.ate]) tween(c, { textura: 'choque', de: p, s: [0.4, 1.8], a: [1, 0], cor: 0x6c3483, aditivo: true, ms: 320, curva: sai });
      c.particulas.emitirLista([SOMBRA(6, { raio: 2 })], a.de.x, a.de.y, a.cor, a.ate);
    },
  },
  /** Invocação: o círculo verde no chão e o lacaio surgindo de uma coluna de luz. */
  invocacao: {
    familia: 'trevas',
    impacto: [ALMAS(2)],
    emSi: (c, a) => {
      circuloNoChao(c, () => a.pos, 'circulo_runico', a.cor, 2.6, 900, 1.2);
      tween(c, { textura: 'feixe', de: a.pos, s: [0.6, 0.6], sy: [0.2, 3.6], rot: [Math.PI / 2, Math.PI / 2], a: [1, 0], cor: a.cor, aditivo: true, ms: 500, curva: sai, subir: -30 });
      c.particulas.emitirLista([ALMAS(3), SOMBRA(4)], a.pos.x, a.pos.y, a.cor);
    },
  },
  /** Campo de ossos: costelas e ossos irrompem pela área como estacas. */
  campo_de_ossos: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [OSSOS(4)],
    camera: 'leve',
    naArea: (c, a) => {
      sortear(a.celulas, c.reduzido ? 5 : 10).forEach((cel, i) => {
        const p = tremido(cel, 0.4);
        brotar(c, p, 'osso', 0xece4d0, 1.2, 900, false, i * 40);
        c.particulas.emitirLista([OSSOS(2, { velocidade: [60, 120] })], p.x, p.y, a.cor);
      });
      c.marca('rachadura', a.centro.x, a.centro.y, 0x1a1020, Math.max(1.4, a.raio * 2), 2600);
    },
  },
  /** Hoste espectral: almas em revoada saem do necromante e circulam. */
  hoste_espectral: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [ALMAS(3)],
    emSi: (c, a) => {
      orbitar(c, () => c.ondeEsta(a.id) ?? a.pos, 'alma', 0xc8b8ff, { n: 6, raio: 1.4, ms: 1100, voltas: 1.4, tamanho: 0.9, aditivo: true, tangente: false, rastro: 2 });
      c.particulas.emitirLista([ALMAS(6, { raio: 20 })], a.pos.x, a.pos.y, a.cor);
    },
    naArea: (c, a) => {
      orbitar(c, () => c.ondeEsta(a.atorId) ?? a.origem, 'alma', 0xc8b8ff, { n: 8, raio: Math.max(1, a.raio), ms: 900, voltas: 1.4, tamanho: 0.9, aditivo: true, tangente: false, rastro: 2 });
    },
  },
  /** A marca sombria (marca de área): o símbolo escuro no chão que pulsa e explode em sombra. */
  marca_sombria: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    impacto: [SOMBRA(3), ALMAS(1)],
    camera: 'leve',
    naArea: (c, a) => {
      circuloNoChao(c, () => a.centro, 'runa2', a.cor, Math.max(2, a.raio * 2.2), 600, 0);
      ondaDeChoque(c, a.centro, a.cor, Math.max(1, a.raio) + 0.4, 420);
      c.particulas.emitirLista([SOMBRA(12, { raio: Math.max(1, a.raio) * PX * 0.6, velocidade: [30, 80] })], a.centro.x, a.centro.y, a.cor);
    },
  },
  /** A peste: a nuvem doente esverdeada com moscas (pontos) e caveiras pequenas. */
  peste: {
    familia: 'trevas',
    conjuracao: CONJURA_TREVAS,
    corpo: [em({ textura: 'cranio', quantidade: 1, vidaMs: [40, 50], escala: [0.45, 0.45], alpha: [1, 0.9], aditivo: true, cor: 0xb8e08a })],
    rastro: [nevoa(1, { cor: 0x6a8a3a, raio: 4 })],
    impacto: [nevoa(4, { cor: 0x6a8a3a }), em({ textura: 'ponto', quantidade: 8, vidaMs: [600, 900], velocidade: [20, 60], escala: [0.12, 0.08], alpha: [1, 0], raio: 14, cor: 0x1a1a10, turbulencia: 60 })],
    naArea: (c, a) => {
      c.particulas.emitirLista([nevoa(c.reduzido ? 6 : 12, { cor: 0x6a8a3a, raio: Math.max(1, a.raio) * PX * 0.6 }), em({ textura: 'ponto', quantidade: 12, vidaMs: [700, 1000], velocidade: [20, 60], escala: [0.12, 0.08], alpha: [1, 0], raio: 30, cor: 0x1a1a10, turbulencia: 60 })], a.centro.x, a.centro.y, a.cor);
      c.marca('poca_veneno', a.centro.x, a.centro.y, 0x4a6a2a, Math.max(1.2, a.raio * 2), 2800);
    },
  },
} satisfies Record<string, DefAssinatura>;
