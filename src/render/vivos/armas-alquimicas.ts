// As armas do Alquimista em 3D (marco 60, 05/12/2026, D-215). A ombreira é armadura do braço direito (vestida por
// ombreira-no-braco.ts); aqui sai só a peça solta do inventário e do retrato: o ombro no alto e as placas descendo pelo
// braço conforme a cobertura (06/12/2026). Os porta-frascos levam o frasco na mão e o suporte dele (a tira de frascos,
// o cinto, o alforje).

import * as THREE from 'three';
import type { Kit } from './armas3d';
import { coberturaDaOmbreira } from '../ombreira-camada';

type Construtor = (k: Kit) => void;

const COURO = 0x4a3424;
const VIDRO = 0x9ccc65;

/** O frasco na mão: o bojo de vidro com o líquido aceso, o gargalo e a rolha. */
function frasco(k: Kit, liquido: number, x = 0, y = 0.08, escala = 1): void {
  const vidro = k.mat(0xd5e8d4, { transparent: true, opacity: 0.55, roughness: 0.1 });
  const bojo = k.bola(0.045 * escala, vidro, x, y, 0, 2);
  bojo.scale.set(1, 1.1, 1);
  k.bola(0.034 * escala, k.brilho(liquido, 0.35 + 0.1 * k.n), x, y - 0.006 * escala, 0, 2);
  k.cil(0.012 * escala, y + 0.04 * escala, y + 0.085 * escala, vidro, x);
  k.cil(0.014 * escala, y + 0.085 * escala, y + 0.1 * escala, k.mat(0x8a6a42), x);
}

/** A placa curva em volta do braço (meia casca afunilada), de `y0` (perto da mão) até `y1` (para o ombro). */
function casca(k: Kit, m: THREE.Material, y0: number, y1: number, r0: number, r1: number, arco = Math.PI * 1.3): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r1, r0, y0 - y1, 16, 1, true, -arco / 2, arco);
  const lado = (m as THREE.MeshStandardMaterial).clone();
  lado.side = THREE.DoubleSide;
  return k.add(new THREE.Mesh(geo, lado), 0, (y0 + y1) / 2, 0);
}

/** A lâmina do ombro: a calota de uma esfera achatada, virada para fora do corpo (+x) como cobre o ombro. */
function cupula(k: Kit, m: THREE.Material, y: number, r: number, x = 0): THREE.Mesh {
  const lado = (m as THREE.MeshStandardMaterial).clone();
  lado.side = THREE.DoubleSide;
  const c = k.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, 1.0), lado), x, y, 0);
  c.scale.set(1, 0.62, 0.95);
  c.rotation.z = -0.35;
  return c;
}

/**
 * A ombreira como peça solta (o inventário e o retrato): o ombro em cima e as placas descendo pelo braço até onde ela
 * cobre (ombreira-camada.ts), como fica vestida no braço direito. Nada na mão: não é arma de segurar (06/12/2026).
 */
function ombreiraDe(k: Kit, modelo: string, cor: number, metalica: boolean, gravura: number): void {
  const e = coberturaDaOmbreira(modelo, k.n);
  const m = metalica ? k.mat(cor, { metalness: 0.7, roughness: 0.4 }) : k.mat(cor, { roughness: 0.75 });
  const borda = metalica ? k.enfeite() : k.mat(0x2e2018, { roughness: 0.9 });
  const luz = k.brilho(gravura, 0.4 + 0.15 * e);
  // as lâminas do ombro, uma sobre a outra, com o círculo gravado na de cima
  const laminas = Math.min(4, 1 + Math.ceil(e / 2) + (e >= 5 ? 1 : 0));
  for (let i = 0; i < laminas; i++) cupula(k, i % 2 && e >= 2 ? borda : m, -0.02 - i * 0.04, 0.11 + 0.005 * e - i * 0.01, i * 0.012);
  const selo = k.curva(0.028, Math.PI * 2, 0.004, e >= 2 ? luz : borda, 0.02, -0.005, 0);
  selo.position.z = 0.085;
  selo.rotation.x = -0.6;
  if (e < 1) k.curva(0.062, Math.PI * 1.3, 0.007, k.mat(COURO), 0, -0.1, -Math.PI * 0.15).rotation.x = Math.PI / 2;
  // o braçal, a cotoveleira, o avambraço com o círculo e a manopla, conforme a cobertura
  if (e >= 1) casca(k, m, -0.04, -0.24, 0.06, 0.064, e >= 3 ? Math.PI * 2 : Math.PI * 1.3);
  if (e >= 2) {
    casca(k, borda, -0.24, -0.3, 0.064, 0.05, Math.PI * 1.1);
    k.bola(0.014, e >= 4 ? luz : k.enfeite(), 0, -0.27, 0.06);
  }
  if (e >= 3) {
    casca(k, m, -0.3, -0.5, 0.068, 0.05, e >= 4 ? Math.PI * 2 : Math.PI * 1.3);
    k.curva(0.024, Math.PI * 2, 0.004, luz, 0, -0.4, 0).position.z = 0.062;
    k.curva(0.052, Math.PI * 1.3, 0.007, borda, 0, -0.5, -Math.PI * 0.15).rotation.x = Math.PI / 2;
  }
  if (e >= 4) {
    k.caixa(0.075, 0.09, 0.05, m, 0, -0.56);
    k.caixa(0.082, 0.02, 0.058, borda, 0, -0.6);
  }
  if (e >= 5) {
    k.bola(0.03, luz, 0, -0.27, 0, 2);
    k.bola(0.026, luz, 0, -0.51, 0, 2);
    k.caixa(0.008, 0.18, 0.008, luz, 0, -0.14, 0.066);
    k.caixa(0.008, 0.18, 0.008, luz, 0, -0.4, 0.07);
    for (let i = 0; i < 4; i++) k.caixa(0.016, 0.07, 0.02, m, -0.027 + i * 0.018, -0.64);
  }
}

/** O porta-frascos: o frasco na mão e o suporte (a tira, o cinto ou o alforje) pendurado abaixo. */
function portaFrascos(k: Kit, liquido: number, suporte: 'tira' | 'cinto' | 'alforje'): void {
  frasco(k, liquido, 0, 0.09, 1 + 0.04 * k.n);
  const couro = k.mat(suporte === 'alforje' ? 0x6a4a2a : COURO, { roughness: 0.8 });
  if (suporte === 'tira') {
    k.caixa(0.03, 0.26, 0.012, couro, 0.06, -0.08, 0, 0.25);
    for (let i = 0; i < 2 + Math.floor(k.n / 2); i++) frasco(k, i % 2 ? 0xc0392b : liquido, 0.035 + i * 0.016, -0.02 - i * 0.07, 0.5);
  } else if (suporte === 'cinto') {
    k.caixa(0.2, 0.035, 0.03, couro, 0.02, -0.06);
    k.caixa(0.03, 0.03, 0.035, k.enfeite(), 0.02, -0.06);
    for (let i = 0; i < 1 + Math.floor(k.n / 2); i++) frasco(k, liquido, -0.06 + i * 0.06, -0.12, 0.45);
  } else {
    const bolsa = k.caixa(0.12, 0.1, 0.05, couro, 0.02, -0.1);
    bolsa.rotation.z = 0.1;
    k.caixa(0.125, 0.04, 0.055, k.mat(0x5a3d22), 0.02, -0.06);
    if (k.n >= 2) k.bola(0.012, k.enfeite(), 0.02, -0.07, 0.03);
  }
  if (k.n >= 3) k.cristais(0, 0.09, 0.09);
}

export const ARMAS_ALQUIMICAS: Readonly<Record<string, Construtor>> = {
  ombreira: (k) => { ombreiraDe(k, 'ombreira', 0x5e4630, false, 0x9ccc65); },
  ombreiralatao: (k) => { ombreiraDe(k, 'ombreiralatao', 0x7e6236, true, 0x9ccc65); },
  ombreiracobre: (k) => { ombreiraDe(k, 'ombreiracobre', 0x8a4a22, true, 0x7ee0bb); },
  ombreiraprata: (k) => { ombreiraDe(k, 'ombreiraprata', 0x9aa2aa, true, 0x85c1e9); },
  ombreiraoricalco: (k) => { ombreiraDe(k, 'ombreiraoricalco', 0xa07a2a, true, 0xff8a65); },
  bandoleira: (k) => { portaFrascos(k, VIDRO, 'tira'); },
  cinturao: (k) => { portaFrascos(k, 0xc0392b, 'cinto'); },
  alforje: (k) => { portaFrascos(k, 0x5dade2, 'alforje'); },
};
