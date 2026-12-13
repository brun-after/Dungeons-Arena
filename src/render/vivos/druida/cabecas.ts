import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import type { Corpo } from '../sombrio-base';
import { grupoNaFrente } from './frente';
import { Escultura } from './escultura';

const lados = [-1, 1];
const marfim = 0xe2d1a3;
const breu = 0x130f0e;
const iris = 0xb6d862;

export function lamina(compr: number): THREE.Group {
  const g = new THREE.Group();
  const a = new Escultura();
  a.arco(0xb1b4ae, [0, 0, 0], [0.16, 0.56, 0], [-0.08, 1, 0], 0.075, 0.025);
  a.montar(g);
  g.scale.setScalar(compr);
  return g;
}

function olhos(a: Escultura, x: number, y: number, z: number, r: number, sobrancelha: number, anfibio = false) {
  for (const s of lados) {
    const cx = x * s;
    a.volume(breu, cx, y, z, r * 1.45, r * 1.12, r);
    a.volume(anfibio ? 0xddac40 : iris, cx + s * r * 0.15, y, z + r * 0.52, r, r * 0.84, r * 0.73);
    a.volume(breu, cx + s * r * 0.17, y, z + r * 1.04, r * (anfibio ? 0.86 : 0.39), r * (anfibio ? 0.3 : 0.62), r * 0.29);
    a.volume(0xfffbdc, cx - r * 0.21, y + r * 0.28, z + r * 1.25, r * 0.17, r * 0.17, r * 0.11);
    if (!anfibio) a.arco(sobrancelha, [cx - s * r * 1.35, y + r * 0.4, z + r * 0.42], [cx, y + r * 1.65, z + r], [cx + s * r * 2.6, y + r * 1.55, z - r * 2], r * 0.65, r * 0.47);
  }
}

function juba(a: Escultura, largura: number, cor: number, sombra: number, claro: number) {
  for (const s of lados) {
    for (let i = 0; i < 18; i++) {
      const f = i / 17, h = 0.23 - 0.24 * f, d = 0.05 * Math.sin(17 * i);
      const x = largura * s * (0.68 + Math.sin(f * 3.14) * 0.21);
      a.arco(i % 4 === 1 ? claro : i % 3 ? cor : sombra,
        [x * 0.68, h, 0.08 + d], [x * 1.3, h + 0.025, 0.015 + d], [x * (1.23 + 0.11 * Math.sin(i * 8)), h - 0.073 - 0.08 * f, -0.11 + d], 0.042, 0.022, 0, 0.6, true);
    }
  }
}

function predador(a: Escultura, urso: boolean, mandibula?: THREE.Group) {
  const queixo = mandibula ? new Escultura() : a;
  const pelo = urso ? 0x503527 : 0x625e56, escuro = urso ? 0x2d1a15 : 0x2d2b2b;
  const claro = urso ? 0x906a46 : 0xb8b2a1;
  const w = urso ? 0.193 : 0.149, z = urso ? 0.295 : 0.337;
  a.perfil(pelo, [[-0.19, 0.08, 0, 0], [-0.13, 0.09, w * 0.87, 0.14], [0, 0.11, w, 0.154], [0.105, 0.12, w * 0.82, 0.119], [0.17, 0.1, w * 0.45, 0.067], [0.202, 0.09, 0, 0]]);
  juba(a, w, pelo, escuro, claro);
  a.perfil(claro, [[0.05, 0.074, 0, 0], [0.11, 0.08, w * 0.69, 0.084], [z - 0.06, 0.073, w * 0.5, 0.055], [z, 0.068, w * 0.43, 0.042], [z + 0.017, 0.07, 0, 0]]);
  a.volume(breu, 0, 0.094, z, 0.047, 0.032, 0.039);
  a.volume(0x35151a, 0, 0.002, 0.187, 0.07, 0.057, 0.095);
  queixo.arco(escuro, [0, 0.02, 0.074], [0, -0.044, 0.17], [0, -0.048, z - 0.015], 0.079, 0.033, 0.5);
  queixo.volume(0x9e5553, 0, -0.025, z - 0.074, 0.047, 0.014, 0.068);
  for (const s of lados) {
    if (urso) {
      a.volume(pelo, s * 0.135, 0.24, -0.046, 0.068, 0.069, 0.054);
      a.volume(escuro, s * 0.135, 0.24, -0.016, 0.045, 0.044, 0.042);
    } else {
      a.arco(escuro, [s * 0.079, 0.15, -0.035], [s * 0.103, 0.275, -0.05], [s * 0.154, 0.365, -0.079], 0.063, 0.044);
      a.arco(0x996f61, [s * 0.083, 0.21, 0.005], [s * 0.111, 0.286, 0.002], [s * 0.144, 0.34, -0.054], 0.031, 0.018);
    }
    a.arco(claro, [s * 0.035, 0.109, 0.156], [s * 0.136, 0.095, 0.144], [s * w * 1.32, 0.018, 0], 0.042, 0.04);
    for (let i = 0; i < 4; i++) {
      const d = z - 0.04 - i * 0.035;
      const x = s * (0.048 + i * 0.006);
      a.arco(marfim, [x, 0.048, d], [x, 0.012, d + 0.007], [x, i === 0 ? -0.025 : 0.004, d - 0.007], i === 0 ? 0.012 : 0.008);
    }
    queixo.arco(marfim, [s * 0.039, -0.049, z - 0.025], [s * 0.044, -0.025, z - 0.02], [s * 0.047, 0.006, z - 0.015], 0.01);
  }
  if (mandibula) queixo.montar(mandibula).position.copy(mandibula.position).negate();
  olhos(a, w * 0.55, 0.153, 0.143, 0.021, escuro);
}

function ave(a: Escultura, corvo: boolean) {
  const dorso = corvo ? 0x20202c : 0x534437, gola = corvo ? 0x313549 : 0xb7aa8c;
  a.perfil(dorso, [[-0.196, 0.122, 0, 0], [-0.09, 0.11, 0.14, 0.139], [0.03, 0.116, 0.139, 0.155], [0.11, 0.11, 0.115, 0.113], [0.165, 0.12, 0, 0]]);
  juba(a, 0.13, dorso, 0x171822, gola);
  a.volume(gola, 0, 0.045, 0.066, 0.129, 0.103, 0.118);
  for (const s of lados) {
    for (let i = 0; i < 7; i++) {
      const d = i * 0.016;
      a.arco(i % 2 ? dorso : gola, [s * 0.021, 0.112 - d, 0.146], [s * 0.1, 0.1 - d, 0.113], [s * 0.175, -0.045 - d, 0.037], 0.023, 0.014);
    }
  }
  const bico = corvo ? 0x292933 : 0xbd8c36;
  a.perfil(bico, [[0.102, 0.101, 0, 0], [0.15, 0.117, 0.062, 0.055], [0.217, 0.117, 0.044, 0.035], [corvo ? 0.345 : 0.269, corvo ? 0.063 : 0.048, 0.003, 0.003]]);
  a.arco(breu, [0, 0.087, 0.197], [0, 0.085, corvo ? 0.3 : 0.276], [0, corvo ? 0.053 : 0.019, corvo ? 0.354 : 0.257], 0.03, 0.02);
  olhos(a, 0.083, 0.158, 0.124, 0.024, dorso);
}

function sapo(a: Escultura) {
  a.perfil(0x626937, [[-0.16, 0.09, 0, 0], [-0.06, 0.093, 0.205, 0.122], [0.085, 0.086, 0.219, 0.097], [0.185, 0.081, 0.167, 0.068], [0.238, 0.074, 0, 0]]);
  a.volume(0xb4a367, 0, 0.003, 0.063, 0.193, 0.067, 0.166);
  for (const s of lados) {
    a.volume(0x697239, s * 0.129, 0.161, 0.081, 0.081, 0.079, 0.095);
    a.arco(0x341f17, [s * 0.2, 0.069, 0.112], [s * 0.166, 0.025, 0.238], [0, 0.052, 0.235], 0.018, 0.016, 0.8);
    for (let i = 0; i < 12; i++) a.volume(i % 2 ? 0x353e20 : 0x939454, s * (0.05 + 0.012 * i), 0.184 - 0.001 * i * i, -0.026 + 0.049 * Math.sin(i * 7), 0.019, 0.021, 0.024);
  }
  olhos(a, 0.134, 0.18, 0.148, 0.034, 0x555729, true);
}

function herbivoro(a: Escultura, tatu: boolean) {
  const pelo = tatu ? 0x66503e : 0x805536;
  const z = tatu ? 0.369 : 0.31;
  a.perfil(pelo, [[-0.16, 0.1, 0, 0], [-0.045, 0.117, 0.139, 0.146], [0.075, 0.117, 0.123, 0.137], [0.156, 0.094, 0.092, 0.088], [z - 0.044, 0.04, 0.052, 0.05], [z, 0.047, 0, 0]]);
  a.volume(tatu ? 0x442e25 : breu, 0, 0.054, z - 0.015, 0.05, 0.031, 0.04);
  a.arco(0xc7b594, [0, 0.039, 0.072], [0, -0.021, 0.174], [0, 0.011, z - 0.014], 0.068, 0.035, 0.34);
  for (const s of lados) {
    const tip = tatu ? 0.178 : 0.31, h = tatu ? 0.351 : 0.247;
    a.arco(pelo, [s * 0.076, 0.166, 0], [s * tip * 0.74, 0.204, -0.049], [s * tip, h, -0.083], 0.055, 0.047);
    a.arco(0xc49a80, [s * 0.104, 0.186, 0.026], [s * tip * 0.78, 0.21, -0.005], [s * tip * 0.94, h - 0.012, -0.052], 0.031, 0.024);
    a.arco(0xc1a881, [s * 0.05, 0.116, 0.177], [s * 0.11, 0.089, 0.135], [s * 0.135, 0.061, 0.031], 0.022, 0.017);
  }
  if (tatu) for (let i = 0; i < 6; i++) {
    const d = i * 0.05;
    a.volume(i % 2 ? 0x806448 : 0x594232, 0, 0.197 - d * d * 1.52, -0.09 + d, 0.146 - d * 0.18, 0.076, 0.061);
  }
  olhos(a, 0.089, 0.13, 0.138, 0.02, 0x372519);
}

export function galhadaGrande(g: THREE.Group, escala = 1, laminas = false): void {
  const a = new Escultura();
  for (const s of lados) {
    const base = 0x69472d;
    a.arco(base, [s * 0.065, 0.195, 0], [s * 0.195, 0.33, -0.04], [s * 0.41, 0.367, -0.108], 0.027, 0.026, 0.42, 1);
    a.arco(0x94724c, [s * 0.345, 0.347, -0.084], [s * 0.533, 0.42, -0.161], [s * 0.468, 0.648, -0.19], 0.016);
    for (let i = 0; i < 4; i++) {
      const x = 0.13 + i * 0.073, h = 0.25 + 0.032 * i;
      a.arco(i % 2 ? 0x876044 : 0x997651, [s * x, h, -0.02 * i], [s * (x - 0.063), h + 0.09, 0.053], [s * (x + 0.004), h + 0.176 + i * 0.014, 0.023], 0.015, 0.014, 0, 1);
      a.arco(0x526435, [s * x, h, 0], [s * (x + 0.042), h - 0.019, 0.009], [s * (x + 0.061), h - 0.085, 0.012], 0.023, 0.008);
    }
    if (laminas) {
      const ponta = lamina(0.19);
      ponta.position.set(s * 0.393, 0.377, -0.11);
      ponta.rotation.z = -s * 1.36;
      g.add(ponta);
    }
  }
  a.montar(g).scale.setScalar(escala);
}

export function rosto(g: THREE.Group, animal: Animal, quimera = false, mandibula?: THREE.Group) {
  const a = new Escultura();
  switch (animal) {
    case 'lobo': case 'urso': predador(a, animal === 'urso', mandibula); break;
    case 'falcao': case 'revoada': ave(a, animal === 'revoada'); break;
    case 'sapo': sapo(a); break;
    case 'tatu': case 'cervo': herbivoro(a, animal === 'tatu'); break;
  }
  a.montar(g);
  if (animal === 'cervo') galhadaGrande(g, 1, quimera);
}

export function cabecaDaQuimera(c: Corpo, animal: Animal, saida: THREE.Object3D[]) {
  const g = grupoNaFrente(c, c.p('Head'));
  rosto(g, animal, true);
  c.prender('Head', g, saida);
}
