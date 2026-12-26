// De que é feito o tiro (26/12/2026, D-251): a fita que ele deixa no ar e a onda que ele solta, uma para cada elemento. O
// fogo lambe, o gelo estilhaça, o raio quebra em ângulos, o veneno pinga, a mente ondula em par, a terra ergue lajes, as
// trevas fecham garras, o sagrado abre losangos e o vento enrola. Desenho em células, para as duas cenas.

import type { Elemento } from '../../combat/elementos';
import { elevar, local, type V } from '../cena3d/ponto3d';
import type { P } from '../vfx/cena';
import { saturar, TAU } from '../vfx/formas-extraordinarias';
import type { PincelDoArqueiro } from './pincel';

export type Materia = 'fisico' | Elemento;
export interface Tinta { escura: number; cor: number; luz: number }

export const TINTAS: Readonly<Record<Materia, Tinta>> = {
  fisico: { escura: 0x5a4632, cor: 0xe0c890, luz: 0xfff6dc },
  fogo: { escura: 0x6a1f0c, cor: 0xff6a1f, luz: 0xffd873 },
  gelo: { escura: 0x2f6f9f, cor: 0x7fd0ff, luz: 0xf1fcff },
  raio: { escura: 0x5a4a9a, cor: 0xffd63a, luz: 0xfffbe0 },
  veneno: { escura: 0x1d4a22, cor: 0x58d65d, luz: 0xd8ff8a },
  psiquico: { escura: 0x4b1a66, cor: 0xe070ff, luz: 0xffdcff },
  terra: { escura: 0x4a3420, cor: 0xc08a4a, luz: 0xf0d09a },
  trevas: { escura: 0x150a22, cor: 0x7a3fc0, luz: 0xc79aff },
  sagrado: { escura: 0x8a6a2a, cor: 0xffdf7a, luz: 0xfffbe6 },
  vento: { escura: 0x4f8f8a, cor: 0x9af0dc, luz: 0xf4fffd },
};

/** Um acaso que se repete (0 a 1). */
export const varia = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

export const entreV = (a: V, b: V, u: number): V => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + (b.h - a.h) * u });

interface Trama {
  fios: number;
  /** O desvio do fio `i` no ponto `u` (0 na cauda, 1 na ponta), em vezes a largura. */
  lado: (u: number, t: number, i: number, k: number) => number;
  alto: (u: number, t: number, i: number, k: number) => number;
  grosso: number;
  contas?: 'lasca' | 'gota' | 'losango' | 'laje' | 'brasa';
}

const sen = Math.sin, cos = Math.cos;
const quebra = (t: number, i: number, k: number) => varia(Math.floor(t * 18) * 7 + i * 31 + k * 3.7) * 2 - 1;
const TRAMAS: Readonly<Record<Materia, Trama>> = {
  fisico: { fios: 1, lado: () => 0, alto: () => 0, grosso: 0.5 },
  fogo: { fios: 3, lado: (u, t, i) => (1 - u) * sen(u * 8 - t * 15 + i * 2.1), alto: (u, t, i) => (1 - u) * (0.6 + 0.5 * sen(t * 11 + i)), grosso: 1.2, contas: 'brasa' },
  gelo: { fios: 1, lado: () => 0, alto: () => 0, grosso: 0.8, contas: 'lasca' },
  raio: { fios: 2, lado: (u, t, i, k) => 1.3 * quebra(t, i, k) * sen(u * Math.PI), alto: (u, t, i, k) => 1.1 * quebra(t, i + 5, k) * sen(u * Math.PI), grosso: 0.6 },
  veneno: { fios: 2, lado: (u, t, i) => 0.6 * sen(u * 6 - t * 6 + i * 3), alto: (u) => -0.7 * (1 - u) ** 2, grosso: 1.1, contas: 'gota' },
  psiquico: { fios: 2, lado: (u, t, i) => cos(u * 9 - t * 9 + i * Math.PI), alto: (u, t, i) => 0.8 * sen(u * 9 - t * 9 + i * Math.PI), grosso: 0.7 },
  terra: { fios: 1, lado: () => 0, alto: () => 0, grosso: 0.7, contas: 'laje' },
  trevas: { fios: 4, lado: (u, t, i) => (1 - u * 0.6) * sen(u * 4 - t * 5 + i * 1.7), alto: (u, t, i) => (1 - u) * cos(t * 4 + i * 2), grosso: 2 },
  sagrado: { fios: 1, lado: () => 0, alto: () => 0, grosso: 0.8, contas: 'losango' },
  vento: { fios: 3, lado: (u, t, i) => 1.3 * (1.1 - u) * cos(u * 11 - t * 13 + i * 2.1), alto: (u, t, i) => 1.3 * (1.1 - u) * sen(u * 11 - t * 13 + i * 2.1), grosso: 0.45 },
};

/** A fita do elemento de `a` (a cauda) a `b` (a ponta), com `r` de folga em volta do eixo. */
export function fita(m: PincelDoArqueiro, mat: Materia, a: V, b: V, t: number, alpha: number, r: number, simples: boolean): void {
  const { escura, cor, luz } = TINTAS[mat];
  const f = TRAMAS[mat];
  const n = simples ? 4 : 10;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  for (let i = 0; i < (simples ? 1 : f.fios); i++) {
    const ponto = (k: number) => {
      const u = k / n;
      return local(entreV(a, b, u), ang, 0, r * f.lado(u, t, i, k), r * f.alto(u, t, i, k));
    };
    let p = ponto(0);
    for (let k = 1; k <= n; k++) {
      const q = ponto(k), u = k / n;
      m.fio(p, q, 0.1 * f.grosso * u + 0.02, mat === 'trevas' ? escura : cor, alpha * u * (i ? 0.62 : 0.85));
      if (!i || mat === 'raio' || mat === 'psiquico') m.fio(p, q, 0.032 * u + 0.008, luz, alpha * u);
      p = q;
    }
  }
  if (!f.contas) return;
  const contas = simples ? 2 : 6;
  for (let i = 0; i < contas; i++) {
    const u = (varia(i * 5.3) + t * (f.contas === 'lasca' || f.contas === 'losango' ? 0.6 : 1.4)) % 1;
    const s = i % 2 ? 1 : -1, vida = alpha * Math.min(1, 4 * u * (1 - u) + 0.15);
    const no = local(entreV(a, b, u), ang, 0, s * r * (0.4 + varia(i)), r * (varia(i * 3.1) - 0.4));
    if (f.contas === 'lasca') m.lasca(local(no, ang, -0.1, 0.035, 0), local(no, ang, -0.1, -0.035, 0), local(no, ang, 0.13, s * 0.07, 0.04), elevar(no, 0.045), escura, luz, vida);
    else if (f.contas === 'laje') m.lasca(local(no, ang, -0.07, 0.06, -0.03), local(no, ang, 0.07, 0.04, 0), local(no, ang, 0, -0.09, 0.05), elevar(no, 0.08), escura, cor, vida);
    else if (f.contas === 'gota') {
      const cai = elevar(no, -0.45 * (1 - u) ** 2);
      m.fio(elevar(cai, 0.09), cai, 0.02, luz, vida, 0.065);
    } else if (f.contas === 'losango') m.brilho(no, 0.075, luz, vida);
    else m.fio(no, elevar(no, 0.12 * (1 - u) + 0.03), 0.045, luz, vida, 0);
  }
}

/** O raio da área na direção `a`: a regra é um quadrado de `r` células; a borda acompanha, com os cantos redondos. */
export const bordaDaArea = (a: number, r: number): number => (r + 0.45) / Math.pow(Math.abs(cos(a)) ** 4 + Math.abs(sen(a)) ** 4, 0.25);

/** A onda do elemento que se abre de `centro` até `raio` células, com o que cada um deixa na crista. `t` de 0 a 1. */
export function ondaDaMateria(m: PincelDoArqueiro, mat: Materia, centro: P, raio: number, t: number, semente: number, simples: boolean, forca = 1): void {
  const { escura, cor, luz } = TINTAS[mat];
  const abre = 1 - (1 - t) ** 3, alpha = saturar((1 - t) * 1.7) * forca;
  if (alpha <= 0) return;
  const n = simples ? 16 : 36;
  const giro = mat === 'vento' ? t * 3 : 0;
  const no = (a: number, k: number, h: number): V => {
    const tremor = mat === 'raio' ? 0.13 * (varia(a * 9 + Math.floor(t * 12)) - 0.5) : mat === 'psiquico' ? 0.05 * sen(a * 7 + t * 14) : mat === 'trevas' ? 0.07 * sen(a * 5 - t * 8) : 0;
    const r = bordaDaArea(a, raio) * k * (1 + tremor);
    return m.no({ x: centro.x + cos(a) * r, y: centro.y + sen(a) * r }, h);
  };
  const meio = m.no(centro, 0.05);
  const aneis = mat === 'psiquico' && !simples ? [1, 0.68, 0.4] : [1];
  for (const anel of aneis) {
    let p = no(0, abre * anel, 0.07), dentro = no(0, abre * anel * 0.72, 0.05);
    for (let i = 1; i <= n; i++) {
      const a = (i / n) * TAU, q = no(a, abre * anel, 0.07), qd = no(a, abre * anel * 0.72, 0.05);
      m.fio(p, q, 0.13, mat === 'trevas' ? escura : cor, alpha * 0.62);
      m.fio(p, q, 0.036, luz, alpha);
      if (anel === 1) {
        // A cortina some para dentro: quem está na área continua à vista.
        m.face(p, q, dentro, cor, alpha * 0.34, alpha * 0.34, 0);
        m.face(q, qd, dentro, cor, alpha * 0.34, 0, 0);
      }
      p = q;
      dentro = qd;
    }
  }
  m.halo(elevar(meio, 0.35), 0.75 * (1 - t) + 0.2, cor, alpha * 0.8);
  const pecas = simples ? 6 : 8 + Math.round(raio * 4);
  for (let i = 0; i < pecas; i++) {
    const a = (i / pecas) * TAU + varia(semente + i) * 0.4 + giro, s = 0.7 + 0.6 * varia(semente * 3 + i);
    const base = no(a, abre * (0.9 + 0.1 * varia(i)), 0.03);
    const sobe = s * (1 - t) * (0.35 + t);
    switch (mat) {
      case 'fogo':
        m.lasca(local(base, a, 0, -0.13, 0), local(base, a, 0, 0.13, 0), local(base, a, -0.12, 0.09 * sen(t * 19 + i), 0.85 * sobe), local(base, a, 0.05, 0, 0.2 * sobe), cor, luz, alpha);
        break;
      case 'gelo':
        m.lasca(local(base, a, -0.05, -0.09, 0), local(base, a, -0.05, 0.09, 0), local(base, a, 0.34 * s, 0, 0.62 * s * saturar(t * 6)), local(base, a, 0.12, 0, 0.32 * s), escura, luz, alpha);
        break;
      case 'terra':
        m.lasca(local(base, a, -0.08, -0.17, 0), local(base, a, -0.08, 0.17, 0), local(base, a, 0.12, 0.06, 0.55 * s * saturar(t * 7) * (1 - t * 0.5)), local(base, a, 0.14, 0, 0.17), escura, cor, alpha);
        break;
      case 'raio': {
        if (i % 2) break;
        let de = elevar(meio, 0.3);
        for (let k = 1; k <= 4; k++) {
          const para = k === 4 ? elevar(base, 0.05) : local(entreV(elevar(meio, 0.3), base, k / 4), a, 0, 0.5 * (varia(i * 9 + k + Math.floor(t * 14)) - 0.5), 0.3 * varia(i + k));
          m.fio(de, para, 0.09, cor, alpha * 0.5);
          m.fio(de, para, 0.032, luz, alpha);
          de = para;
        }
        break;
      }
      case 'veneno':
        m.fio(elevar(base, 0.75 * sobe + 0.05), elevar(base, 0.75 * sobe - 0.08), 0.03, luz, alpha, 0.1 * s);
        m.halo(elevar(base, 0.1), 0.17 * s, cor, alpha * 0.8);
        break;
      case 'trevas': {
        const junta = local(base, a, -0.18, 0.1, 0.62 * s * (1 - t));
        m.fio(base, junta, 0.13, escura, alpha, 0.08);
        m.fio(junta, local(base, a, -0.52, 0.02, 0.3 * (1 - t)), 0.08, escura, alpha, 0);
        m.fio(base, junta, 0.025, luz, alpha * 0.8, 0);
        break;
      }
      case 'sagrado': {
        const topo = elevar(base, 0.95 * s * (1 - t));
        m.fio(base, topo, 0.07, cor, alpha * 0.6, 0);
        m.lasca(local(base, a, 0, -0.08, 0.16), local(base, a, 0, 0.08, 0.16), elevar(base, 0.36), local(base, a, 0.05, 0, 0.2), cor, luz, alpha);
        break;
      }
      case 'psiquico':
        if (i % 2) m.brilho(elevar(base, 0.25 + 0.35 * t), 0.09 * s, cor, alpha);
        break;
      case 'vento':
        m.fio(base, local(base, a, -0.2, -0.45, 0.16 * s), 0.05, luz, alpha * 0.85, 0);
        m.fio(local(base, a, -0.2, 0, 0.1), local(base, a, -0.5, -0.4, 0.3 * s), 0.035, cor, alpha * 0.7, 0);
        break;
      default:
        m.fio(base, elevar(base, 0.2 * sobe), 0.04, luz, alpha, 0);
    }
  }
}
