// A mira de precisão e a Linha do Espelho na tela (26/12/2026, D-251). A mira é uma corda de luz esticada no chão: a faixa
// tem a largura real do tiro, a ponta anda até o alcance de agora, os pontos marcam até onde ela ainda vai e, com a corda
// toda puxada, a linha inteira acende. As pontas que o tiro vai absorver ficam em contas junto do arco.

import { elevar, type V } from '../cena3d/ponto3d';
import type { P } from '../vfx/cena';
import { saturar, TAU } from '../vfx/formas-extraordinarias';
import { ALTURA_DO_VOO, eixoDe, pontaDeFlecha, type Traco } from './base';
import type { Tinta } from './materia';

const CHAO = 0.07;
const BRANCO = 0xffffff;

export interface LinhaDaMira {
  em: P;
  ang: number;
  /** O alcance de agora e o da corda toda puxada, em células. */
  alcance: number;
  ate: number;
  carga: number;
  largura: number;
  tinta: Tinta;
  contas: readonly Tinta[];
  /** O alvo que a linha segue (null: solta ou na mão do jogador). */
  alvo: P | null;
  /** Quem vê: o dono vê a linha toda; os outros, só o arco se enchendo e o começo dela. */
  inteira: boolean;
}

export function desenharMira(tr: Traco, l: LinhaDaMira): void {
  const { m, t, simples } = tr, { cor, luz, escura } = l.tinta;
  const p = eixoDe(m.no(l.em, CHAO), l.ang), plena = l.carga >= 1, w = l.largura;
  // O arco: a luz converge para a mão enquanto a corda é puxada.
  const mao = eixoDe(m.no(l.em, ALTURA_DO_VOO + 0.12), l.ang)(0.42);
  m.halo(mao, 0.2 + 0.24 * l.carga, cor, 0.35 + 0.5 * l.carga);
  for (let i = 0; i < (simples ? 2 : 6); i++) {
    const g = (i / 6) * TAU + t * 2, u = 1 - ((t * 1.9 + i / 6) % 1);
    const r = 0.16 + 0.5 * u, q = eixoDe(mao, l.ang + g);
    m.fio(q(r), q(r * 0.55), 0.012, luz, (1 - u) * (0.4 + 0.6 * l.carga), 0.032);
  }
  if (plena) m.brilho(mao, 0.17 + 0.04 * Math.sin(t * 20), luz, 1);
  const fim = l.inteira ? l.alcance : Math.min(1.6, l.alcance), forca = l.inteira ? 1 : 0.4, inicio = 0.55;
  if (fim <= inicio) return;
  const brilho = (0.45 + 0.4 * l.carga + (plena ? 0.15 * Math.sin(t * 14) : 0)) * forca;
  for (const s of [-1, 1]) {
    m.fio(p(inicio, s * w * 0.35), p(inicio + 0.7, s * w), 0.02, cor, brilho * 0.6, 0.04);
    m.fio(p(inicio + 0.7, s * w), p(Math.max(inicio + 0.7, fim - 0.3), s * w), 0.04, cor, brilho);
    // A faixa: acesa junto da linha, sumindo para o meio.
    m.face(p(inicio + 0.7, s * w), p(fim, s * w), p(fim, 0), cor, brilho * 0.24, brilho * 0.42, brilho * 0.12);
    m.face(p(inicio + 0.7, s * w), p(fim, 0), p(inicio + 0.4, 0), cor, brilho * 0.24, brilho * 0.12, 0);
  }
  // A corda, esticada do arco até a ponta. O brilho corre por ela, mais depressa com a carga.
  const passo = 0.62, corre = (t * (1.6 + 3 * l.carga)) % passo;
  m.fio(p(inicio), p(fim), 0.075, escura, brilho * 0.5, 0.05);
  m.fio(p(inicio), p(fim), 0.02, luz, brilho * 0.5, 0.045);
  // As pontas de luz crescem e acendem no caminho até o alvo.
  for (let x = inicio + corre; x < fim; x += passo) {
    const u = (x - inicio) / Math.max(0.1, fim - inicio), abre = w * (0.3 + 0.32 * u), a = brilho * (0.45 + 0.75 * u);
    for (const s of [-1, 1]) {
      m.fio(p(x), p(x - 0.24, s * abre), 0.085, escura, a * 0.45, 0.02);
      m.fio(p(x), p(x - 0.24, s * abre), 0.045, luz, a, 0.008);
    }
  }
  if (!l.inteira) return;
  const bico = (f: number, s = 0, a = 0) => p(fim + 0.22 + f, s, a);
  pontaDeFlecha(m, bico, 0.46, w * 0.62, l.tinta, 0.75 + 0.25 * l.carga);
  for (const s of [-1, 1]) m.fio(p(fim - 0.3, s * w), bico(-0.02), 0.045, plena ? BRANCO : cor, brilho * 1.2);
  if (plena) m.brilho(elevar(bico(0), 0.06), 0.24, luz, 0.7 + 0.3 * Math.sin(t * 16));
  // O que falta puxar.
  if (!plena) {
    for (let x = fim + 0.55; x < l.ate; x += 0.45) m.fio(p(x), p(x + 0.12), 0.055, cor, 0.55);
    for (const s of [-1, 1]) m.fio(p(l.ate, s * w), p(l.ate, s * w * 0.35), 0.045, cor, 0.6);
  }
  l.contas.forEach((c, i) => {
    const u = p(0.62 + i * 0.3, 0, 0.1 + 0.035 * Math.sin(t * 6 + i));
    m.halo(u, 0.17, c.cor, 0.7);
    pontaDeFlecha(m, eixoDe(u, l.ang), 0.2, 0.09, c, 1, 0.1);
  });
  if (l.alvo) colchetes(tr, l.alvo, 0.62 - 0.12 * l.carga, l.tinta, plena);
}

/** Os quatro colchetes que se fecham em quem a linha segue. */
export function colchetes(tr: Traco, em: P, r: number, tinta: Tinta, forte: boolean): void {
  const { m, t } = tr, giro = Math.PI / 4 + (forte ? t * 1.6 : 0.12 * Math.sin(t * 5));
  for (let i = 0; i < 4; i++) {
    const p = eixoDe(m.no(em, CHAO), giro + (i * Math.PI) / 2);
    for (const s of [-1, 1]) {
      m.fio(p(r), p(r * 0.74, s * r * 0.3), 0.075, tinta.escura, 0.7);
      m.fio(p(r), p(r * 0.74, s * r * 0.3), 0.045, forte ? tinta.luz : tinta.cor, 1);
    }
  }
}

/** A corda estala: entre soltar o botão e a flecha sair, a linha inteira fecha num risco. `u` de 0 a 1. */
export function desenharEstalo(tr: Traco, em: P, ang: number, alcance: number, largura: number, tinta: Tinta, u: number): void {
  const { m } = tr, p = eixoDe(m.no(em, CHAO), ang), w = largura * (1 - u) ** 2;
  for (const s of [-1, 1]) m.fio(p(0.5, s * w * 0.5), p(alcance, s * w), 0.05, tinta.cor, 1 - u * 0.5);
  m.fio(p(0.5), p(alcance), 0.05 + 0.1 * u, tinta.luz, 0.5 + 0.5 * u, 0);
  m.brilho(eixoDe(m.no(em, ALTURA_DO_VOO + 0.12), ang)(0.45), 0.16 + 0.2 * u, tinta.luz, 1);
}

/** O verde de água do espelho: nenhuma forma nem elemento usa esta cor. */
export const TINTA_DO_ESPELHO: Tinta = { escura: 0x1f6f66, cor: 0x7df0d2, luz: 0xf2fffb };

export interface VeuDoEspelho {
  meio: P;
  dirX: number;
  dirY: number;
  celulas: number;
  /** Segundos de pé e segundos que faltam. */
  idade: number;
  falta: number;
}

/** As células encantadas: um painel de vidro em pé para cada uma, atravessados no caminho do tiro. */
export function desenharEspelho(tr: Traco, e: VeuDoEspelho): void {
  const { m, t, simples } = tr, { cor, luz, escura } = TINTA_DO_ESPELHO, ang = Math.atan2(e.dirY, e.dirX);
  const some = saturar(e.falta / 0.45);
  for (let i = 0; i < e.celulas; i++) {
    const lado = i - (e.celulas - 1) / 2;
    // Os painéis se erguem do meio para as pontas, com um pequeno excesso.
    const u = saturar((e.idade - Math.abs(lado) * 0.06) / 0.24), sobe = u >= 1 ? 1 : Math.sin(u * Math.PI * 0.62) / Math.sin(Math.PI * 0.62);
    if (u <= 0) continue;
    const alpha = some * (0.75 + 0.25 * u), alto = 1.35 * sobe;
    const centro = m.no({ x: e.meio.x - e.dirY * lado, y: e.meio.y + e.dirX * lado }, 0.05), p = eixoDe(centro, ang), g = 0.45;
    // O chão da célula: a borda e o fio de prata que liga uma à outra.
    const q = [p(-0.47, -0.47), p(0.47, -0.47), p(0.47, 0.47), p(-0.47, 0.47)] as const;
    m.quad(q[0], q[1], q[2], q[3], escura, 0.42 * alpha);
    for (const [a, b] of [[q[0], q[1]], [q[1], q[2]], [q[2], q[3]], [q[3], q[0]]] as const) m.fio(a, b, 0.038, cor, 0.8 * alpha);
    // O vidro: claro nas beiras e quase nada no meio, para o tiro e quem está atrás continuarem à vista.
    const meio = p(0, 0, alto * 0.5), c = [p(0, -g), p(0, g), p(0, g, alto), p(0, -g, alto)] as const;
    for (const [a, b] of [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]] as const) {
      m.face(a, b, meio, cor, 0.42 * alpha, 0.42 * alpha, 0.05);
      m.fio(a, b, 0.055, escura, alpha);
      m.fio(a, b, 0.026, luz, alpha);
    }
    // O losango dobrado: o sinal de que um vira dois.
    for (const s of [-1, 1]) {
      const d = (y: number, h: number): V => p(0, s * 0.13 + y * 0.17, alto * 0.5 + h * 0.3);
      for (const [a, b] of [[d(1, 0), d(0, 1)], [d(0, 1), d(-1, 0)], [d(-1, 0), d(0, -1)], [d(0, -1), d(1, 0)]] as const) m.fio(a, b, 0.032, luz, alpha);
    }
    if (!simples) {
      // O reflexo que escorrega pelo vidro, defasado de um painel para o outro.
      const r = ((t * 0.55 + i * 0.23) % 1.6) - 0.3;
      if (r > 0 && r < 1) m.fio(p(0.01, -g + 2 * g * r * 0.75, 0.05), p(0.01, -g + 2 * g * (r * 0.75 + 0.22), alto), 0.11, luz, 0.5 * alpha * Math.sin(r * Math.PI));
      const v = (t * 0.7 + i * 0.37) % 1;
      m.brilho(p(0, g * Math.sin(i * 5 + t), alto * v), 0.06, luz, alpha * (1 - v));
    }
  }
}

/** Um tiro passou pelo vidro: a batida racha a luz em dois, um para cada lado. `u` de 0 a 1. */
export function desenharDobra(tr: Traco, no: V, ang: number, u: number): void {
  const { m, simples } = tr, { cor, luz } = TINTA_DO_ESPELHO, a = 1 - u, p = eixoDe(no, ang);
  m.brilho(no, 0.34 * a, luz, a);
  for (const s of [-1, 1]) {
    const y = s * (0.1 + 0.42 * u), r = 0.13 + 0.26 * u;
    const d = (k: number, h: number): V => p(0, y + k * r, h * r * 1.2);
    for (const [q, w] of [[d(1, 0), d(0, 1)], [d(0, 1), d(-1, 0)], [d(-1, 0), d(0, -1)], [d(0, -1), d(1, 0)]] as const) m.fio(q, w, 0.05 * a + 0.01, u < 0.4 ? luz : cor, a);
  }
  for (let i = 0; i < (simples ? 0 : 8); i++) {
    const g = (i / 8) * TAU, r = 0.15 + 0.6 * u;
    m.lasca(p(0.05, r * Math.cos(g), r * Math.sin(g)), p(0, r * Math.cos(g + 0.16), r * Math.sin(g + 0.16)), p(0.16 * u, (r + 0.17) * Math.cos(g + 0.08), (r + 0.17) * Math.sin(g + 0.08) - 0.3 * u * u), p(0, r * Math.cos(g + 0.08), r * Math.sin(g + 0.08)), cor, luz, a);
  }
}
