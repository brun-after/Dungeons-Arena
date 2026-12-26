// A Linha do Espelho na tela (D-251, 26/12/2026; refeita na D-253, que tirou o desenho das células). O Arqueiro risca no
// chão um arco de prata, com a barriga para o alvo e a corda do lado dele; do risco se ergue um véu de luar líquido, alto
// no meio e baixo nas pontas, que se desfia em cima. O tiro que passa abre uma onda no véu, faz a corda vibrar e sai em
// par. Aqui ficam o chão, as ponteiras, o pó de prata e a batida, com o pincel das duas cenas. O véu é do shader de
// cena3d/veu-do-espelho3d.ts; na cena 2D, que não o tem, uma cortina de luz desenhada aqui faz as vezes dele.

import type { V } from '../cena3d/ponto3d';
import type { P } from '../vfx/cena';
import { saturar, TAU } from '../vfx/formas-extraordinarias';
import { anelDoEixo, eixoDe, type Traco } from './base';
import { varia, type Tinta } from './materia';

/** O verde de luar do espelho: nenhuma forma nem elemento usa esta cor. */
export const TINTA_DO_ESPELHO: Tinta = { escura: 0x0e4a50, cor: 0x6fdccb, luz: 0xf0fffa };
/** O violeta que aparece no fio do véu e nas ponteiras, como a luz num vidro cortado. */
export const IRIS_DO_ESPELHO = 0x9fb0ff;

/** A altura do véu no meio, em células. */
export const ALTO_DO_VEU = 2;
/** A barriga do arco: quanto o meio avança e quanto as pontas recuam, em células. */
const BARRIGA = 0.2, RECUO_DAS_PONTAS = 0.62;
/** Quanto o topo se inclina para o alvo (de lado, um véu reto sumiria na câmera). */
export const INCLINA = 0.16;
const RISCA_S = 0.24, ERGUE_DE = 0.1, ERGUE_S = 0.42, DESFAZ_S = 0.55;
const CHAO = 0.06;

/** Um tiro que passou: onde (ao longo do arco e na altura) e há quanto tempo, de 0 a 1. */
export interface OndaNoVeu { x: number; h: number; u: number }

export interface VeuDoEspelho {
  /** Uma por linha riscada: o véu 3D é montado uma vez para cada. */
  chave: string;
  meio: P;
  dirX: number;
  dirY: number;
  celulas: number;
  /** Segundos de pé e segundos que faltam. */
  idade: number;
  falta: number;
  ondas: readonly OndaNoVeu[];
}

/** O ponto do arco a `x` células do meio dele, `frente` células para o lado do alvo. */
export function noArco(e: Pick<VeuDoEspelho, 'meio' | 'dirX' | 'dirY' | 'celulas'>, x: number, frente = 0): P {
  const k = x / (e.celulas / 2), f = BARRIGA - RECUO_DAS_PONTAS * k * k + frente;
  return { x: e.meio.x + e.dirX * f - e.dirY * x, y: e.meio.y + e.dirY * f + e.dirX * x };
}

/** Quanto o véu já subiu (passa um pouco e assenta) e quanto já se desfez. */
export function alturaDoVeu(idade: number): number {
  const u = saturar((idade - ERGUE_DE) / ERGUE_S) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
}
export const desfeito = (falta: number): number => 1 - saturar(falta / DESFAZ_S);

/** A altura do véu a `x` células do meio. A mesma conta está no shader. */
export function topoDoVeu(x: number, meia: number): number {
  const c = saturar((1 - Math.abs(x) / meia) / 0.9);
  return ALTO_DO_VEU * (0.3 + 0.7 * c * c * (3 - 2 * c));
}

export function desenharEspelho(tr: Traco, e: VeuDoEspelho, comVeu: boolean): void {
  const { m, t, simples } = tr, { cor, luz, escura } = TINTA_DO_ESPELHO;
  const meia = e.celulas / 2, abre = 1 - (1 - saturar(e.idade / RISCA_S)) ** 2, some = saturar(e.falta / DESFAZ_S);
  const ate = meia * abre, n = simples ? 12 : 30;
  const chao = (x: number, frente = 0, h = CHAO) => m.no(noArco(e, x, frente), h);
  const forca = (x: number) => 1 - 0.55 * Math.abs(x / meia);
  // A luz do véu derramada no chão, dos dois lados, e o arco riscado: engrossa no meio, como a madeira de um arco.
  for (let i = 0; i < n; i++) {
    const a = -ate + (2 * ate * i) / n, b = -ate + (2 * ate * (i + 1)) / n, fa = forca(a) * some, fb = forca(b) * some;
    for (const lado of [-1, 1]) {
      const longe = lado * (lado > 0 ? 1.05 : 0.7), pulso = 0.2 + 0.025 * Math.sin(t * 1.7 + a);
      m.face(chao(a), chao(b), chao(b * 1.04, longe * fb), cor, fa * pulso, fb * pulso, 0);
      m.face(chao(a), chao(b * 1.04, longe * fb), chao(a * 1.04, longe * fa), cor, fa * pulso, 0, 0);
    }
    m.fio(chao(a), chao(b), 0.05 + 0.13 * fa, escura, 0.75 * some, 0.05 + 0.13 * fb);
    m.fio(chao(a), chao(b), 0.02 + 0.055 * fa, cor, some, 0.02 + 0.055 * fb);
    m.fio(chao(a), chao(b), 0.012 + 0.018 * fa, luz, some, 0.012 + 0.018 * fb);
  }
  entalhes(tr, e, ate, some);
  // A corda, que vibra com cada tiro.
  const viva = e.ondas.reduce((maior, o) => Math.max(maior, 1 - o.u), 0), treme = 0.13 * viva * Math.sin(t * 70);
  if (abre >= 1) {
    const recuo = BARRIGA - RECUO_DAS_PONTAS, corda = (x: number) => chaoReto(tr, e, x, recuo + treme * Math.cos((x / meia) * (Math.PI / 2)));
    for (let i = 0; i < 8; i++) m.fio(corda(-meia + (meia * i) / 4), corda(-meia + (meia * (i + 1)) / 4), 0.018 + 0.02 * viva, luz, some * (0.4 + 0.6 * viva));
  } else {
    // A ponta do risco, correndo do meio para as beiradas.
    for (const s of [-1, 1]) m.brilho(chao(s * ate, 0, 0.12), 0.16, luz, 1);
  }
  ponteiras(tr, e, saturar((e.idade - RISCA_S) / 0.2) * some);
  if (comVeu) cortina(tr, e, some);
  if (!simples) po(tr, e, some);
}

/** Um ponto na linha reta que liga as pontas do arco. */
function chaoReto(tr: Traco, e: VeuDoEspelho, x: number, frente: number): V {
  return tr.m.no({ x: e.meio.x + e.dirX * frente - e.dirY * x, y: e.meio.y + e.dirY * frente + e.dirX * x }, CHAO);
}

/** Os entalhes da madeira do arco, que acendem do meio para as pontas. */
function entalhes(tr: Traco, e: VeuDoEspelho, ate: number, some: number): void {
  const { t, simples } = tr, { cor, luz } = TINTA_DO_ESPELHO, meia = e.celulas / 2;
  for (let i = 1; i <= (simples ? 3 : 7); i++) for (const s of [-1, 1]) {
    const x = (s * meia * i) / (simples ? 4 : 8);
    if (Math.abs(x) > ate) continue;
    const c = 1 - Math.abs(x) / meia, a = some * (0.55 + 0.35 * Math.sin(t * 2.2 - i * 0.8));
    tr.m.fio(tr.m.no(noArco(e, x, 0.1), CHAO), tr.m.no(noArco(e, x + s * 0.06, 0.2 + 0.16 * c), CHAO), 0.045, i % 2 ? cor : luz, a, 0.006);
  }
}

/** As duas pontas do arco: lascas de cristal em pé, que flutuam um dedo acima do chão. */
function ponteiras(tr: Traco, e: VeuDoEspelho, a: number): void {
  if (a <= 0) return;
  const { m, t } = tr, { cor, luz, escura } = TINTA_DO_ESPELHO, meia = e.celulas / 2, ang = Math.atan2(e.dirY, e.dirX);
  for (const s of [-1, 1]) {
    const boia = 0.05 * Math.sin(t * 1.8 + s), p = eixoDe(m.no(noArco(e, s * meia), 0.1 + boia), ang), alto = 0.92 * a;
    m.halo(p(0, 0, alto * 0.45), 0.34, cor, 0.45 * a);
    for (const [frente, lado, h, larga] of [[0, 0, alto, 0.1], [0.13, -s * 0.12, alto * 0.55, 0.065], [-0.12, -s * 0.1, alto * 0.42, 0.055]] as const) {
      const topo = p(frente * 1.3, lado + s * 0.09, h), pe = p(frente, lado, 0);
      m.lasca(p(frente - larga, lado, h * 0.42), p(frente + larga, lado, h * 0.42), topo, p(frente, lado - s * larga * 0.6, h * 0.46), escura, luz, a);
      m.lasca(p(frente + larga, lado, h * 0.42), p(frente - larga, lado, h * 0.42), pe, p(frente, lado - s * larga * 0.6, h * 0.4), escura, cor, a);
      m.fio(topo, p(frente, lado - s * larga * 0.6, h * 0.46), 0.012, IRIS_DO_ESPELHO, a);
    }
    m.brilho(p(0, s * 0.09, alto), 0.07 + 0.02 * Math.sin(t * 5 + s), luz, a);
  }
}

/** O pó de prata que sobe pelo véu. */
function po(tr: Traco, e: VeuDoEspelho, some: number): void {
  const { m, t } = tr, { luz } = TINTA_DO_ESPELHO, meia = e.celulas / 2, sobe = alturaDoVeu(e.idade);
  for (let i = 0; i < 16; i++) {
    const vida = (t * (0.16 + 0.12 * varia(i)) + varia(i * 5)) % 1, x = meia * 0.94 * (varia(i * 3 + 1) * 2 - 1) + 0.08 * Math.sin(t * 1.4 + i);
    const h = (0.1 + vida * 1.12 * topoDoVeu(x, meia)) * sobe, a = some * Math.sin(vida * Math.PI);
    const v = m.no(noArco(e, x, INCLINA * h + 0.1 * Math.sin(i * 7 + t)), h);
    if (i % 4) m.halo(v, 0.045 + 0.03 * varia(i * 11), luz, a);
    else m.brilho(v, 0.055, luz, a * (0.6 + 0.4 * Math.sin(t * 9 + i)));
  }
}

/** O véu sem shader (cena 2D): uma cortina contínua, clara no pé, que some para cima e balança. */
function cortina(tr: Traco, e: VeuDoEspelho, some: number): void {
  const { m, t, simples } = tr, { cor, luz, escura } = TINTA_DO_ESPELHO, meia = e.celulas / 2, sobe = alturaDoVeu(e.idade), n = simples ? 12 : 28;
  if (sobe <= 0) return;
  const em = (x: number, k: number) => {
    const h = k * topoDoVeu(x, meia) * sobe * (0.86 + 0.14 * Math.sin(x * 5 + t * 1.3) * Math.sin(x * 2.1 - t));
    return m.no(noArco(e, x, INCLINA * h + 0.05 * k * Math.sin(x * 2.3 + t * 1.3)), h + CHAO);
  };
  for (let i = 0; i < n; i++) {
    const a = -meia + (2 * meia * i) / n, b = -meia + (2 * meia * (i + 1)) / n;
    for (const [de, ate, x, y] of [[0, 0.45, 0.42, 0.24], [0.45, 1, 0.24, 0]] as const) {
      m.face(em(a, de), em(b, de), em(b, ate), escura, x * 0.7 * some, x * 0.7 * some, y * some);
      m.face(em(a, de), em(b, de), em(b, ate), cor, x * some, x * some, y * some);
      m.face(em(a, de), em(b, ate), em(a, ate), cor, x * some, y * some, y * some);
    }
    // Os reflexos em pé, que escorregam de uma ponta à outra.
    const claro = Math.max(0, Math.sin(a * 1.9 - t * 0.9)) ** 6 + 0.35 * Math.max(0, Math.sin(a * 5.3 + t * 0.6)) ** 8;
    if (claro > 0.03) m.fio(em(a, 0.04), em(a + 0.12, 0.92), 0.12, luz, 0.6 * claro * some, 0.02);
  }
  for (const o of e.ondas) {
    const r = 0.12 + 1.1 * o.u;
    for (let i = 0; i < 16; i++) {
      const g = (k: number) => { const y = (k / 16) * TAU, x = o.x + r * Math.cos(y), h = Math.max(0.05, o.h + r * Math.sin(y)); return m.no(noArco(e, Math.max(-meia, Math.min(meia, x)), INCLINA * h), h); };
      m.fio(g(i), g(i + 1), 0.05 * (1 - o.u) + 0.008, luz, (1 - o.u) * some);
    }
  }
}

/** Um tiro passou: a prata respinga e a luz sai em duas, uma de cada lado do rumo. `u` de 0 a 1. */
export function desenharDobra(tr: Traco, no: V, ang: number, u: number): void {
  const { m, simples } = tr, { cor, luz, escura } = TINTA_DO_ESPELHO, a = 1 - u, p = eixoDe(no, ang);
  m.brilho(no, 0.3 * a, luz, a);
  for (const s of [-1, 1]) {
    // Cada metade corre para a frente, com a própria onda de proa.
    const corre = 1.5 * (1 - (1 - u) ** 2), y = s * (0.06 + 0.16 * saturar(u * 3)), q = eixoDe(p(0, y), ang);
    m.fio(q(Math.max(0, corre - 0.8)), q(corre), 0.006, luz, a, 0.055);
    anelDoEixo(m, q, corre + 0.05, 0.1 + 0.12 * u, 0.035 * a + 0.006, cor, a, 8);
  }
  for (let i = 0; i < (simples ? 0 : 12); i++) {
    const g = (i / 12) * TAU + varia(i) * 0.6, r = (0.12 + 0.75 * varia(i * 3 + 2)) * (1 - (1 - u) ** 2), x = 0.35 * u * varia(i * 7);
    const h = r * Math.sin(g) * 0.9 + 0.35 * u - 0.95 * u * u, gota = 0.05 * a * (0.5 + varia(i * 5));
    m.fio(p(x, r * Math.cos(g), h), p(x * 0.7, r * 0.78 * Math.cos(g), h * 0.8 + 0.03), gota + 0.02, escura, a * 0.8, 0.004);
    m.fio(p(x, r * Math.cos(g), h), p(x * 0.7, r * 0.78 * Math.cos(g), h * 0.8 + 0.03), gota, luz, a, 0.002);
  }
}
