// Os tiros de precisão em voo (26/12/2026, D-251), cada um com o corpo do que ele faz: o aríete que comprime o ar, o feixe
// de setas que vai se abrir, o olho que gira a íris, a carga com o pavio aceso, o arpão que puxa a corrente desde o arco e a
// flecha feita do elemento herdado. A ponta que a skill deixa nos básicos é a mesma ideia, menor (`adorno`).

import type { FormaDePrecisao } from '../../combat/precisao';
import { elevar, type V } from '../cena3d/ponto3d';
import { saturar, TAU } from '../vfx/formas-extraordinarias';
import { anelDoEixo, disco, eixoDe, elos, faiscas, penas, pontaDeFlecha, tintaDe, type Eixo, type Traco } from './base';
import { fita, ondaDaMateria, TINTAS, varia, type Materia } from './materia';

export interface Voo {
  /** A ponta da flecha e a mão de onde ela saiu. */
  no: V;
  origem: V;
  ang: number;
  /** Quanto já voou, em células. */
  percorrido: number;
}

/** A íris: as pálpebras abertas no rumo do voo, o disco do elemento e a pupila em fenda. */
function iris(tr: Traco, p: Eixo, frente: number, r: number, materia: Materia, alpha: number): void {
  const { m, t, simples } = tr, { escura, cor, luz } = TINTAS[materia], c = p(frente, 0, r * 0.3);
  m.halo(c, r * 2.6, cor, alpha * 0.75);
  disco(m, c, r, escura, alpha);
  disco(m, c, r * 0.78, cor, alpha * 0.95);
  const raios = simples ? 4 : 9;
  for (let i = 0; i < raios; i++) {
    const g = (i / raios) * TAU + t * 4;
    m.fio(p(frente + r * 0.28 * Math.cos(g), r * 0.28 * Math.sin(g), r * 0.4), p(frente + r * 0.74 * Math.cos(g), r * 0.74 * Math.sin(g), r * 0.4), r * 0.1, luz, alpha * 0.9, 0.004);
  }
  m.lasca(p(frente - r * 0.44, 0, r * 0.42), p(frente, r * 0.13, r * 0.42), p(frente + r * 0.44, 0, r * 0.42), p(frente, -r * 0.13, r * 0.42), 0x08060c, 0x08060c, alpha);
  for (const l of [-1, 1]) {
    let a = p(frente - r * 1.9, 0, r * 0.3);
    for (let i = 1; i <= 8; i++) {
      const u = i / 8, b = p(frente - r * 1.9 + 3.8 * r * u, l * r * 1.12 * Math.sin(u * Math.PI), r * 0.3);
      m.fio(a, b, r * 0.2, luz, alpha);
      a = b;
    }
  }
}

function ariete(tr: Traco, p: Eixo, v: Voo, k: number): void {
  const { m, t, simples } = tr, tinta = tintaDe('arremesso', null);
  const cauda = Math.min(1.5, v.percorrido);
  m.halo(p(-0.1), 0.62 * k, tinta.cor, 0.75);
  m.fio(p(-0.2), p(-0.35 - cauda), 0.17 * k, tinta.cor, 0.5, 0);
  m.fio(p(-0.2), p(-0.3 - cauda * 0.8), 0.06 * k, tinta.luz, 1, 0);
  // A cabeça larga, de duas camadas: ela empurra, não fura.
  pontaDeFlecha(m, p, 0.5 * k, 0.27 * k, tinta, 1, 0.08);
  pontaDeFlecha(m, p, 0.3 * k, 0.15 * k, { escura: tinta.cor, cor: tinta.luz, luz: 0xffffff }, 1, 0.14);
  // O ar comprimido fica para trás em anéis que se abrem.
  for (let i = 0; i < (simples ? 1 : 4); i++) {
    const u = (t * 3.2 + i / 4) % 1, longe = 0.15 + u * Math.min(1.7, v.percorrido);
    anelDoEixo(m, p, -longe, (0.16 + 0.34 * u) * k, 0.05 * (1 - u) + 0.01, i % 2 ? tinta.luz : tinta.cor, 1 - u, 14);
  }
  // A terra levanta debaixo dele.
  for (let i = 0; i < (simples ? 0 : 6); i++) {
    const u = (t * 2.7 + varia(i)) % 1, l = i % 2 ? 1 : -1, x = -u * Math.min(1.8, v.percorrido);
    const base = p(x, l * (0.16 + 0.3 * u), -0.5);
    m.lasca(base, p(x - 0.12, l * (0.2 + 0.3 * u), -0.5), p(x - 0.05, l * (0.24 + 0.4 * u), -0.5 + 0.45 * Math.sin(u * Math.PI)), p(x, l * 0.3, -0.4), 0x5a4632, 0xb79a6a, 0.9 * (1 - u));
  }
}

function feixeDeSetas(tr: Traco, p: Eixo, v: Voo, k: number, cheia: boolean): void {
  const { m, t, simples } = tr, tinta = tintaDe('leque', null), n = cheia ? 7 : 5, meio = (n - 1) / 2;
  const tensao = 1 + 0.25 * Math.sin(t * 34);
  m.halo(p(-0.25), 0.42 * k, tinta.cor, 0.6);
  for (let i = 0; i < n; i++) {
    const l = i - meio, recuo = Math.abs(l) * 0.13;
    // As caudas já apontam para onde cada uma vai: o leque está armado, seguro por uma cinta de luz.
    const cabeca = p(-recuo, l * 0.075 * tensao, 0), cauda = p(-recuo - 0.72 * k, l * 0.022, 0);
    m.fio(cauda, cabeca, 0.055, tinta.escura, 0.9);
    m.fio(cauda, cabeca, 0.024, tinta.luz, 1);
    pontaDeFlecha(m, (f, s = 0, a = 0) => p(f - recuo + 0.05, l * 0.075 * tensao + s, a), 0.19 * k, 0.055 * k, tinta);
    if (!simples) m.fio(p(-recuo - 0.75, l * 0.022), p(-recuo - 0.75 - Math.min(0.8, v.percorrido), l * 0.06), 0.03, tinta.cor, 0.6, 0);
  }
  anelDoEixo(m, p, -0.5, 0.11 * tensao, 0.035, tinta.luz, 1, 10);
}

function carga(tr: Traco, p: Eixo, v: Voo, k: number): void {
  const { m, t, simples } = tr, tinta = tintaDe('pavio', null), corpo = p(-0.12), r = 0.17 * k;
  m.fio(p(-0.85), p(-0.2), 0.075, 0x2c1710);
  m.fio(p(-0.85), p(-0.2), 0.036, 0xb0713c);
  penas(m, p, 0.78, 0.12, tinta.cor, 0.9);
  m.halo(corpo, r * 2.4, tinta.cor, 0.55 + 0.25 * Math.sin(t * 22));
  disco(m, corpo, r, 0x1e1210, 1, 14);
  disco(m, p(-0.15, 0, r * 0.35), r * 0.55, 0x4a2a20, 0.9, 10);
  for (const l of [-1, 1]) m.fio(p(-0.12 - r * 0.5, l * r * 0.8, r * 0.2), p(-0.12 + r * 0.5, l * r * 0.8, r * 0.2), 0.04, tinta.cor, 1);
  pontaDeFlecha(m, p, 0.2, 0.09, tinta, 1, 0.18);
  // O pavio sai da carga, chicoteia para trás e queima na ponta.
  let a = p(-0.2, 0, r * 0.8);
  for (let i = 1; i <= 6; i++) {
    const u = i / 6, b = p(-0.2 - 0.52 * u, 0.12 * Math.sin(u * 5 - t * 16) * u, r * 0.8 + 0.14 * u);
    m.fio(a, b, 0.036, 0xe8d2a0, 1);
    a = b;
  }
  m.brilho(a, 0.13, tinta.luz, 1);
  faiscas(tr, a, 0.26, 0xffe9a0, 1, 6);
  for (let i = 0; i < (simples ? 0 : 4); i++) {
    const u = (t * 1.5 + i / 4) % 1;
    m.halo(p(-0.72 - u * Math.min(1.2, v.percorrido), 0.1 * Math.sin(i * 2.6), r + 0.1 + 0.3 * u), 0.1 + 0.16 * u, 0x6d5a52, 0.55 * (1 - u));
  }
}

function arpao(tr: Traco, p: Eixo, v: Voo, k: number): void {
  const { m } = tr, tinta = tintaDe('corrente', null);
  elos(tr, v.origem, p(-0.35), tinta, 1, Math.min(0.22, v.percorrido * 0.03));
  m.halo(p(-0.1), 0.44 * k, tinta.cor, 0.6);
  m.fio(p(-0.42), p(-0.05), 0.085 * k, tinta.escura);
  m.fio(p(-0.42), p(-0.05), 0.04 * k, tinta.luz);
  pontaDeFlecha(m, p, 0.3 * k, 0.13 * k, tinta, 1, 0.1);
  // As farpas voltadas para trás: o que ela morde não sai.
  for (const l of [-1, 1]) {
    m.fio(p(-0.06, l * 0.05), p(-0.26, l * 0.24 * k), 0.055, tinta.cor, 1, 0.012);
    m.fio(p(-0.2, l * 0.03), p(-0.38, l * 0.18 * k), 0.045, tinta.escura, 1, 0.01);
  }
}

function herdeira(tr: Traco, p: Eixo, v: Voo, k: number, materia: Materia): void {
  const { m, t, simples } = tr, tinta = TINTAS[materia], cauda = Math.min(2.6, 0.3 + v.percorrido);
  fita(m, materia, p(-cauda), p(-0.05), t, 1, 0.2 * k, simples);
  m.halo(p(-0.05), 0.5 * k, tinta.cor, 0.8);
  pontaDeFlecha(m, p, 0.44 * k, 0.15 * k, tinta, 1, 0.12);
  // O reflexo da última skill: duas pontas de vidro ao lado, que repetem a cor dela.
  for (const l of [-1, 1]) {
    const y = l * (0.24 + 0.03 * Math.sin(t * 12)) * k;
    pontaDeFlecha(m, (f, s = 0, a = 0) => p(f - 0.26, y + s, a), 0.26 * k, 0.07 * k, tinta, 0.55);
    m.fio(p(-0.5, y), p(-0.5 - cauda * 0.4, y * 0.6), 0.035, tinta.luz, 0.5, 0);
  }
}

export function desenharTiro(tr: Traco, v: Voo, forma: FormaDePrecisao, materia: Materia | null, cheia: boolean): void {
  const p = eixoDe(v.no, v.ang), k = cheia ? 1.3 : 1;
  if (cheia && !tr.simples) {
    const u = (tr.t * 2.6) % 1;
    anelDoEixo(tr.m, p, -0.1 - u * 0.5, 0.2 + 0.35 * u, 0.035, tintaDe(forma, materia).luz, (1 - u) * 0.8);
  }
  switch (forma) {
    case 'arremesso': ariete(tr, p, v, k); return;
    case 'leque': feixeDeSetas(tr, p, v, k, cheia); return;
    case 'pavio': carga(tr, p, v, k); return;
    case 'corrente': arpao(tr, p, v, k); return;
    case 'heranca': herdeira(tr, p, v, k, materia ?? 'raio'); return;
    case 'olho': {
      const mat = materia ?? 'raio', tinta = TINTAS[mat];
      fita(tr.m, mat, p(-Math.min(1.7, 0.4 + v.percorrido)), p(-0.3), tr.t, 0.95, 0.24 * k, tr.simples);
      iris(tr, p, -0.1, 0.25 * k, mat, 1);
      pontaDeFlecha(tr.m, p, 0.24 * k, 0.1 * k, tinta, 1, 0.5 * k);
      return;
    }
  }
}

/** O que a skill deixou na ponta do básico: a `ordem` separa uma da outra na haste. */
export function adorno(tr: Traco, v: Voo, forma: FormaDePrecisao, materia: Materia | null, ordem: number): void {
  const { m, t } = tr, p = eixoDe(v.no, v.ang), tinta = tintaDe(forma, materia), x = -0.12 - ordem * 0.2;
  const cauda = Math.min(0.95, v.percorrido);
  switch (forma) {
    case 'arremesso':
      pontaDeFlecha(m, p, 0.26, 0.15, tinta, 1, 0.12);
      for (const u of [(t * 3.4) % 1, (t * 3.4 + 0.5) % 1]) anelDoEixo(m, p, x - u * cauda, 0.1 + 0.16 * u, 0.026, tinta.cor, 1 - u, 10);
      return;
    case 'leque':
      for (const l of [-1, 1]) {
        const y = l * (0.13 + ordem * 0.02);
        m.fio(p(x - 0.5, y * 0.3), p(x, y), 0.026, tinta.luz, 0.9);
        pontaDeFlecha(m, (f, s = 0, a = 0) => p(f + x + 0.06, y + s, a), 0.15, 0.045, tinta);
      }
      return;
    case 'olho':
      fita(m, materia ?? 'raio', p(x - cauda), p(x - 0.05), t, 0.85, 0.12, tr.simples);
      iris(tr, p, x, 0.11, materia ?? 'raio', 1);
      return;
    case 'pavio': {
      const brasa = p(x - 0.3, 0.05 * Math.sin(t * 15), 0.1);
      m.fio(p(x, 0, 0.03), brasa, 0.028, 0xe8d2a0);
      disco(m, p(x, 0, 0.02), 0.075, 0x2a1610, 1, 8);
      m.brilho(brasa, 0.085, tinta.luz, 1);
      faiscas(tr, brasa, 0.15, 0xffe9a0, 1, 4);
      return;
    }
    case 'corrente':
      elos(tr, p(x - 0.35 - cauda), p(x - 0.1), tinta, 1);
      for (const l of [-1, 1]) m.fio(p(x, l * 0.03), p(x - 0.15, l * 0.14), 0.036, tinta.cor, 1, 0.008);
      return;
    case 'heranca':
      fita(m, materia ?? 'raio', p(x - 0.3 - cauda * 1.3), p(x + 0.05), t, 1, 0.13, tr.simples);
      pontaDeFlecha(m, p, 0.24, 0.085, tinta, 1, 0.1);
  }
}

/**
 * O Feixe polar: o raio sai da mão e fica no ar inteiro enquanto a cabeça anda, com o gelo crescendo nas beiras. Quando ele
 * para, a linha estala e some (`resto`, de 1 a 0).
 */
export function feixe(tr: Traco, v: Voo, materia: Materia, resto: number): void {
  const { m, t, simples } = tr, { escura, cor, luz } = TINTAS[materia];
  const d = Math.hypot(v.no.x - v.origem.x, v.no.y - v.origem.y), p = eixoDe(v.no, v.ang), vivo = resto >= 1;
  const largura = resto * (1 + 0.14 * Math.sin(t * 40));
  m.fio(v.origem, v.no, 0.42 * largura, escura, 0.34 * resto);
  m.fio(v.origem, v.no, 0.24 * largura, cor, 0.75 * resto);
  m.fio(v.origem, v.no, 0.09 * largura, luz, resto);
  m.halo(v.origem, 0.36 * resto, cor, 0.7 * resto);
  const n = Math.min(26, Math.floor(d / (simples ? 0.9 : 0.36)));
  for (let i = 0; i < n; i++) {
    const x = -d + (i + 0.5) * (d / n), l = i % 2 ? 1 : -1, s = 0.6 + 0.6 * varia(i * 3.3), cai = (1 - resto) * 0.35;
    // Só cresce onde o raio já passou há um instante.
    const cresce = saturar((-x - 0.2) * 0.8) * (0.35 + 0.65 * resto);
    if (cresce > 0) m.lasca(p(x - 0.05, l * 0.03, -cai), p(x + 0.06, l * 0.03, -cai), p(x + 0.05, l * (0.08 + 0.2 * s * cresce), 0.12 * s * cresce - cai), p(x, l * 0.07, 0.05 - cai), escura, luz, resto);
  }
  if (!vivo) return;
  // A cabeça: um cristal que gira e anéis de frio que correm por dentro da linha.
  m.halo(v.no, 0.5, cor, 0.95);
  for (let i = 0; i < 6; i++) {
    const g = (i / 6) * TAU + t * 7;
    m.lasca(p(-0.1, 0.03 * Math.cos(g), 0.03 * Math.sin(g)), p(-0.14), p(0.1, 0.24 * Math.cos(g), 0.24 * Math.sin(g)), p(0.05, 0.1 * Math.cos(g + 0.4), 0.1 * Math.sin(g + 0.4)), cor, luz, 1);
  }
  for (let i = 0; i < (simples ? 1 : 3); i++) {
    const u = (t * 2.4 + i / 3) % 1;
    anelDoEixo(m, p, -(1 - u) * Math.min(d, 2.4), 0.09 + 0.09 * u, 0.022, luz, u, 10);
  }
}

/** A flor de geada onde o feixe parou: as pétalas abrem do centro para a borda real da área. */
export function flor(tr: Traco, no: V, raio: number, materia: Materia, u: number, semente: number): void {
  const { m, simples } = tr, { escura, cor, luz } = TINTAS[materia];
  ondaDaMateria(m, materia, no, raio, saturar(u * 1.9), semente, simples);
  const abre = 1 - (1 - saturar(u * 4)) ** 3, some = saturar((1 - u) * 2.2), n = simples ? 6 : 12;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + varia(semente) * 2, longo = i % 2 ? 0.62 : 1, p = eixoDe(m.no(no, 0.05), ang), r = (raio + 0.35) * longo * abre;
    m.lasca(p(0.14, -0.11 * longo), p(0.14, 0.11 * longo), p(r, 0, 0.16 + 0.42 * longo * abre), p(r * 0.45, 0, 0.26 * abre), escura, luz, some * 0.95);
    if (!simples && i % 2 === 0) for (const l of [-1, 1]) m.fio(p(r * 0.55, 0, 0.2 * abre), p(r * 0.8, l * 0.24 * abre, 0.24 * abre), 0.05, cor, some, 0.008);
  }
  if (u < 0.3) m.brilho(elevar(no, 0.1), 0.5 * (1 - u / 0.3), luz, 1 - u / 0.3);
}
