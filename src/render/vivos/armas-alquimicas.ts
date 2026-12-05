// As armas do Alquimista em 3D (marco 60, 05/12/2026, D-215). A ombreira é a placa que cobre o antebraço e cresce com
// a raridade: no comum só a braçadeira de couro; no raro ganha as lâminas do cotovelo; no lendário sobe até o ombro,
// cobrindo o braço inteiro, com o círculo gravado aceso. Os porta-frascos levam o frasco na mão e o suporte dele (a
// tira de frascos, o cinto, o alforje). O cabo fica na origem; a placa desce para -y (o antebraço), o frasco sobe.

import * as THREE from 'three';
import type { Kit } from './armas3d';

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

/** A cúpula das lâminas do ombro (o arco de cima de uma esfera achatada). */
function cupula(k: Kit, m: THREE.Material, y: number, r: number): THREE.Mesh {
  const lado = (m as THREE.MeshStandardMaterial).clone();
  lado.side = THREE.DoubleSide;
  const c = k.add(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 8, -Math.PI * 0.7, Math.PI * 1.4, 0, Math.PI * 0.5), lado), 0, y, 0.005);
  c.rotation.x = Math.PI;
  c.scale.set(1, 0.55, 1);
  return c;
}

/**
 * A ombreira: a placa do antebraço, afunilada, com a aba virada no punho e a nervura no meio; do raro em diante a
 * cotoveleira em cone e, no lendário e na última, as três lâminas do ombro, cobrindo o braço inteiro.
 */
function ombreiraDe(k: Kit, cor: number, metalica: boolean, gravura: number): void {
  const m = metalica ? k.mat(cor, { metalness: 0.7, roughness: 0.4 }) : k.mat(cor, { roughness: 0.75 });
  const borda = metalica ? k.enfeite() : k.mat(0x2e2018, { roughness: 0.9 });
  const antebraco = 0.22 + 0.02 * k.n;
  casca(k, m, -0.02, -0.02 - antebraco, 0.045, 0.058);
  // a aba virada no punho e a nervura do meio
  k.curva(0.047, Math.PI * 1.3, 0.008, borda, 0, -0.022, -Math.PI * 0.15).rotation.x = Math.PI / 2;
  k.caixa(0.012, antebraco * 0.9, 0.012, borda, 0, -0.02 - antebraco / 2, 0.052);
  // as tiras que prendem a placa
  for (let i = 0; i < 2; i++) k.curva(0.056, Math.PI * 1.3, 0.005, k.mat(COURO), 0, -0.07 - i * antebraco * 0.55, -Math.PI * 0.15).rotation.x = Math.PI / 2;
  let fim = -0.02 - antebraco;
  // a cotoveleira (raro em diante) e o braço de cima (épico em diante)
  if (k.n >= 2) {
    casca(k, borda, fim, fim - 0.06, 0.062, 0.04, Math.PI * 1.1);
    k.bola(0.014, k.enfeite(), 0, fim - 0.03, 0.055);
    fim -= 0.06;
  }
  if (k.n >= 3) {
    casca(k, m, fim - 0.005, fim - 0.18, 0.055, 0.065);
    fim -= 0.18;
  }
  // as lâminas do ombro (lendário e última), cada uma por cima da de baixo
  if (k.n >= 4) for (let i = 0; i < 3; i++) cupula(k, i === 2 ? m : borda, fim - 0.02 - i * 0.03, 0.085 + i * 0.012);
  // o círculo gravado no dorso da placa (aceso do raro em diante)
  const aceso = k.n >= 2 ? k.brilho(gravura, 0.4 + 0.15 * k.n) : k.mat(gravura, { roughness: 0.5 });
  const aro = k.curva(0.026, Math.PI * 2, 0.004, aceso, 0, -0.02 - antebraco * 0.45, 0);
  aro.position.z = 0.058;
  if (k.n >= 3) k.add(new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.003, 4, 3), aceso), 0, -0.02 - antebraco * 0.45, 0.059);
  frasco(k, VIDRO, 0, 0.05, 0.8);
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
  ombreira: (k) => { ombreiraDe(k, 0x5e4630, false, 0x9ccc65); },
  ombreiralatao: (k) => { ombreiraDe(k, 0x7e6236, true, 0x9ccc65); },
  ombreiracobre: (k) => { ombreiraDe(k, 0x8a4a22, true, 0x7ee0bb); },
  ombreiraprata: (k) => { ombreiraDe(k, 0x9aa2aa, true, 0x85c1e9); },
  ombreiraoricalco: (k) => { ombreiraDe(k, 0xa07a2a, true, 0xff8a65); },
  bandoleira: (k) => { portaFrascos(k, VIDRO, 'tira'); },
  cinturao: (k) => { portaFrascos(k, 0xc0392b, 'cinto'); },
  alforje: (k) => { portaFrascos(k, 0x5dade2, 'alforje'); },
};
