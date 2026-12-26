// "Tudo vira flecha na mão do Arqueiro" (26/12/2026, D-251), na tela. A arma fica empunhada e o que voa é a aura dela, de
// ponta para o alvo (cena3d/aura-da-arma3d.ts; na cena 2D, render/armas-em-voo.ts). Aqui ficam o que a aura deixa no ar e
// as flechas de tomo, uma por livro, com a matéria dele: a encadeada, a de brasa, a de água, a estelar, a de prisma, a de
// vidro, a das órbitas e a do vazio.

import type { ArmaDoGolpe } from '../../data/basicos-do-arsenal';
import { TAU } from '../vfx/formas-extraordinarias';
import type { V } from '../cena3d/ponto3d';
import { anelDoEixo, eixoDe, elos, penas, pontaDeFlecha, type Eixo, type Traco } from './base';

/** A cor da aura: a mesma do impacto da arma (render/vfx/familias/armas.ts), mais viva. */
export const CORES_DO_ARSENAL: Readonly<Record<string, number>> = {
  espada_curta: 0xcfe2f0, espada: 0xd8ecff, machado: 0xff8a70, lanca: 0xc4d8f5, montante: 0xa8d4e0, clava: 0xf0a05c, sabre: 0xc8ecff,
  mangual: 0xa9c0de, rapieira: 0xffdb52, garras: 0xf0c79a, serrilha: 0x9fe0dc, ossada: 0xf5e8c0, espinheiro: 0xa6e05a,
  gemeas: 0xffd590, raizame: 0xc9a45c, presa: 0xfff0cc, rochedo: 0xc9bba6, vendaval: 0x9df5dc,
  cajado: 0xa078ff, cajado_aprendiz: 0xa078ff, praga: 0x74e89a, foice: 0xa8c0d8, cova: 0xd89a58, lamento: 0xa6dcff, sanguineo: 0xff3c50,
  espectro: 0xcfeaff, colheita: 0xe8cf7a,
  tomo_aprendiz: 0xb9a8ff, tomo: 0x9b8cff, codice: 0xf39c12, mares: 0x5dade2, estelar: 0xf7dc6f, prisma: 0xd7a2f0, espelhos: 0xd2b4de,
  orbital: 0x85c1e9, vazio: 0x9c5fd0,
};

/** O comprimento da aura em voo, em células. */
const COMPRIMENTO: Readonly<Record<string, number>> = {
  lanca: 1.6, montante: 1.45, machado: 1.05, clava: 1.05, mangual: 1.05, rapieira: 1.25, sabre: 1.15, espada: 1.15, espada_curta: 0.95,
  garras: 0.72, serrilha: 0.74, ossada: 0.76, espinheiro: 0.74, gemeas: 0.72, raizame: 0.74, presa: 0.72, rochedo: 0.78, vendaval: 0.74,
  foice: 1.25, colheita: 1.3,
};
export const comprimentoDaAura = (id: string): number => COMPRIMENTO[id] ?? 1.25;

/**
 * Quanto a arma vira no plano dela para a ponta ir na frente (radianos). Quase todas têm a ponta no alto; a foice morde
 * com o bico da lâmina, que fica de lado, e a bola do mangual pende da corrente.
 */
const VIRADA: Readonly<Record<string, number>> = { foice: -1.05, colheita: 1.05, mangual: -0.6 };
export const viradaDaAura = (id: string): number => VIRADA[id] ?? 0;

const sen = Math.sin, cos = Math.cos;

/** O que a aura rasga no ar: o vento da lâmina, os riscos paralelos das garras e o fio de alma do cajado. */
export function esteiraDaAura(tr: Traco, no: V, ang: number, arma: ArmaDoGolpe, percorrido: number): void {
  const { m, t, simples } = tr;
  const cor = CORES_DO_ARSENAL[arma.id] ?? 0xdfe6ea, p = eixoDe(no, ang);
  const corpo = comprimentoDaAura(arma.id), cauda = Math.min(1.3, percorrido);
  if (cauda <= 0.05) return;
  if (arma.familia === 'garras') {
    for (const l of [-1, 0, 1]) {
      const y = l * 0.13, treme = 0.03 * sen(t * 17 + l * 2);
      m.fio(p(-corpo * 0.5 - cauda, y * 1.6 + treme), p(-corpo * 0.35, y), 0.01, cor, 0.75, 0.075);
      m.fio(p(-corpo * 0.5 - cauda * 0.7, y * 1.5 + treme), p(-0.1, y), 0.004, 0xffffff, 0.7, 0.026);
    }
    return;
  }
  if (arma.familia === 'cajado') {
    // Dois fios de alma trançados, com os nós que vão cair no solo do cajado.
    const n = simples ? 4 : 12, fim = corpo * 0.75 + cauda;
    for (const fase of [0, Math.PI]) {
      const ponto = (k: number) => {
        const u = k / n, g = u * 9 - t * 9 + fase, r = 0.05 + 0.15 * u;
        return p(-corpo * 0.3 - (fim - corpo * 0.3) * u, r * cos(g), r * sen(g));
      };
      let a = ponto(0);
      for (let k = 1; k <= n; k++) {
        const b = ponto(k), u = k / n;
        m.fio(a, b, 0.075 * (1 - u) + 0.015, cor, 0.7 * (1 - u));
        a = b;
      }
    }
    for (let i = 0; i < (simples ? 1 : 3); i++) {
      const u = (t * 1.6 + i / 3) % 1;
      m.brilho(p(-corpo * 0.5 - u * cauda, 0.12 * sen(i * 2.4 + t * 8), -0.25 * u), 0.085 * (1 - u) + 0.02, cor, 0.85 * (1 - u));
    }
    return;
  }
  // A lâmina: o fio dela aberto em dois lábios de vento que se fecham atrás, e o risco branco da ponta.
  for (const l of [-1, 1]) {
    const meio = p(-corpo * 0.55, l * 0.2, 0.02);
    m.fio(p(0.06), meio, 0.012, cor, 0.55, 0.055);
    m.fio(meio, p(-corpo * 0.75 - cauda, l * 0.05), 0.055, cor, 0.5, 0);
  }
  m.fio(p(0.1), p(-corpo * 0.7 - cauda * 1.1), 0.03, 0xffffff, 0.55, 0);
  if (!simples) anelDoEixo(m, p, -0.18 - ((t * 2.2) % 0.5), 0.1 + 0.16 * ((t * 4.4) % 1), 0.016, cor, 0.5 * (1 - ((t * 4.4) % 1)), 10);
}

const tinta = (escura: number, cor: number, luz: number) => ({ escura, cor, luz });
const haste = (tr: Traco, p: Eixo, cor: number, sombra: number, largura = 0.04) => {
  tr.m.fio(p(-0.56), p(-0.08), largura + 0.035, sombra);
  tr.m.fio(p(-0.56), p(-0.08), largura, cor);
};
const losango = (tr: Traco, p: Eixo, x: number, y: number, c: number, l: number, cor: number, alpha: number) => {
  tr.m.quad(p(x + c, y, 0.02), p(x, y + l, 0.02), p(x - c, y, 0.02), p(x, y - l, 0.02), cor, alpha);
};

/** A flecha do livro: a haste, a ponta e as penas são da matéria do tomo. */
export function flechaDoTomo(tr: Traco, no: V, ang: number, id: string): void {
  const { m, t, simples } = tr;
  const cor = CORES_DO_ARSENAL[id] ?? 0xb9a8ff, p = eixoDe(no, ang);
  m.halo(no, 0.3, cor, 0.5);
  switch (id) {
    case 'tomo':
      // A haste é uma corrente de elos de luz: é a flecha que salta de um para outro.
      elos(tr, p(-0.95), p(-0.1), tinta(0x3a2f78, cor, 0xf0ecff), 1);
      pontaDeFlecha(m, p, 0.28, 0.12, tinta(0x4b3f8a, cor, 0xf4f0ff));
      return;
    case 'codice':
      haste(tr, p, 0x6e3414, 0x1d0d07, 0.055);
      for (let i = 0; i < 3; i++) losango(tr, p, -0.18 - i * 0.14, 0, 0.05, 0.05, 0xffd27a, 0.65 + 0.35 * sen(t * 14 + i));
      pontaDeFlecha(m, p, 0.32, 0.14, tinta(0x5a2408, cor, 0xffe0a0));
      for (let i = 0; i < (simples ? 1 : 4); i++) {
        const u = (t * 2.4 + i / 4) % 1;
        m.fio(p(-0.5 - 0.5 * u, 0.12 * sen(i * 2.1), 0.05), p(-0.62 - 0.5 * u, 0.15 * sen(i * 2.1), 0.05 + 0.22 * u), 0.07 * (1 - u), 0xff8a2a, 1 - u, 0);
      }
      return;
    case 'mares': {
      // A flecha é uma onda: a crista avança e a espuma fica para trás.
      const n = simples ? 4 : 10;
      for (const [l, w, c, k] of [[1, 0.13, 0x1f5f8f, 0.75], [-1, 0.07, cor, 1]] as const) {
        let a = p(-0.1);
        for (let i = 1; i <= n; i++) {
          const u = i / n, b = p(-0.1 - 0.8 * u, l * 0.1 * sen(u * 7 - t * 14) * u, 0.05 * cos(u * 7 - t * 14) * u);
          m.fio(a, b, w * (1 - u * 0.7), c, k * (1 - u * 0.6));
          a = b;
        }
      }
      for (const l of [-1, 1]) {
        m.face(p(0.18), p(-0.18, l * 0.2, 0.02), p(-0.02, 0, 0.1), cor, 0.95, 0.75, 0.95);
        m.fio(p(0.18), p(-0.18, l * 0.2, 0.02), 0.03, 0xe6f7ff, 1, 0.01);
      }
      for (let i = 0; i < (simples ? 1 : 4); i++) {
        const u = (t * 2 + i / 4) % 1;
        m.halo(p(-0.2 - 0.7 * u, 0.16 * sen(i * 2.6 + t * 5), 0.1 * (1 - u)), 0.06, 0xe6f7ff, 1 - u);
      }
      return;
    }
    case 'estelar': {
      m.fio(p(0), p(-1.1), 0.14, cor, 0.6, 0);
      m.fio(p(0), p(-1.25), 0.045, 0xfff9dc, 1, 0);
      m.brilho(p(0), 0.24 * (1 + 0.2 * sen(t * 18)), 0xffe88a, 1);
      for (let i = 0; i < (simples ? 1 : 4); i++) {
        const u = (t * 1.7 + i / 4) % 1;
        m.brilho(p(-0.15 - 0.95 * u, 0.13 * sen(i * 4), 0.08 * cos(i * 3)), 0.06 * (1 - u) + 0.01, cor, 1 - u);
      }
      return;
    }
    case 'prisma':
      // O vidro na ponta abre a luz em cores atrás dele.
      [0xff6b6b, 0xffc36b, 0x8bff6b, 0x6bcbff, 0xb07bff].forEach((c, i) => { m.fio(p(-0.12), p(-1, (i - 2) * 0.085), 0.05, c, 0.85, 0.012); });
      for (const l of [-1, 1]) m.lasca(p(-0.14, l * 0.14), p(-0.14, 0, -0.06), p(0.2), p(-0.06, 0, 0.12), 0xb993d8, l > 0 ? 0xffffff : 0xe7d2fa, 0.92);
      return;
    case 'espelhos':
      haste(tr, p, 0xf5eef8, 0x7d6390, 0.028);
      for (const l of [-1, 1]) m.lasca(p(-0.26, l * 0.11), p(-0.34), p(0.18), p(-0.1, 0, 0.07), 0xb79ccb, l > 0 ? 0xffffff : cor, 1);
      penas(m, p, 0.5, 0.11, cor, 0.85);
      losango(tr, p, -0.42, 0.17 * sen(t * 5), 0.09, 0.04, 0xffffff, 0.7);
      return;
    case 'orbital':
      haste(tr, p, 0xdff1ff, 0x36597a, 0.032);
      pontaDeFlecha(m, p, 0.24, 0.1, tinta(0x274560, cor, 0xf0f9ff));
      anelDoEixo(m, p, -0.26, 0.19, 0.012, cor, 0.6);
      for (let i = 0; i < 3; i++) {
        const a = t * 11 + (i * TAU) / 3;
        m.halo(p(-0.26, 0.19 * cos(a), 0.19 * sen(a)), 0.075, 0xf0f9ff, 1);
      }
      return;
    case 'vazio':
      // Um rasgo: o miolo é preto e só a beira brilha.
      for (const l of [-1, 1]) {
        m.face(p(0.2), p(-0.14, l * 0.13), p(-0.85), 0x0b0512, 1, 1, 0.9);
        m.fio(p(0.2), p(-0.14, l * 0.13), 0.02, cor, 1, 0.045);
        m.fio(p(-0.14, l * 0.13), p(-0.9), 0.045, cor, 0.95, 0);
      }
      for (let i = 0; i < (simples ? 1 : 4); i++) {
        const u = (t * 2.2 + i / 4) % 1, a = i * 2.2 + t * 4;
        m.fio(p(-0.1 + 0.32 * (1 - u) * cos(a), 0.3 * (1 - u) * sen(a)), p(-0.1 + 0.2 * (1 - u) * cos(a + 0.4), 0.2 * (1 - u) * sen(a + 0.4)), 0.035, 0xcfa3ea, u, 0.005);
      }
      return;
    default:
      haste(tr, p, 0xe9e2ff, 0x4b3f8a, 0.028);
      pontaDeFlecha(m, p, 0.26, 0.09, tinta(0x4b3f8a, cor, 0xffffff));
      penas(m, p, 0.5, 0.1, cor, 0.85);
  }
}
