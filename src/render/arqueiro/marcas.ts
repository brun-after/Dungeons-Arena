// O que o tiro do Arqueiro deixa no mundo (26/12/2026, D-251): o corpo que voou, o leque aberto, a onda do olho, o pavio
// queimando em quem ele pegou, a corrente entre a presa e os vizinhos e a batida do elemento herdado.

import type { FormaDePrecisao } from '../../combat/precisao';
import type { P } from '../vfx/cena';
import { saturar, TAU } from '../vfx/formas-extraordinarias';
import { anelDoEixo, eixoDe, elos, faiscas, pontaDeFlecha, setaNoChao, tintaDe, type Traco } from './base';
import { bordaDaArea, fita, ondaDaMateria, TINTAS, varia, type Materia } from './materia';

export interface Marca {
  em: P;
  para: P | null;
  forma: FormaDePrecisao;
  materia: Materia | null;
  raio: number;
  cheia: boolean;
  semente: number;
  /** De onde o tiro veio (o rumo do que ele empurra). */
  ang: number;
}

const rumo = (a: P, b: P) => Math.atan2(b.y - a.y, b.x - a.x);
const distancia = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);

/** A marca depois da batida; `u` de 0 a 1. */
export function desenharMarca(tr: Traco, f: Marca, u: number): void {
  const { m, t, simples } = tr, tinta = tintaDe(f.forma, f.materia), a = 1 - u, centro = m.no(f.em, 0.55);
  switch (f.forma) {
    case 'arremesso': {
      // O golpe achata o ar contra o corpo e sai por trás dele, com o chão rachando no rumo.
      const p = eixoDe(centro, f.ang), k = f.cheia ? 1.35 : 1;
      m.brilho(centro, 0.5 * a * k, tinta.luz, a);
      for (let i = 0; i < 3; i++) anelDoEixo(m, p, 0.2 + (0.4 + i * 0.5) * u * k, (0.2 + 0.55 * u * (1 - i * 0.2)) * k, 0.08 * a + 0.01, i ? tinta.cor : tinta.luz, a, 16);
      const chao = eixoDe(m.no(f.em, 0.06), f.ang), corre = (f.para ? distancia(f.em, f.para) + 0.5 : f.cheia ? 3.2 : 2.2) * (1 - (1 - u) ** 3);
      for (const l of [-1, 0, 1]) {
        let q = chao(0.2, l * 0.1);
        for (let i = 1; i <= (simples ? 2 : 5); i++) {
          const x = (i / (simples ? 2 : 5)) * corre, r = chao(0.2 + x, l * (0.12 + x * 0.2) + 0.1 * (varia(f.semente + i * 3 + l) - 0.5));
          m.fio(q, r, 0.07 * a, 0x3a2410, a);
          m.fio(q, r, 0.028 * a + 0.006, tinta.cor, a);
          q = r;
        }
      }
      for (let i = 0; i < (simples ? 3 : 9); i++) {
        const x = corre * varia(f.semente + i), l = (i % 2 ? 1 : -1) * (0.2 + 0.4 * varia(i * 7)), h = 0.75 * Math.sin(u * Math.PI) * varia(i * 2.2);
        m.lasca(chao(x, l, h), chao(x + 0.1, l + 0.05, h), chao(x + 0.05, l * 1.2, h + 0.16), chao(x, l + 0.08, h + 0.05), 0x5a4632, 0xc9a56a, a);
      }
      return;
    }
    case 'leque': {
      // As setas saem do ponto do acerto e se abrem até a borda do cone.
      const ang = f.para ? rumo(f.em, f.para) : f.ang, n = f.cheia ? 9 : 7, meio = (n - 1) / 2, vai = 1 - (1 - u) ** 2;
      m.brilho(centro, 0.32 * a, tinta.luz, a);
      for (let i = 0; i < n; i++) {
        const l = (i - meio) / meio, p = eixoDe(centro, ang + l * Math.PI * 0.25), d = (f.raio + 0.5) * vai;
        m.fio(p(Math.max(0, d - 1.1)), p(d), 0, tinta.cor, a * 0.8, 0.08);
        m.fio(p(Math.max(0, d - 0.8)), p(d), 0, tinta.luz, a, 0.034);
        pontaDeFlecha(m, p, 0.24, 0.075, tinta, saturar(a * 1.6), d + 0.1);
      }
      const chao = m.no(f.em, 0.06);
      for (let i = 0; i < (simples ? 4 : 12); i++) {
        const g = (k: number) => eixoDe(chao, ang + (k / (simples ? 4 : 12) - 0.5) * Math.PI * 0.5)((f.raio + 0.5) * vai);
        m.fio(g(i), g(i + 1), 0.045, tinta.cor, a * 0.8);
        m.face(chao, g(i), g(i + 1), tinta.cor, 0, a * 0.24, a * 0.24);
      }
      return;
    }
    case 'corrente': {
      if (f.para) {
        // O elo é lançado, estica e fica preso; no fim, afrouxa.
        const vai = saturar(u * 4), ponta = { x: f.em.x + (f.para.x - f.em.x) * vai, y: f.em.y + (f.para.y - f.em.y) * vai };
        elos(tr, centro, m.no(ponta, 0.55), tinta, saturar(a * 2.5), 0.35 * saturar(u * 1.6 - 0.6));
        m.halo(m.no(ponta, 0.55), 0.3 * a, tinta.cor, a);
        return;
      }
      // A volta de elos em quem ficou preso, que se fecha e crava quatro estacas.
      const r = 0.72 - 0.26 * saturar(u * 4), n = simples ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const g = (k: number) => ({ x: f.em.x + r * Math.cos((k / n) * TAU + u), y: f.em.y + r * Math.sin((k / n) * TAU + u) });
        elos(tr, m.no(g(i), 0.42 + 0.1 * Math.sin(i * 2)), m.no(g(i + 1), 0.42 + 0.1 * Math.sin(i * 2 + 2)), tinta, saturar(a * 2.2));
      }
      for (let i = 0; i < 4; i++) {
        const p = eixoDe(m.no(f.em, 0.04), (i * Math.PI) / 2 + Math.PI / 4);
        m.fio(p(0.3, 0, 0.5), p(0.66, 0, 0), 0.03, tinta.cor, a, 0.075);
      }
      return;
    }
    case 'heranca': {
      const mat = f.materia ?? 'raio', p = eixoDe(centro, f.ang);
      // Ela atravessa: o elemento sai pelas costas de quem foi atingido.
      fita(m, mat, p(-0.5), p(0.35 + 1.1 * u), t, a, 0.26, simples);
      ondaDaMateria(m, mat, f.em, 0.1, u, f.semente, true, 0.85);
      m.brilho(centro, 0.3 * a, TINTAS[mat].luz, a);
      return;
    }
    case 'pavio': {
      ondaDaMateria(m, 'fogo', f.em, f.raio, u, f.semente, simples);
      m.brilho(m.no(f.em, 0.45), 0.85 * a, 0xfff0c0, saturar(a * 1.4));
      for (let i = 0; i < (simples ? 4 : 14); i++) {
        const g = (i / 14) * TAU + varia(f.semente + i), p = eixoDe(m.no(f.em, 0.3), g), d = (f.raio + 0.8) * (1 - (1 - u) ** 2) * (0.5 + 0.5 * varia(i * 3));
        m.fio(p(d * 0.7, 0, 0.9 * Math.sin(u * Math.PI) * varia(i)), p(d, 0, Math.sin(u * Math.PI) * varia(i)), 0.01, 0xffd873, a, 0.065);
      }
      for (let i = 0; i < (simples ? 2 : 6); i++) m.halo(m.no({ x: f.em.x + 0.6 * f.raio * Math.cos(i * 2.4) * u, y: f.em.y + 0.6 * f.raio * Math.sin(i * 2.4) * u }, 0.3 + 0.9 * u), 0.35 + 0.5 * u, 0x3a2a26, 0.55 * a);
      return;
    }
    case 'olho':
      ondaDaMateria(m, f.materia ?? 'raio', f.em, f.raio, u, f.semente, simples);
      if (f.cheia) ondaDaMateria(m, f.materia ?? 'raio', f.em, f.raio * 0.6, saturar(u * 1.3), f.semente + 7, true, 0.6);
  }
}

/** A flecha grudada com o pavio aceso: `falta` vai de 1 a 0. Para quem atirou, a seta diz para onde o corpo vai voar. */
export function desenharPavio(tr: Traco, f: Marca, falta: number, alto: number, ordem: number, empurra: number | null): void {
  const { m, t, simples } = tr, tinta = tintaDe('pavio', null), presa = m.no(f.em, alto);
  const p = eixoDe(presa, f.ang + Math.PI + ordem * 0.7), urgente = falta < 0.3;
  m.fio(p(0), p(0.5, 0, 0.26), 0.06, 0x2c1710);
  m.fio(p(0), p(0.5, 0, 0.26), 0.03, 0xb0713c);
  for (const l of [-1, 1]) m.face(p(0.4, 0, 0.21), p(0.58, l * 0.1, 0.33), p(0.56, 0, 0.29), tinta.cor);
  m.halo(presa, 0.24 + (urgente ? 0.12 * Math.abs(Math.sin(t * 24)) : 0), tinta.cor, 0.9);
  // O pavio enrola em volta da haste e encurta até a carga.
  let a = p(0.1, 0, 0.05), fim = a;
  const n = simples ? 6 : 14;
  for (let i = 1; i <= n; i++) {
    const u = (i / n) * falta, g = u * 11, b = p(0.1 + 0.42 * u, 0.09 * Math.cos(g), 0.05 + 0.22 * u + 0.09 * Math.sin(g));
    m.fio(a, b, 0.03, 0xead6a8);
    a = b;
    fim = b;
  }
  m.brilho(fim, 0.13, tinta.luz, 1);
  faiscas(tr, fim, 0.24, 0xffe9a0, 1, 5);
  // A área da explosão no chão, que se fecha com o pavio.
  if (f.raio > 0) {
    const lados = simples ? 16 : 40, c = Math.ceil(lados * falta);
    const no = (i: number, k: number) => { const g = (i / lados) * TAU - Math.PI / 2, r = bordaDaArea(g, f.raio) * k; return m.no({ x: f.em.x + r * Math.cos(g), y: f.em.y + r * Math.sin(g) }, 0.07); };
    for (let i = 0; i < lados; i++) m.fio(no(i, 1), no(i + 1, 1), i < c ? 0.065 : 0.025, i < c ? tinta.luz : tinta.cor, i < c ? 0.95 : 0.45);
    if (urgente) for (let i = 0; i < lados; i++) m.face(no(i, 1), no(i + 1, 1), m.no(f.em, 0.06), tinta.cor, 0.3 * Math.abs(Math.sin(t * 24)), 0.3 * Math.abs(Math.sin(t * 24)), 0);
  }
  if (empurra !== null) setaNoChao(m, f.em, empurra, f.cheia ? 2 : 1, tinta.luz, 0.9);
}
