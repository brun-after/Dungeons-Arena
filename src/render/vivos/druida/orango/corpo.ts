// O corpo do Orango (26/12/2026, D-248): o orangotango xamã da skin do Druida, esculpido em peças que servem aos dois
// esqueletos: o das formas (fera.ts, de pivôs, que anda de quatro) e o rig de gente (veste.ts, que empunha o cajado).
// O pelo laranja comprido, o rosto cinza de testa pesada com a pintura branca, a barba, o manto de musgo com a árvore
// clara nas costas, os cogumelos nos ombros, o colar de presas com o medalhão e as faixas nos antebraços.
// Medidas em metros; a frente é +z e cada membro corre de cima para baixo (-y) a partir da junta.

import * as THREE from 'three';
import { mat } from '../../feras-vivas';
import type { Escultura } from '../escultura';
import { Pelagem, PELO, pelo } from './pelagem';

const LADOS = [-1, 1] as const;
const PELE = 0x5b5350, PELE_CLARA = 0x756b66, MAOS = 0x67605e, PES = 0x82776f, BREU = 0x15100f, TINTA = 0xdcd6c8;
const MUSGO = [0x4a5329, 0x363d20, 0x5f6733] as const;
const COURO = 0x3a2a1e, CORDA = 0x7a5c3c, MARFIM = 0xe6d9b8, FAIXA = 0x978a77, BRONZE = 0x96693a;
const COGUMELO = 0xe06a12, FOLHA = 0xc8651c;

/** O tamanho de cada osso (o corpo largo, os braços que quase chegam ao chão e as pernas curtas). */
export const MEDIDAS = { tronco: 0.45, ombro: 0.25, braco: 0.33, antebraco: 0.31, coxa: 0.2, canela: 0.19, sola: 0.055 } as const;

const musgo = (i: number): number => MUSGO[i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0];

/** Uma volta de corda, faixa ou pano em torno do eixo y (elipse), com a inclinação de um lado para o outro. */
function volta(a: Escultura, cor: number, y: number, rx: number, rz: number, grosso: number, alto = grosso, torto = 0, z = 0): void {
  const N = 6;
  const ponto = (k: number, f = 1): [number, number, number] => {
    const t = k * Math.PI * 2 / N;
    return [Math.sin(t) * rx * f, y + Math.sin(t + 0.6) * torto, z + Math.cos(t) * rz * f];
  };
  for (let i = 0; i < N; i++) a.arco(cor, ponto(i), ponto(i + 0.5, 1.16), ponto(i + 1), alto, grosso, 1, 1);
}

/** Mechas de pelo em volta de um membro, que caem para a mão ou o pé. */
function mechas(a: Escultura, n: number, y0: number, y1: number, r0: number, r1: number, compr: number, largo: number, rz = 1): void {
  for (let i = 0; i < n; i++) {
    const t = i / n, g = i * 2.39996, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t;
    const s = Math.sin(g), c = Math.cos(g) * rz, solta = compr * (0.85 + 0.35 * Math.sin(i * 7.3)), pende = 0.02 * Math.sin(i * 3.1);
    a.arco(pelo(i), [s * r * 0.8, y + 0.04, c * r * 0.8], [s * r * 1.12 + pende * c, y - solta * 0.3, c * r * 1.12 - pende * s], [s * r * 1.1 + pende * 2 * c, y - solta, c * r * 1.1 - pende * 2 * s], largo, largo * 0.4);
  }
}

/** A cabeça, com a origem na base do pescoço. Com `queixo`, a boca e a barba abrem nele. */
export function cabecaDoOrango(g: THREE.Object3D, queixo?: THREE.Object3D): void {
  const a = new Pelagem(), b = queixo ? new Pelagem() : a;
  a.perfil(PELO[0], [[-0.165, 0.13, 0, 0], [-0.1, 0.145, 0.125, 0.13], [0, 0.155, 0.142, 0.142], [0.075, 0.145, 0.115, 0.112], [0.125, 0.14, 0, 0]]);
  a.arco(PELO[1], [0, -0.09, -0.05], [0, 0.02, -0.04], [0, 0.12, -0.02], 0.125, 0.115, 0.9, 1);
  // O rosto: a máscara cinza, a testa que pesa sobre os olhos e o focinho largo.
  a.volume(PELE, 0, 0.125, 0.088, 0.106, 0.098, 0.058);
  a.arco(PELE, [-0.1, 0.158, 0.1], [0, 0.198, 0.178], [0.1, 0.158, 0.1], 0.03, 0.028, 0.6, 0.6);
  a.volume(PELE_CLARA, 0, 0.072, 0.145, 0.078, 0.05, 0.062);
  a.arco(PELE, [0, 0.165, 0.142], [0, 0.128, 0.178], [0, 0.098, 0.192], 0.02, 0.02, 0.9, 0.5);
  for (const s of LADOS) {
    a.volume(PELE, s * 0.092, 0.1, 0.082, 0.043, 0.07, 0.043);
    a.volume(BREU, s * 0.045, 0.142, 0.14, 0.03, 0.02, 0.018);
    a.volume(BREU, s * 0.02, 0.1, 0.2, 0.012, 0.009, 0.012);
    a.volume(PELE, s * 0.148, 0.125, 0.005, 0.02, 0.034, 0.026);
    // A pintura de guerra: dois riscos na maçã do rosto.
    for (const k of [0, 1]) a.arco(TINTA, [s * (0.075 + k * 0.026), 0.118 - k * 0.006, 0.135 - k * 0.016], [s * (0.083 + k * 0.028), 0.092, 0.139 - k * 0.018], [s * (0.08 + k * 0.026), 0.062, 0.134 - k * 0.018], 0.009, 0.007);
  }
  a.arco(TINTA, [0, 0.262, 0.098], [0, 0.236, 0.15], [0, 0.196, 0.178], 0.015, 0.009, 0.3, 0.3);
  for (const s of LADOS) a.arco(TINTA, [s * 0.034, 0.25, 0.108], [s * 0.038, 0.226, 0.147], [s * 0.034, 0.2, 0.164], 0.008, 0.006);
  // O pelo do alto e dos lados, penteado para trás.
  for (let i = 0; i < 78; i++) {
    const g2 = i * 2.39996, alto = 1 - i / 78, r = Math.sqrt(1 - alto * alto * 0.92);
    const x = Math.sin(g2) * r, z = Math.cos(g2) * r;
    if (z > 0.5 && alto < 0.72) continue;
    const y = 0.15 + alto * 0.135;
    a.arco(pelo(i), [x * 0.1, y, z * 0.1], [x * 0.158, y + 0.036, z * 0.13 - 0.035], [x * 0.182, y - 0.09 - 0.07 * r, z * 0.14 - 0.095], 0.022, 0.012);
  }
  // A boca e a barba.
  b.volume(PELE_CLARA, 0, 0.036, 0.138, 0.07, 0.03, 0.058);
  b.arco(BREU, [-0.062, 0.05, 0.155], [0, 0.047, 0.232], [0.062, 0.05, 0.155], 0.007, 0.007, 0.5, 0.5);
  if (queixo) for (const s of LADOS) {
    b.arco(MARFIM, [s * 0.036, 0.04, 0.178], [s * 0.038, 0.062, 0.186], [s * 0.036, 0.082, 0.18], 0.01);
    a.arco(MARFIM, [s * 0.044, 0.07, 0.172], [s * 0.046, 0.046, 0.18], [s * 0.043, 0.02, 0.174], 0.011);
  }
  for (let k = 0; k < 3; k++) for (let i = -8; i <= 8; i++) {
    const x = i / 8, meio = 1 - x * x;
    b.arco(pelo(i + 8 + k * 3), [x * 0.108, 0.035 + 0.03 * Math.abs(x) - k * 0.014, 0.07 + meio * 0.085 - k * 0.026], [x * 0.128, -0.04, 0.085 + meio * 0.1 - k * 0.03], [x * 0.085, -0.13 - meio * 0.085 + k * 0.03 + 0.018 * Math.sin(i * 5), 0.06 + meio * 0.065 - k * 0.03], 0.022, 0.014);
  }
  if (queixo) b.montar(queixo).position.copy(queixo.position).negate();
  a.montar(g);
  const olhos = new Pelagem();
  // Pequenos, castanhos e foscos: quem acende é a aura, não o olhar.
  for (const s of LADOS) olhos.volume(0xffffff, s * 0.045, 0.14, 0.1565, 0.0065, 0.0055, 0.004);
  olhos.montar(g, mat(0x6b3f1e, { roughness: 0.75 }));
}

/** O tronco da bacia aos ombros: a túnica escura, o peito de pelo, o colar, o medalhão e o cinto de corda. */
export function troncoDoOrango(g: THREE.Object3D): void {
  const a = new Pelagem(), h = MEDIDAS.tronco;
  a.arco(COURO, [0, -0.09, 0], [0, h * 0.4, -0.02], [0, h + 0.08, 0], 0.215, 0.165, 0.62, 0.86);
  a.volume(0x33271e, 0, 0.1, 0.045, 0.2, 0.17, 0.15);
  // As costas e os flancos de pelo.
  for (let i = 0; i < 66; i++) {
    const t = i / 66, s = Math.sin(i * 2.39996), y = h + 0.03 - t * h;
    const atras = -Math.sqrt(1 - s * s * 0.8);
    a.arco(pelo(i), [s * 0.2, y, atras * 0.13], [s * 0.255, y - 0.05, atras * 0.195], [s * 0.25, y - 0.19, atras * 0.19], 0.034, 0.015);
  }
  // O peito que aparece na gola.
  for (let i = -4; i <= 4; i++) a.arco(pelo(i + 4), [i * 0.03, h + 0.02, 0.12], [i * 0.036, h - 0.05, 0.185], [i * 0.024, h - 0.15, 0.178], 0.03, 0.014);
  // O colar de presas e o medalhão de bronze com a árvore.
  for (const s of LADOS) a.arco(CORDA, [s * 0.13, h + 0.05, 0.08], [s * 0.13, h - 0.06, 0.21], [0, h - 0.13, 0.2], 0.01, 0.01, 1, 1);
  for (let i = -3; i <= 3; i++) if (i) a.arco(MARFIM, [i * 0.032, h - 0.112 + Math.abs(i) * 0.024, 0.202], [i * 0.036, h - 0.15 + Math.abs(i) * 0.02, 0.218], [i * 0.03, h - 0.2 + Math.abs(i) * 0.026, 0.205], 0.013, 0.012, 0, 1);
  const y = h - 0.225, z = 0.2;
  a.arco(BRONZE, [0, y, z - 0.008], [0, y, z], [0, y, z + 0.016], 0.05, 0.05, 0.92, 1);
  a.arco(MARFIM, [0, y - 0.034, z + 0.018], [0, y - 0.01, z + 0.02], [0, y + 0.012, z + 0.018], 0.005, 0.004, 0.8, 1);
  for (const s of LADOS) for (const k of [0, 1]) {
    a.arco(MARFIM, [0, y - 0.004 + k * 0.012, z + 0.018], [s * 0.014, y + 0.008 + k * 0.012, z + 0.02], [s * (0.03 - k * 0.012), y + 0.018 + k * 0.012, z + 0.017], 0.004);
    if (k) a.arco(MARFIM, [0, y - 0.03, z + 0.018], [s * 0.012, y - 0.034, z + 0.02], [s * 0.024, y - 0.032, z + 0.017], 0.004);
  }
  volta(a, CORDA, 0.0, 0.205, 0.175, 0.02, 0.026, 0.012, 0.01);
  volta(a, COURO, -0.035, 0.21, 0.18, 0.022, 0.03, -0.014, 0.01);
  a.montar(g);
}

/** As tiras de pano, os amuletos e as borlas que pendem do cinto (na frente), da origem na cintura para baixo. */
export function tabardoDoOrango(g: THREE.Object3D): void {
  const a = new Pelagem();
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.05, fim = -0.3 + Math.abs(i) * 0.035 + 0.03 * Math.sin(i * 4);
    a.arco(i % 2 ? COURO : musgo(i + 3), [x, 0.03, -0.012 * Math.abs(i)], [x * 1.12, -0.12, 0.03 - 0.012 * Math.abs(i)], [x * 1.2, fim, 0.012 - 0.012 * Math.abs(i)], 0.036, 0.008, 0.42, 1);
  }
  for (const s of LADOS) {
    a.arco(CORDA, [s * 0.11, 0.02, 0.02], [s * 0.12, -0.08, 0.05], [s * 0.115, -0.15, 0.04], 0.006, 0.006, 1, 1);
    a.arco(MARFIM, [s * 0.115, -0.15, 0.04], [s * 0.118, -0.19, 0.045], [s * 0.112, -0.235, 0.04], 0.015, 0.012, 0.7, 0.4);
  }
  a.montar(g);
}

/** Um cogumelo laranja: o chapéu de cúpula e o pé claro. */
function cogumelo(a: Escultura, x: number, y: number, z: number, r: number, pende: number): void {
  a.arco(0xcdb488, [x - pende * 2, y - r * 1.5, z], [x - pende * 0.4, y - r * 0.8, z], [x, y, z], r * 0.17, r * 0.17, 0.95, 1.1);
  a.arco(0xb8742a, [x, y - r * 0.16, z], [x, y - r * 0.08, z], [x, y + r * 0.02, z], r * 0.72, r * 0.72, 1.35, 0.35);
  a.arco(COGUMELO, [x, y, z], [x, y + r * 0.2, z], [x, y + r * 0.5, z], r * 0.8, r * 0.8, 0.06, 1.28);
}

/** O manto nos ombros: as pontas de musgo que se sobrepõem, a gola de capuz caído, as folhas e os cogumelos. */
export function mantoDoOrango(g: THREE.Object3D): void {
  const a = new Pelagem(), h = MEDIDAS.tronco;
  for (let k = 0; k < 2; k++) for (let i = 0; i < 22; i++) {
    const t = i / 22 * Math.PI * 2 + k * 0.14, s = Math.sin(t), c = Math.cos(t);
    // Aberto na frente: o colar e o medalhão ficam à mostra.
    if (c > 0.82) continue;
    const fora = 1 - k * 0.16, cai = 0.19 + 0.05 * Math.sin(i * 5.1) - k * 0.05;
    a.arco(musgo(i + k), [s * 0.09, h + 0.085, c * 0.07 - 0.02], [s * 0.31 * fora, h + 0.075, c * 0.21 * fora - 0.02], [s * 0.37 * fora, h + 0.06 - cai, c * 0.25 * fora - 0.02], 0.068, 0.014, 0.1, 0.8);
  }
  volta(a, MUSGO[0], h + 0.085, 0.125, 0.115, 0.036, 0.04, -0.012, -0.035);
  volta(a, MUSGO[1], h + 0.05, 0.155, 0.14, 0.03, 0.036, 0.016, -0.03);
  for (const s of LADOS) {
    for (const [x, y, z, r] of [[0.21, 0.165, 0.0, 0.058], [0.285, 0.12, -0.05, 0.048], [0.15, 0.15, -0.09, 0.042], [0.3, 0.09, 0.045, 0.036], [0.225, 0.11, 0.085, 0.028]] as const) cogumelo(a, s * x, h + y, z, r, s * 0.012);
    for (let i = 0; i < 5; i++) {
      const x = s * (0.14 + i * 0.045);
      a.arco(i % 2 ? FOLHA : 0x8a8030, [x, h + 0.075 - i * 0.012, 0.13 - i * 0.02], [x + s * 0.02, h + 0.07 - i * 0.018, 0.17 - i * 0.02], [x + s * 0.035, h + 0.03 - i * 0.02, 0.18 - i * 0.022], 0.02, 0.005);
    }
  }
  a.montar(g);
}

/** O braço até o cotovelo, com a runa espiral branca pintada do lado de fora. */
export function bracoDoOrango(g: THREE.Object3D, lado: number, compr: number = MEDIDAS.braco): void {
  const a = new Pelagem();
  a.volume(PELO[0], 0, -0.01, 0, 0.115, 0.115, 0.115);
  a.arco(PELO[0], [0, 0.05, 0], [0, -compr * 0.5, -0.012], [0, -compr - 0.03, 0], 0.092, 0.096, 0.78, 0.85);
  mechas(a, 58, 0.05, -compr * 0.95, 0.116, 0.102, 0.17, 0.028);
  const x = lado * 0.142;
  const espiral = (t: number): [number, number, number] => [x - lado * 0.24 * (0.02 + 0.006 * t) * 0.4, -0.11 + Math.cos(t) * (0.014 + 0.0075 * t), Math.sin(t) * (0.014 + 0.0075 * t)];
  for (let i = 0; i < 6; i++) a.arco(TINTA, espiral(i * 1.05), espiral(i * 1.05 + 0.52), espiral(i * 1.05 + 1.05), 0.007, 0.012, 1, 1);
  a.arco(TINTA, [x, -0.19, -0.01], [x, -0.205, 0.012], [x, -0.2, 0.035], 0.007, 0.012, 0.6, 0.6);
  a.montar(g);
}

/** O antebraço, mais grosso que o braço, com as faixas perto do punho. */
export function antebracoDoOrango(g: THREE.Object3D, compr: number = MEDIDAS.antebraco): void {
  const a = new Pelagem();
  a.arco(PELO[0], [0, 0.04, 0], [0, -compr * 0.45, 0.012], [0, -compr - 0.01, 0], 0.088, 0.09, 0.62, 0.92);
  mechas(a, 52, 0.03, -compr * 0.84, 0.108, 0.086, 0.16, 0.026);
  for (const [k, torto] of [[0.42, 0.02], [0.54, -0.014], [0.63, 0.016], [0.86, -0.012], [0.95, 0.01]] as const) volta(a, k === 0.54 ? 0x7d705f : FAIXA, -compr * k, 0.138 - 0.034 * k, 0.138 - 0.034 * k, 0.012, 0.022, torto);
  a.montar(g);
}

/** A mão: a palma, os quatro dedos e o polegar. Os dedos apontam para -y, a palma olha para -z. */
export function maoDoOrango(g: THREE.Object3D, lado: number, fechada = 0): void {
  const a = new Pelagem();
  a.volume(MAOS, 0, -0.05, 0, 0.066, 0.068, 0.04);
  mechas(a, 12, 0.02, 0.0, 0.056, 0.05, 0.085, 0.02);
  const dobra = 0.055 + fechada * 0.05;
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.033, abre = x * 1.35, l = 0.155 + (i === 1 || i === 2 ? 0.018 : 0) - fechada * 0.05;
    a.arco(i % 2 ? MAOS : 0x5d5654, [x, -0.075, 0.005], [abre, -l * 0.85, 0.022], [abre * 1.05, -l, -dobra * 0.4], 0.019, 0.02, 0.85, 1);
    a.arco(0x574f4d, [abre * 1.05, -l + 0.005, -dobra * 0.4], [abre * 1.06, -l - 0.03, -dobra * 0.55], [abre * 1.02, -l - 0.036, -dobra * 1.15], 0.017, 0.018, 0.6, 1);
  }
  a.arco(MAOS, [-lado * 0.05, -0.035, 0], [-lado * 0.1, -0.065, 0], [-lado * 0.092, -0.115, -0.03], 0.02, 0.02, 0.7, 1);
  a.montar(g);
}

/** A anca de pelo, que fecha o corpo por trás quando ele anda de quatro (a origem na bacia). */
export function ancaDoOrango(g: THREE.Object3D): void {
  const a = new Pelagem();
  a.arco(PELO[1], [0, -0.14, -0.03], [0, 0, -0.03], [0, 0.14, -0.02], 0.2, 0.165, 0.5, 0.45);
  for (let i = 0; i < 40; i++) {
    const t = i / 40, s = Math.sin(i * 2.39996), c = -Math.sqrt(1 - s * s * 0.75), y = 0.12 - t * 0.22;
    a.arco(pelo(i), [s * 0.17, y, c * 0.15], [s * 0.235, y - 0.05, c * 0.215 - 0.01], [s * 0.22, y - 0.17, c * 0.2], 0.032, 0.014);
  }
  a.montar(g);
}

export function coxaDoOrango(g: THREE.Object3D, compr: number = MEDIDAS.coxa): void {
  const a = new Pelagem();
  a.arco(PELO[1], [0, 0.07, 0], [0, -compr * 0.45, 0.012], [0, -compr - 0.03, 0], 0.108, 0.112, 0.75, 0.9);
  mechas(a, 44, 0.05, -compr, 0.128, 0.112, 0.16, 0.03);
  a.montar(g);
}

export function canelaDoOrango(g: THREE.Object3D, compr: number = MEDIDAS.canela): void {
  const a = new Pelagem();
  a.arco(PELO[0], [0, 0.03, 0], [0, -compr * 0.5, -0.012], [0, -compr - 0.01, 0], 0.084, 0.088, 0.85, 0.95);
  mechas(a, 40, 0.02, -compr * 0.74, 0.102, 0.1, 0.13, 0.027);
  a.montar(g);
}

/** O pé, com a origem no tornozelo: comprido, de dedos grandes e o dedão aberto. */
export function peDoOrango(g: THREE.Object3D, lado: number): void {
  const a = new Pelagem(), y = -MEDIDAS.sola;
  a.volume(PES, 0, y + 0.036, 0.055, 0.062, 0.036, 0.105);
  a.volume(PES, 0, y + 0.034, -0.03, 0.048, 0.036, 0.045);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.2) * 0.031 * lado;
    a.arco(PES, [x, y + 0.04, 0.12], [x * 1.15, y + 0.052, 0.165], [x * 1.15, y + 0.02, 0.2 - 0.008 * i], 0.02, 0.02, 0.75, 1);
  }
  a.arco(PES, [-lado * 0.04, y + 0.036, 0.05], [-lado * 0.095, y + 0.042, 0.085], [-lado * 0.1, y + 0.02, 0.13], 0.022, 0.021, 0.75, 1);
  a.montar(g);
}

let pano: THREE.MeshStandardMaterial | undefined;

/** A árvore clara de galhos e raízes pintada no musgo gasto, com a barra rasgada (o alfa). Uma vez por página. */
export function panoDaArvore(): THREE.MeshStandardMaterial {
  if (pano) return pano;
  const L = 512;
  const c = document.createElement('canvas');
  c.width = c.height = L;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  let s = 20261226;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#454d27';
  g.fillRect(0, 0, L, L);
  for (let i = 0; i < 260; i++) {
    const x = r() * L, y = r() * L, raio = 8 + r() * 46;
    const m = g.createRadialGradient(x, y, 0, x, y, raio);
    m.addColorStop(0, ['rgba(24,28,12,.34)', 'rgba(112,120,58,.2)', 'rgba(74,58,30,.22)'][i % 3] as string);
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }
  for (let x = 0; x < L; x += 3) { g.fillStyle = `rgba(0,0,0,${String(0.04 + r() * 0.12)})`; g.fillRect(x, 0, 1, L); }
  g.strokeStyle = '#d8d0b6';
  g.lineCap = 'round';
  const ramo = (x: number, y: number, ang: number, l: number, grosso: number, n: number): void => {
    const x2 = x + Math.cos(ang) * l, y2 = y + Math.sin(ang) * l;
    g.lineWidth = grosso;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * l * 0.4, (y + y2) / 2 + (r() - 0.5) * l * 0.4, x2, y2);
    g.stroke();
    if (n > 0) for (const k of [-1, 1]) ramo(x2, y2, ang + k * (0.3 + r() * 0.42), l * (0.66 + r() * 0.16), grosso * 0.66, n - 1);
  };
  g.lineWidth = 26;
  g.beginPath(); g.moveTo(256, 338); g.quadraticCurveTo(246, 290, 256, 246); g.stroke();
  for (const ang of [-2.6, -2.05, -1.57, -1.09, -0.54]) ramo(256, 250, ang, 50, 13, 3);
  for (const ang of [2.5, 2.05, 1.57, 1.09, 0.64]) ramo(256, 332, ang, 38, 11, 3);
  // A barra em farrapos: some por alfa.
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  g.beginPath();
  g.moveTo(0, L);
  for (let x = 0; x < L;) {
    const w = 12 + r() * 34;
    g.lineTo(x + w * 0.5, L * (0.84 + r() * 0.14));
    g.lineTo(x + w, L * (0.93 + r() * 0.07));
    x += w;
  }
  g.lineTo(L, L);
  g.fill();
  for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(r() * L, L * (0.72 + r() * 0.14), 3 + r() * 7, 6 + r() * 13, r(), 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  pano = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide });
  pano.name = 'orango:pano';
  return pano;
}

/**
 * Um trecho da capa: uma folha de pano entre a altura `y0` e `y1` (a origem no ombro), da fração `v0` à `v1` da pintura,
 * abaulada em volta das costas. A capa das formas são dois trechos: o de baixo balança num pivô.
 */
export function folhaDaCapa(y0: number, y1: number, v0: number, v1: number, largo0: number, largo1: number, z0: number, z1: number): THREE.Mesh {
  const COL = 12, LIN = 6;
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i <= LIN; i++) for (let j = 0; j <= COL; j++) {
    const t = i / LIN, u = j / COL, x = (u - 0.5) * 2, largo = largo0 + (largo1 - largo0) * t;
    pos.push(x * largo, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + x * x * 0.16 + Math.sin(u * 19) * 0.012 * t);
    uv.push(1 - u, 1 - (v0 + (v1 - v0) * t));
    if (i < LIN && j < COL) {
      const q = i * (COL + 1) + j;
      indices.push(q, q + 1, q + COL + 1, q + 1, q + COL + 2, q + COL + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new THREE.Mesh(g, panoDaArvore());
}
