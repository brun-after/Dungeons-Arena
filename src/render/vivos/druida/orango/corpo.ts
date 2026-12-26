// O corpo do Orango (26/12/2026, D-248): o orangotango xamã da skin do Druida, esculpido em peças que servem aos dois
// esqueletos: o das formas (fera.ts, de pivôs, que anda de quatro) e o rig de gente (veste.ts, que empunha o cajado).
// O pelo laranja comprido, o rosto cinza de testa pesada com a pintura branca, a barba, o manto de musgo com a árvore
// clara nas costas, os cogumelos nos ombros, o colar de presas com o medalhão e as faixas nos antebraços.
// Medidas em metros; a frente é +z e cada membro corre de cima para baixo (-y) a partir da junta.

import * as THREE from 'three';
import { mat } from '../../feras-vivas';
import type { Escultura } from '../escultura';
import { MEDIDAS } from './medidas';
import { Pelagem, PELO, pelo, PELO_FUNDO } from './pelagem';
import { frenteDoOrango, volta } from './roupas';

const LADOS = [-1, 1] as const;
const PELE = 0x5b5350, PELE_FUNDA = 0x2f2927, SULCO = 0x453d39, PELE_CLARA = 0x756b66, MAOS = 0x67605e, PES = 0x82776f, BREU = 0x15100f, TINTA = 0xdcd6c8;
const COURO = 0x3a2a1e, MARFIM = 0xe6d9b8, FAIXA = 0xa39680, FAIXA_ESCURA = 0x85765f;

/** Mechas de pelo em volta de um membro, que caem para a mão ou o pé. `dentro`: o lado (em x) da outra perna, de pelo curto e escuro. */
function mechas(a: Escultura, n: number, y0: number, y1: number, r0: number, r1: number, compr: number, largo: number, rz = 1, dentro = 0): void {
  for (let i = 0; i < n; i++) {
    const t = i / n, g = i * 2.39996, s = Math.sin(g), interno = s * dentro > 0.3;
    const r = (r0 + (r1 - r0) * t) * (interno ? 0.76 : 1), y = y0 + (y1 - y0) * t;
    const c = Math.cos(g) * rz, solta = compr * (interno ? 0.7 : 0.85 + 0.35 * Math.sin(i * 7.3)), pende = 0.02 * Math.sin(i * 3.1);
    a.arco(interno ? PELO_FUNDO : pelo(i), [s * r * 0.8, y + 0.04, c * r * 0.8], [s * r * 1.12 + pende * c, y - solta * 0.3, c * r * 1.12 - pende * s], [s * r * 1.1 + pende * 2 * c, y - solta, c * r * 1.1 - pende * 2 * s], largo, largo * 0.4);
  }
}

/** A cabeça, com a origem na base do pescoço. Com `queixo`, a boca e a barba abrem nele. */
export function cabecaDoOrango(g: THREE.Object3D, queixo?: THREE.Object3D): void {
  const a = new Pelagem(), b = queixo ? new Pelagem() : a;
  a.perfil(PELO[0], [[-0.165, 0.13, 0, 0], [-0.1, 0.145, 0.125, 0.13], [0, 0.155, 0.142, 0.142], [0.075, 0.145, 0.115, 0.112], [0.125, 0.14, 0, 0]]);
  a.arco(PELO[1], [0, -0.09, -0.05], [0, 0.02, -0.04], [0, 0.12, -0.02], 0.125, 0.115, 0.9, 1);
  // O rosto: a máscara cinza, com a arcada em V que pesa sobre os olhos fundos, o nariz largo e os sulcos até a boca.
  a.volume(PELE, 0, 0.125, 0.088, 0.106, 0.098, 0.058);
  a.volume(PELE_FUNDA, 0, 0.14, 0.104, 0.088, 0.04, 0.052);
  a.volume(PELE_CLARA, 0, 0.066, 0.14, 0.084, 0.05, 0.064);
  a.arco(PELE, [0, 0.158, 0.156], [0, 0.124, 0.184], [0, 0.1, 0.2], 0.019, 0.018, 1.15, 0.75);
  for (const s of LADOS) {
    // A arcada: baixa no meio, alta nas pontas. É ela que franze o olhar.
    a.arco(PELE, [s * 0.002, 0.153, 0.174], [s * 0.056, 0.181, 0.192], [s * 0.124, 0.168, 0.07], 0.023, 0.026, 0.55, 0.3);
    a.arco(PELE_FUNDA, [s * 0.011, 0.208, 0.158], [s * 0.014, 0.184, 0.196], [s * 0.008, 0.156, 0.2], 0.0055, 0.005, 0.3, 0.4);
    a.arco(PELE_FUNDA, [s * 0.082, 0.218, 0.118], [s * 0.04, 0.206, 0.17], [s * 0.016, 0.196, 0.172], 0.0045, 0.004, 0.3, 0.3);
    // A bolsa do olho, que o estreita por baixo, e a maçã do rosto.
    a.arco(PELE, [s * 0.016, 0.124, 0.168], [s * 0.05, 0.108, 0.178], [s * 0.088, 0.128, 0.132], 0.012, 0.011, 0.5, 0.6);
    a.volume(PELE, s * 0.092, 0.1, 0.08, 0.045, 0.066, 0.045);
    a.volume(PELE_CLARA, s * 0.027, 0.095, 0.194, 0.021, 0.0155, 0.017);
    a.volume(BREU, s * 0.021, 0.089, 0.207, 0.011, 0.008, 0.01);
    a.arco(SULCO, [s * 0.046, 0.102, 0.184], [s * 0.074, 0.08, 0.186], [s * 0.084, 0.04, 0.146], 0.0045, 0.0045, 0.3, 0.4);
    a.volume(PELE, s * 0.148, 0.125, 0.005, 0.02, 0.034, 0.026);
    // A pintura de guerra: dois riscos na maçã do rosto.
    for (const k of [0, 1]) a.arco(TINTA, [s * (0.075 + k * 0.026), 0.112 - k * 0.006, 0.142 - k * 0.016], [s * (0.083 + k * 0.028), 0.088, 0.145 - k * 0.018], [s * (0.08 + k * 0.026), 0.058, 0.138 - k * 0.018], 0.009, 0.007);
  }
  a.arco(TINTA, [0, 0.262, 0.1], [0, 0.24, 0.154], [0, 0.2, 0.184], 0.015, 0.009, 0.3, 0.3);
  for (const s of LADOS) a.arco(TINTA, [s * 0.034, 0.252, 0.108], [s * 0.038, 0.232, 0.15], [s * 0.034, 0.208, 0.17], 0.008, 0.006);
  // A juba: nasce no crânio e corre para trás e para baixo, mais comprida dos lados, onde emoldura o rosto.
  for (let i = 0; i < 124; i++) {
    const g2 = i * 2.39996, alto = 1 - 1.2 * i / 124, r = Math.sqrt(Math.max(0, 1 - alto * alto)), x = Math.sin(g2) * r, z = Math.cos(g2) * r;
    if (z > 0.4 && alto < 0.66) continue;
    const torto = Math.sin(i * 5.7) * 0.22, f = new THREE.Vector3(x * 0.4 + torto, -0.6 * (1 - alto * 0.85) + 0.1 * Math.sin(i * 3.3), -0.72);
    const n = new THREE.Vector3(x, alto, z), l = 0.1 + 0.1 * (1 - alto) * (0.8 + 0.3 * Math.sin(i * 2.1));
    f.addScaledVector(n, -f.dot(n)).normalize();
    const px = x * 0.138, py = 0.15 + alto * 0.138, pz = z * 0.146, ergue = 0.03 + 0.012 * Math.sin(i * 4.4);
    a.arco(pelo(i), [px * 0.95, py, pz * 0.95], [px + n.x * ergue + f.x * l * 0.45, py + n.y * ergue + f.y * l * 0.45, pz + n.z * ergue + f.z * l * 0.45], [px + n.x * 0.026 + f.x * l, py + n.y * 0.02 + f.y * l - 0.03 * (1 - alto), pz + n.z * 0.026 + f.z * l], 0.027, 0.012);
  }
  // O topete revolto na linha da testa.
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.021, m = 1 - Math.abs(i) / 7;
    a.arco(pelo(i + 6), [x, 0.238 + m * 0.022, 0.118 - Math.abs(x) * 0.35], [x * 1.12 + 0.006 * Math.sin(i * 3), 0.29 + m * 0.026, 0.1 - Math.abs(x) * 0.3], [x * 1.35 + 0.014 * Math.sin(i * 5), 0.305 + m * 0.014, 0.018], 0.021, 0.01);
  }
  // A boca e a barba.
  b.volume(PELE_CLARA, 0, 0.03, 0.142, 0.07, 0.03, 0.062);
  // A boca fechada, com os cantos puxados para baixo, e o queixo que avança.
  b.arco(BREU, [-0.08, 0.014, 0.138], [0, 0.074, 0.268], [0.08, 0.014, 0.138], 0.0075, 0.0075, 0.5, 0.5);
  b.volume(PELE_CLARA, 0, 0.018, 0.152, 0.048, 0.02, 0.056);
  if (queixo) for (const s of LADOS) {
    // Os caninos ficam atrás dos lábios: só aparecem com a boca aberta.
    b.arco(MARFIM, [s * 0.034, 0.022, 0.15], [s * 0.036, 0.044, 0.158], [s * 0.034, 0.064, 0.154], 0.01);
    a.arco(MARFIM, [s * 0.044, 0.07, 0.146], [s * 0.046, 0.046, 0.154], [s * 0.043, 0.026, 0.15], 0.011);
  }
  // Em camadas, das costeletas ao peito, com o meio mais comprido.
  for (let k = 0; k < 4; k++) for (let i = -8; i <= 8; i++) {
    const x = (i + (k % 2) * 0.5) / 8, giro = x * 1.25, meio = Math.max(0, 1 - x * x), s2 = Math.sin(giro), c = Math.cos(giro);
    const y0 = 0.03 + 0.075 * Math.abs(x) ** 1.6 - k * 0.016, l = 0.085 + 0.125 * meio + 0.022 * Math.sin(i * 5 + k * 2) - (3 - k) * 0.016;
    b.arco(pelo(i + 8 + k * 3), [s2 * 0.112, y0, 0.03 + c * 0.128 - k * 0.014], [s2 * 0.14, y0 - l * 0.45, 0.036 + c * 0.168 - k * 0.012], [s2 * (0.118 - 0.04 * meio), y0 - l, 0.03 + c * 0.142 - k * 0.012], 0.023, 0.014);
  }
  if (queixo) b.montar(queixo).position.copy(queixo.position).negate();
  a.montar(g);
  const olhos = new Pelagem();
  // Pequenos, castanhos e foscos: quem acende é a aura, não o olhar.
  for (const s of LADOS) olhos.volume(0xffffff, s * 0.045, 0.1345, 0.161, 0.0065, 0.0055, 0.004);
  olhos.montar(g, mat(0x4a2a14, { roughness: 0.85 }));
}

/** O tronco da bacia aos ombros: o couro escuro e o pelo das costas; por cima, as roupas da frente (roupas.ts). */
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
  a.montar(g);
  frenteDoOrango(g);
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
  // As faixas de pano, largas e cruzadas: perto do cotovelo e até o punho.
  for (const [k, torto, cor] of [[0.3, 0.026, FAIXA], [0.42, -0.024, FAIXA_ESCURA], [0.62, 0.03, FAIXA], [0.74, -0.02, FAIXA], [0.88, 0.018, FAIXA_ESCURA], [0.97, -0.012, FAIXA]] as const) volta(a, cor, -compr * k, 0.14 - 0.034 * k, 0.14 - 0.034 * k, 0.009, 0.026, torto);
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

/** A coxa. `lado` diz qual das pernas: a face de dentro é rente e escura, para o vão entre as duas aparecer. */
export function coxaDoOrango(g: THREE.Object3D, lado: number, compr: number = MEDIDAS.coxa): void {
  const a = new Pelagem();
  a.arco(PELO[1], [0, 0.07, 0], [0, -compr * 0.45, 0.012], [0, -compr - 0.03, 0], 0.108, 0.112, 0.75, 0.9);
  mechas(a, 46, 0.05, -compr, 0.128, 0.108, 0.15, 0.03, 1, -lado);
  a.montar(g);
}

export function canelaDoOrango(g: THREE.Object3D, lado: number, compr: number = MEDIDAS.canela): void {
  const a = new Pelagem();
  a.arco(PELO[0], [0, 0.03, 0], [0, -compr * 0.5, -0.012], [0, -compr - 0.01, 0], 0.084, 0.088, 0.85, 0.95);
  mechas(a, 42, 0.02, -compr * 0.74, 0.1, 0.102, 0.12, 0.027, 1, -lado);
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
