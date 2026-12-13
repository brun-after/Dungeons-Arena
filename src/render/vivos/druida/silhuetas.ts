import * as THREE from 'three';
import { Escultura } from './escultura';
import { rosto } from './cabecas';
import type { Animal } from '../../../combat/druida/dados';

export function cabecaAnimal(pivo: THREE.Group, animal: Animal, escala: number, mandibula?: THREE.Group) {
  const g = new THREE.Group();
  g.scale.setScalar(escala);
  g.position.y = -0.1 * escala;
  if (mandibula) {
    g.add(mandibula);
    mandibula.position.set(0, 0.02, 0.074);
  }
  rosto(g, animal, false, mandibula);
  pivo.add(g);
}

/** Rémiges e coberteiras em leques sobrepostos. A segunda metade bate no pivô do pulso. */
export function plumagem(g: THREE.Group, lado: number, ponta: boolean, corvo = false) {
  const a = new Escultura();
  for (let camada = 0; camada < 3; camada++) {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const x = (0.025 + t * 0.49) * lado;
      const z = -0.01 - 0.025 * t;
      const l = (1 - camada * 0.26) * (ponta ? 0.52 - 0.19 * t : 0.39 + 0.08 * t);
      const altura = camada * 0.019;
      const d = ponta ? lado * (0.53 + t * 0.47) : lado * (0.12 + t * 0.45);
      const cor = corvo ? (i % 2 ? 0x202334 : 0x333545) : camada === 1 ? (i % 2 ? 0xbab09d : 0x86725d) : (i % 2 ? 0x56493e : 0x392f2b);
      a.arco(cor, [x * 0.94, altura, z + 0.052], [x + d * l * 0.6, altura + 0.055, z - l * 0.4], [x + d * l, altura - 0.047, z - l * (ponta ? 1 - t * 0.7 : 1)], 0.064, 0.018, 0.03, 0.6);
    }
  }
  a.montar(g);
}

export function pelagemDoTronco(g: THREE.Group, urso: boolean) {
  const a = new Escultura();
  const cor = urso ? 0x483124 : 0x665f54;
  const escuro = urso ? 0x281913 : 0x393733;
  const raio = urso ? 0.33 : 0.148;
  a.perfil(cor, urso
    ? [[-0.62, 0, 0, 0], [-0.43, 0, 0.296, 0.288], [-0.17, 0, 0.329, 0.31], [0.23, 0.038, 0.362, 0.37], [0.48, 0.085, 0.261, 0.275], [0.62, 0.065, 0, 0]]
    : [[-0.44, 0.012, 0, 0], [-0.305, 0.01, 0.129, 0.144], [-0.125, 0.035, 0.117, 0.124], [0.155, 0, 0.15, 0.186], [0.32, 0.023, 0.14, 0.206], [0.48, 0.143, 0.095, 0.136], [0.528, 0.16, 0, 0]]);
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 42; i++) {
      const t = i / 42, z = 0.41 - (urso ? 0.88 : 0.74) * t + 0.047 * Math.sin(i * 9);
      const ang = 0.07 + (i % 6) * 0.311 + Math.sin(i * 31.25) * 0.13;
      const x = Math.sin(ang) * raio * lado, y = Math.cos(ang) * raio;
      const alto = (1 - t) ** 2 * 0.105;
      a.arco(i % 3 ? cor : escuro, [x * 0.69, y * 0.83 + alto, z], [x * 1.17, y * 1.17 + alto, z - 0.061], [x * 1.13, y * 1.06 + alto - 0.112, z - 0.133 - 0.053 * Math.cos(i)], urso ? 0.074 : 0.036, urso ? 0.025 : 0.017);
    }
  }
  a.montar(g);
}

export function sombraDeCorvos(g: THREE.Group) {
  const a = new Escultura();
  for (const s of [-1, 1]) {
    a.arco(0x191923, [0, 0.25, 0], [s * 0.16, 0.17, 0], [s * 0.068, -0.075, 0], 0.126, 0.098, 0.45);
    a.arco(0x272833, [s * 0.055, -0.02, 0], [s * 0.13, -0.25, 0.07], [s * 0.19, -0.53, 0], 0.066, 0.074, 0.45);
    a.volume(0x19191f, s * 0.19, -0.515, 0.054, 0.05, 0.035, 0.119);
    for (const i of [-1, 0, 1]) {
      const x = s * 0.19 + i * 0.039;
      a.arco(0x36353b, [s * 0.19, -0.51, 0.087], [x, -0.49, 0.155], [x, -0.55, 0.208], 0.018, 0.021);
    }
    for (let k = 0; k < 8; k++) {
      a.arco(k % 2 ? 0x191923 : 0x2d2f3e, [s * 0.146, 0.216, 0], [s * 0.248, 0.118 - k * 0.027, 0.038], [s * (0.28 + 0.053 * Math.sin(k)), -0.283 - k * 0.032, -0.146], 0.047, 0.019);
    }
    a.arco(0x171722, [s * 0.166, 0.239, 0], [s * 0.318, 0.114, -0.04], [s * 0.302, -0.104, 0.066], 0.071, 0.066, 0.35);
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      a.arco(i % 3 ? 0x242435 : 0x38394b, [s * t * 0.18, 0.2, 0.03], [s * t * 0.3, 0.052, 0.123], [s * t * 0.357, -0.25 + 0.25 * t + 0.058 * Math.sin(9 * i), 0.031], 0.042, 0.018);
    }
  }
  a.montar(g);
  const cabeca = new THREE.Group();
  cabeca.position.set(0, 0.254, 0.04);
  g.add(cabeca);
  cabecaAnimal(cabeca, 'revoada', 0.67);
}

/** Asa em leque dos corvos, com a origem no ombro para o batimento. */
export function asaDeCorvo(ombro: THREE.Group, s: number) {
  const a = new Escultura();
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    a.arco(i % 2 ? 0x242530 : 0x38394b,
      [s * 0.045 * t, 0, 0.033], [s * (0.023 + 0.093 * t), 0.046, 0.03],
      [s * (0.04 + 0.158 * t), 0.023, -0.097 + 0.104 * t], 0.021, 0.008);
  }
  a.montar(ombro);
}
