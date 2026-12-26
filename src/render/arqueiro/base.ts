// O que os desenhos do Arqueiro dividem (26/12/2026, D-251): o quadro, as cores de cada forma e as peças que se repetem.

import type { Habilidade } from '../../combat/habilidades';
import type { FormaDePrecisao } from '../../combat/precisao';
import { local, tela, type V } from '../cena3d/ponto3d';
import type { P } from '../vfx/cena';
import { TAU } from '../vfx/formas-extraordinarias';
import { TINTAS, type Materia, type Tinta } from './materia';
import type { PincelDoArqueiro } from './pincel';

/** A altura do voo em células: na tela, a mesma dos outros projéteis (ALTURA_NO_AR, em render/particulas.ts). */
export const ALTURA_DO_VOO = 0.46;

export interface Traco {
  m: PincelDoArqueiro;
  /** Segundos. Parado (zero) com o movimento reduzido. */
  t: number;
  simples: boolean;
}

/** A tinta de cada forma sem elemento; o olho e a herança vestem a do elemento deles. */
const DA_FORMA: Readonly<Record<FormaDePrecisao, Tinta>> = {
  arremesso: { escura: 0x6b3f10, cor: 0xffc94a, luz: 0xfff4cf },
  leque: { escura: 0x2f5f86, cor: 0xa9e4ff, luz: 0xf4fcff },
  olho: TINTAS.raio,
  pavio: { escura: 0x5a1c10, cor: 0xff7048, luz: 0xffe2a0 },
  corrente: { escura: 0x23502e, cor: 0x9bef8e, luz: 0xf0ffe6 },
  heranca: TINTAS.raio,
};

/** O elemento com que a forma se veste (null nas que têm cor própria). */
export function materiaDe(forma: FormaDePrecisao, elemento: string | null | undefined): Materia | null {
  if (forma !== 'olho' && forma !== 'heranca') return null;
  return elemento && Object.hasOwn(TINTAS, elemento) && elemento !== 'fisico' ? (elemento as Materia) : 'raio';
}
export const tintaDe = (forma: FormaDePrecisao, materia: Materia | null): Tinta => (materia ? TINTAS[materia] : DA_FORMA[forma]);

export const elementoDaHabilidade = (h: Pick<Habilidade, 'runa' | 'elemento'> | null | undefined): string | null => h?.runa ?? h?.elemento ?? null;

/** Um ponto no referencial da flecha: à frente, para o lado e para cima da ponta dela. */
export type Eixo = (frente: number, lado?: number, alto?: number) => V;
export const eixoDe = (no: V, ang: number): Eixo => (frente, lado = 0, alto = 0) => local(no, ang, frente, lado, alto);

/**
 * A onda de proa: uma meia-lua que corre com o voo, na posição `frente`, com as pontas para trás. Fica deitada: um anel em
 * volta do eixo, visto de lado (quem atira de lado na tela), vira um risco em pé.
 */
export function anelDoEixo(m: PincelDoArqueiro, p: Eixo, frente: number, r: number, largura: number, cor: number, alpha: number, n = 12): void {
  let a = p(frente - r * 1.1, -r * 1.3, 0);
  for (let i = 1; i <= n; i++) {
    const u = -1 + (2 * i) / n, b = p(frente - r * 1.1 * u * u, r * 1.3 * u, 0), meio = Math.abs(u - 1 / n);
    m.fio(a, b, largura * (1.25 - 0.8 * meio), cor, alpha * (1 - 0.6 * meio * meio));
    a = b;
  }
}

/** Uma ponta de flecha de quatro faces, com a nervura no alto. */
export function pontaDeFlecha(m: PincelDoArqueiro, p: Eixo, comprimento: number, meia: number, tinta: Tinta, alpha = 1, frente = 0): void {
  const bico = p(frente, 0, 0), dorso = p(frente - comprimento * 0.55, 0, meia * 0.75), base = p(frente - comprimento * 0.72);
  for (const l of [-1, 1]) m.lasca(p(frente - comprimento, l * meia, 0), base, bico, dorso, tinta.escura, l > 0 ? tinta.cor : tinta.luz, alpha);
}

export function penas(m: PincelDoArqueiro, p: Eixo, atras: number, meia: number, cor: number, alpha: number): void {
  for (const l of [-1, 1]) m.quad(p(-atras + 0.16), p(-atras, 0), p(-atras - 0.13, l * meia, 0.03), p(-atras + 0.02, l * meia, 0.03), cor, alpha);
}

/** Um disco virado para a tela (o frasco de pólvora, a íris). */
export function disco(m: PincelDoArqueiro, v: V, r: number, cor: number, alpha: number, n = 12): void {
  let a = tela(v, r, 0);
  for (let i = 1; i <= n; i++) {
    const g = (i / n) * TAU, b = tela(v, r * Math.cos(g), r * Math.sin(g));
    m.face(v, a, b, cor, alpha);
    a = b;
  }
}

/** A corrente de `a` até `b`: elos deitados e de pé, com uma onda que corre por ela. */
export function elos(tr: Traco, a: V, b: V, tinta: Tinta, alpha: number, folga = 0): void {
  const { m, t, simples } = tr;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 0.1) return;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const n = Math.min(60, Math.max(1, Math.round(d / 0.24)));
  const onda = (u: number): V => {
    const v = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + (b.h - a.h) * u - folga * 4 * u * (1 - u) };
    return local(v, ang, 0, 0.05 * Math.sin(u * d * 2.6 - t * 16) * Math.sin(u * Math.PI), 0);
  };
  if (simples) {
    m.fio(a, b, 0.09, tinta.escura, alpha);
    m.fio(a, b, 0.035, tinta.luz, alpha);
    return;
  }
  for (let i = 0; i < n; i++) {
    const p = eixoDe(onda((i + 0.5) / n), ang), c = Math.min(0.17, (d / n) * 0.66);
    const deitado = i % 2 === 0;
    let de = p(c, 0, 0);
    for (let k = 1; k <= 6; k++) {
      const g = (k / 6) * TAU, r = 0.062 * Math.sin(g), para = deitado ? p(c * Math.cos(g), r, 0) : p(c * Math.cos(g), 0, r);
      m.fio(de, para, 0.058, tinta.escura, alpha * 0.9);
      m.fio(de, para, 0.028, k < 4 ? tinta.luz : tinta.cor, alpha);
      de = para;
    }
  }
}

/** A faísca: riscos que saltam de um ponto. */
export function faiscas(tr: Traco, v: V, r: number, cor: number, alpha: number, n = 5): void {
  const passo = Math.floor(tr.t * 20);
  for (let i = 0; i < (tr.simples ? 2 : n); i++) {
    const g = (passo * 2.399 + i * 1.7) % TAU, k = 0.45 + 0.55 * Math.abs(Math.sin(passo * 3.1 + i * 5));
    tr.m.fio(tela(v, r * 0.2 * Math.cos(g), r * 0.2 * Math.sin(g)), tela(v, r * k * Math.cos(g), r * k * Math.sin(g)), 0.035, cor, alpha, 0);
  }
}

/** Uma seta riscada no chão, de quem empurra para onde o corpo vai. */
export function setaNoChao(m: PincelDoArqueiro, em: P, ang: number, comprimento: number, cor: number, alpha: number): void {
  const p = eixoDe(m.no(em, 0.07), ang), fim = 0.55 + comprimento;
  m.fio(p(0.5), p(fim), 0.05, cor, alpha * 0.8);
  for (const l of [-1, 1]) m.fio(p(fim - 0.2, l * 0.16), p(fim + 0.02), 0.06, cor, alpha);
}


