// Marco 61 (12/12/2026, D-223): as cabeças das quimeras e dos gigantes do Druida. A cabeça inteira é a do animal que
// é o corpo: maior que a humana e por cima dela (a humana fica dentro), presa ao osso da cabeça para acompanhar o olhar
// da animação. Medidas em metros do rig, com o osso `Head` na base do crânio, o alto para +y e a frente para +z. Todas
// levam a marca do Druida acesa na testa.

import { grupoNaFrente } from './frente';
import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { bola, em, marcaDoDruida, mat, osso } from '../feras-vivas';
import { Corpo } from '../sombrio-base';

/** Uma lâmina das garras do Druida (o aço curvo com o fio claro), ao longo do +y. */
export function lamina(compr: number): THREE.Group {
  const g = new THREE.Group();
  const aco = mat(0xc8ccd0, { metalness: 0.85, roughness: 0.3 });
  const fio = mat(0xe8fff0, { emissive: 0x8fe07a, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.2 });
  const corpo = new THREE.Mesh(new THREE.ConeGeometry(compr * 0.16, compr, 4), aco);
  corpo.scale.set(1, 1, 0.25);
  corpo.position.y = compr / 2;
  corpo.rotation.z = 0.12;
  g.add(corpo);
  const borda = new THREE.Mesh(new THREE.BoxGeometry(compr * 0.02, compr * 0.8, compr * 0.03), fio);
  borda.position.set(compr * 0.07, compr * 0.45, 0);
  borda.rotation.z = 0.12;
  g.add(borda);
  return g;
}

const olho = (cor: number) => mat(cor, { emissive: cor, emissiveIntensity: 1.1, roughness: 0.2 });
const cone = (r: number, h: number, m: THREE.Material, lados = 8) => new THREE.Mesh(new THREE.ConeGeometry(r, h, lados), m);

/** A gola de pelo (ou de penas) em volta do pescoço, que esconde a emenda com o corpo humano. */
function gola(g: THREE.Group, raio: number, m: THREE.Material, n = 12, compr = 0.1): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.add(em(cone(0.035, compr, m, 5), Math.sin(a) * raio, -0.02, Math.cos(a) * raio * 0.9, Math.PI - 0.5 * Math.cos(a), 0, 0.5 * Math.sin(a)));
  }
}

function lobo(g: THREE.Group): void {
  const pelo = mat(0x5f5b56), dorso = mat(0x2b2724), claro = mat(0xb9b2a6);
  g.add(em(bola(0.15, pelo, 1, 0.92, 1.1), 0, 0.1, 0));
  g.add(em(bola(0.1, dorso, 1, 0.45, 1.2), 0, 0.19, -0.02));
  g.add(em(cone(0.075, 0.24, claro, 10), 0, 0.06, 0.24, Math.PI / 2));
  g.add(em(bola(0.03, mat(0x111111, { roughness: 0.25 })), 0, 0.075, 0.36));
  g.add(em(cone(0.055, 0.2, claro, 8), 0, 0.0, 0.2, Math.PI / 2 + 0.15));
  for (const s of [-1, 1]) {
    g.add(em(cone(0.05, 0.16, dorso, 4), s * 0.08, 0.27, -0.02, -0.1, 0, -s * 0.15));
    g.add(em(bola(0.022, olho(0xffb347)), s * 0.065, 0.13, 0.12));
    for (const k of [0, 1]) g.add(em(cone(0.008, 0.035, mat(0xf2eee0), 4), s * (0.03 + k * 0.02), 0.025, 0.28 - k * 0.04, Math.PI));
  }
  gola(g, 0.14, pelo, 14, 0.13);
  marcaDoDruida(g, 0.14, 0.17, 0.13);
}

function urso(g: THREE.Group): void {
  const pelo = mat(0x5e3c25), escuro = mat(0x3a2416), claro = mat(0x9a7652);
  g.add(em(bola(0.17, pelo, 1.12, 0.95, 1.05), 0, 0.1, 0));
  g.add(em(bola(0.085, claro, 1, 0.8, 1.25), 0, 0.05, 0.17));
  g.add(em(bola(0.035, mat(0x111111, { roughness: 0.25 }), 1.3, 0.9, 1), 0, 0.07, 0.27));
  for (const s of [-1, 1]) {
    g.add(em(bola(0.055, pelo), s * 0.13, 0.25, -0.02));
    g.add(em(bola(0.032, escuro, 1, 1, 0.5), s * 0.13, 0.25, 0.01));
    g.add(em(bola(0.02, olho(0x6a3a10)), s * 0.07, 0.14, 0.14));
    g.add(em(cone(0.012, 0.05, mat(0xe8dcc0), 5), s * 0.035, 0.0, 0.2, Math.PI));
  }
  gola(g, 0.17, pelo, 16, 0.14);
  marcaDoDruida(g, 0.17, 0.19, 0.14);
}

function falcao(g: THREE.Group): void {
  const penas = mat(0x7a4f2a), escuras = mat(0x3f2a18), claras = mat(0xe6dcc4), amarelo = mat(0xe1b12c, { roughness: 0.4 });
  g.add(em(bola(0.14, penas, 1, 1.05, 1.1), 0, 0.11, 0));
  g.add(em(bola(0.12, claras, 1, 0.8, 0.9), 0, 0.05, 0.05));
  const bico = cone(0.05, 0.16, amarelo, 8);
  g.add(em(bico, 0, 0.08, 0.19, Math.PI / 2 + 0.6));
  g.add(em(bola(0.03, amarelo, 1.3, 0.8, 1), 0, 0.11, 0.13));
  for (const s of [-1, 1]) {
    g.add(em(bola(0.032, olho(0xffc04a)), s * 0.075, 0.14, 0.1));
    g.add(em(bola(0.03, escuras, 1.6, 0.6, 1), s * 0.08, 0.17, 0.08));
  }
  // A crista de penas para trás.
  for (let i = 0; i < 5; i++) g.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.012, 0.16), escuras), (i - 2) * 0.03, 0.2 - Math.abs(i - 2) * 0.01, -0.12, 0.5, (i - 2) * 0.12, 0));
  gola(g, 0.13, penas, 14, 0.11);
  marcaDoDruida(g, 0.14, 0.2, 0.12);
}

function sapo(g: THREE.Group): void {
  const pele = mat(0x5a7a3a, { roughness: 0.55 }), manchas = mat(0x2f4420), barriga = mat(0xd8d39a);
  g.add(em(bola(0.17, pele, 1.3, 0.62, 1.05), 0, 0.09, 0.03));
  g.add(em(bola(0.12, barriga, 1.25, 0.5, 0.9), 0, 0.03, 0.06));
  for (const s of [-1, 1]) {
    g.add(em(bola(0.06, pele), s * 0.12, 0.17, 0.06));
    g.add(em(bola(0.045, olho(0xe8c040)), s * 0.13, 0.19, 0.1));
    g.add(em(bola(0.03, manchas, 1, 0.3, 1), s * 0.07, 0.15, -0.08));
  }
  // A boca larga de ponta a ponta.
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 6, 20, Math.PI), mat(0x2a1a14));
  g.add(em(boca, 0, 0.07, 0.05, Math.PI / 2, 0, 0));
  gola(g, 0.16, pele, 12, 0.08);
  marcaDoDruida(g, 0.15, 0.15, 0.17);
}

function tatu(g: THREE.Group): void {
  const casco = mat(0x9a8566, { roughness: 0.45 }), cinta = mat(0x6d5a42), pele = mat(0xc8a98a);
  g.add(em(bola(0.13, pele, 1, 0.9, 1.1), 0, 0.09, 0));
  // O capacete de placas da testa à nuca.
  for (let i = 0; i < 4; i++) {
    const placa = new THREE.Mesh(new THREE.SphereGeometry(0.15 - i * 0.008, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? casco : cinta);
    placa.scale.set(1, 0.6, 0.35);
    g.add(em(placa, 0, 0.12, 0.08 - i * 0.07, 0.3 - i * 0.2));
  }
  g.add(em(cone(0.06, 0.26, pele, 8), 0, 0.05, 0.22, Math.PI / 2 + 0.1));
  for (const s of [-1, 1]) {
    g.add(em(cone(0.04, 0.15, pele, 5), s * 0.08, 0.22, -0.06, -0.2, 0, -s * 0.3));
    g.add(em(bola(0.018, olho(0x2a1a0a)), s * 0.07, 0.11, 0.1));
  }
  gola(g, 0.13, cinta, 12, 0.09);
  marcaDoDruida(g, 0.14, 0.14, 0.12);
}

function corvo(g: THREE.Group): void {
  const penas = mat(0x1c1a22, { roughness: 0.5 }), bico = mat(0x0c0c0e, { roughness: 0.3 });
  g.add(em(bola(0.14, penas, 1, 1.05, 1.15), 0, 0.11, 0));
  const b = cone(0.055, 0.22, bico, 8);
  g.add(em(b, 0, 0.09, 0.22, Math.PI / 2 + 0.25));
  for (const s of [-1, 1]) g.add(em(bola(0.024, olho(0xff5a3a)), s * 0.07, 0.15, 0.1));
  // As penas eriçadas do alto e a gola desgrenhada.
  for (let i = 0; i < 7; i++) g.add(em(cone(0.02, 0.14, penas, 4), (i - 3) * 0.035, 0.22, -0.06 - Math.abs(i - 3) * 0.01, -0.9, 0, (i - 3) * 0.15));
  gola(g, 0.14, penas, 16, 0.16);
  marcaDoDruida(g, 0.14, 0.18, 0.13);
}

function cervo(g: THREE.Group): void {
  const pelo = mat(0x8a5432), claro = mat(0xe8d6b8);
  g.add(em(bola(0.12, pelo, 0.95, 1, 1.25), 0, 0.12, 0.02));
  g.add(em(cone(0.06, 0.22, pelo, 9), 0, 0.08, 0.2, Math.PI / 2 + 0.2));
  g.add(em(bola(0.028, mat(0x111111, { roughness: 0.2 })), 0, 0.05, 0.31));
  g.add(em(bola(0.07, claro, 1, 0.8, 1), 0, 0.03, 0.08));
  for (const s of [-1, 1]) {
    g.add(em(cone(0.04, 0.14, pelo, 5), s * 0.11, 0.17, -0.02, 0, 0, -s * 1.25));
    g.add(em(bola(0.02, olho(0x2a1a10)), s * 0.07, 0.15, 0.1));
  }
  gola(g, 0.12, pelo, 12, 0.1);
  galhadaGrande(g, 1, true);
  marcaDoDruida(g, 0.12, 0.2, 0.12);
}

const CABECAS: Readonly<Record<Animal, (g: THREE.Group) => void>> = { lobo, urso, falcao, sapo, tatu, revoada: corvo, cervo };

/** A cabeça do animal `a` presa ao osso da cabeça (em `saida`). */
export function cabecaDaQuimera(c: Corpo, a: Animal, saida: THREE.Object3D[]): void {
  const g = grupoNaFrente(c, c.p('Head'));
  CABECAS[a](g);
  c.prender('Head', g, saida);
}

/**
 * A galhada grande (a peça doada do cervo, ou a do corpo de cervo): as hastes com pontas, folhas e flores. No corpo de
 * cervo, as garras do Druida vão amarradas nas pontas (`laminas`).
 */
export function galhadaGrande(g: THREE.Group, escala = 1, laminas = false): void {
  const chifre = mat(0xd8c8a0, { roughness: 0.6 });
  for (const s of [-1, 1]) {
    const haste = new THREE.Group();
    haste.position.set(s * 0.07, 0.22, -0.02);
    haste.rotation.set(-0.45, 0, -s * 0.5);
    g.add(haste);
    haste.add(em(osso(0.022 * escala, 0.38 * escala, chifre, 0.012), 0, 0, 0, Math.PI));
    for (let i = 1; i <= 4; i++) {
      const ponta = osso(0.014 * escala, (0.2 - i * 0.025) * escala, chifre, 0.005);
      haste.add(em(ponta, 0, 0.38 * escala * (i / 4.4), 0, Math.PI - 0.9 + (i % 2) * 0.35, 0, s * 0.3));
    }
    for (const [y, cor] of [[0.2, 0xf4e6a8], [0.3, 0x6f9e48], [0.12, 0xe89ab0]] as const) haste.add(em(bola(0.03 * escala, mat(cor, { roughness: 0.7 }), 1, 0.6, 1), s * 0.02, y * escala, 0.02));
    if (laminas) haste.add(em(lamina(0.16 * escala), 0, 0.4 * escala, 0, 0, 0, s * 0.4));
  }
}
