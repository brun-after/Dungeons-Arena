import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { Corpo, type Ossos, type PecaSombria } from '../sombrio-base';
import { entreOssos, noOsso } from './pecas-doadas';
import { Escultura } from './escultura';

type Saida = THREE.Object3D[];
const pelagens: Record<Animal, [number, number]> = {
  lobo: [0x696258, 0x393637], urso: [0x543629, 0x321f1a], tatu: [0x85694b, 0x503c2f],
  falcao: [0x745943, 0x433831], sapo: [0x666e39, 0x414827], revoada: [0x292b3b, 0x141522], cervo: [0x865835, 0x553221],
};
const lados = ['l', 'r'] as const;

function membro(c: Corpo, de: string, ate: string, animal: Animal, raio: number, saida: Saida) {
  const [cor, sombra] = pelagens[animal];
  const ave = animal === 'falcao' || animal === 'revoada';
  const a = new Escultura();
  const h = c.p(ate).distanceTo(c.p(de)) / c.u / 2;
  a.arco(cor, [0, -h - raio * 0.4, 0], [0, -h * 0.3, raio * 0.24], [0, h + raio * 0.3, 0], raio, raio * 1.13, 0.63, 0.73);
  // Duas voltas de couro com rebites de latão deixam a articulação visível.
  if (de.startsWith('lowerarm') || de.startsWith('calf')) {
    for (const t of [0.48, 0.71]) {
      const r = raio * (1.14 - t * 0.23);
      a.arco(0x422818, [0, h * t - 0.022, 0], [0, h * t, 0], [0, h * t + 0.022, 0], r, r * 1.19, 0.98, 0.98);
      a.volume(0xac8249, 0, h * t, r * 1.18, 0.014, 0.014, 0.012);
    }
  }
  const n = animal === 'cervo' ? 5 : 14;
  for (let i = 0; i < n; i++) {
    const ang = i * 2.4, x = Math.sin(ang) * raio, z = Math.cos(ang) * raio;
    const y = (i % 4 - 2) * h * 0.36;
    const tom = i % 3 ? cor : sombra;
    if (animal === 'sapo' || animal === 'tatu') {
      const r = animal === 'tatu' ? raio * 0.48 : raio * 0.18;
      a.volume(tom, x, y, z, r, r * 1.17, r);
    } else {
      const pena = ave && de.startsWith('lowerarm');
      const queda = 0.51 + 0.26 * Math.sin(i * 3.67);
      a.arco(tom, [x * 0.64, y - h * 0.61, z * 0.64], [x * 1.3, y, z * 1.27], [x * 1.27, y + h * (pena ? 2.37 : queda), z * 1.23 - (pena ? 0.24 : 0)], raio * 0.365, raio * 0.197);
    }
  }
  const g = new THREE.Group();
  a.montar(g);
  entreOssos(c, de, ate, g, saida);
}

function extremidade(g: THREE.Group, animal: Animal, mao: boolean) {
  const [cor, sombra] = pelagens[animal];
  const a = new Escultura();
  const sapo = animal === 'sapo', ave = animal === 'falcao' || animal === 'revoada';
  if (!mao && animal === 'cervo') {
    for (const s of [-1, 1]) a.arco(0x271d18, [s * 0.022, 0.06, 0], [s * 0.034, -0.074, 0.025], [s * 0.033, -0.087, 0.123], 0.036, 0.043, 0.25);
  } else {
    const pele = ave ? animal === 'falcao' ? 0x907044 : 0x34303a : cor;
    a.volume(pele, 0, -0.025, 0.049, 0.089, 0.066, 0.123);
    for (let i = -1.5; i < 2; i++) {
      const x = i * (sapo ? 0.071 : ave ? 0.06 : 0.046);
      const z = (ave || sapo ? 0.248 : 0.2) - Math.abs(i) * 0.025;
      a.arco(pele, [x * 0.42, -0.012, 0.057], [x, -0.017, z * 0.76], [x, -0.064, z], 0.026, 0.029, 0.68);
      if (sapo) a.volume(0x969954, x, -0.06, z, 0.024, 0.015, 0.029);
      else a.arco(ave ? 0x292324 : 0xc5b38e, [x, -0.052, z - 0.019], [x, -0.061, z + 0.04], [x * 0.93, -0.096, z + 0.053], 0.013, 0.016);
    }
    if (mao) a.arco(sombra, [-0.04, 0, 0], [-0.13, -0.023, 0.058], [-0.1, -0.033, 0.131], 0.032);
  }
  const malha = a.montar(g);
  if (mao) {
    malha.rotation.x = 1.26;
    malha.scale.setScalar(animal === 'urso' ? 1.04 : 0.83);
  }
}

/** Folhas, pele, tiras de couro e broche sobre a veste equipada. */
export function traje(c: Corpo, saida: Saida, animal?: Animal) {
  const grande = animal === 'urso' || animal === 'lobo';
  noOsso(c, 'spine_03', saida, g => {
    const a = new Escultura();
    const musgo = [0x526037, 0x354024, 0x707547, 0x303b25];
    const largura = grande ? 0.296 : 0.264;
    for (let i = 0; i < 36; i++) {
      const ang = i * 2.4, x = Math.sin(ang), z = Math.cos(ang);
      const queda = i % 2 ? 0.05 : 0.14;
      const cor = animal === 'revoada' ? (i % 2 ? 0x333742 : 0x1b212a) : musgo[i % 4] ?? 0x526037;
      a.arco(cor, [x * 0.085, 0.164, z * 0.094], [x * largura, 0.178, z * 0.19], [x * largura * 1.29, 0.107 - queda + 0.071 * Math.abs(x), z * 0.219], 0.056, 0.017);
    }
    for (const s of [-1, 1]) {
      a.arco(0x68442e, [s * 0.17, 0.116, 0.107], [s * 0.107, -0.021, 0.195], [-s * 0.084, -0.17, 0.147], 0.039, 0.013, 0.73);
      if (grande) {
        const [pelo, sombra] = pelagens[animal];
        a.arco(pelo, [s * 0.026, -0.047, 0.111], [s * 0.149, 0.009, 0.108], [s * 0.244, 0.077, 0.046], 0.077, 0.096, 0.48, 0.76);
        for (let i = 0; i < 9; i++) a.arco(i % 2 ? sombra : pelo, [s * 0.05, 0.14, 0.05], [s * 0.19, 0.195 - i * 0.014, 0.122], [s * (0.3 + 0.03 * Math.sin(i)), 0.148 - i * 0.034, 0.038], 0.049, 0.035);
      }
    }
    a.volume(0x987346, 0, 0.063, 0.198, 0.049, 0.051, 0.025);
    a.volume(0x58793b, 0, 0.066, 0.218, 0.031, 0.034, 0.019);
    a.montar(g);
  });
  noOsso(c, 'pelvis', saida, g => {
    const a = new Escultura();
    for (let i = 0; i < 21; i++) {
      const t = i * Math.PI * 2 / 21, x = Math.sin(t), z = Math.cos(t);
      const tom = i % 3 === 0 ? 0x48512c : i % 2 ? 0x543a29 : 0x35281e;
      a.arco(tom, [x * 0.148, 0.104, z * 0.128], [x * 0.191, -0.092, z * 0.169], [x * 0.25, -0.243 - 0.107 * Math.cos(i * 5), z * 0.2], 0.056, 0.026, 0.14);
    }
    a.montar(g);
  });
}

export function vesteDruida(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const extras: Saida = [];
  traje(c, extras);
  noOsso(c, 'Head', extras, g => {
    const a = new Escultura();
    const cabelo = 0x392a22;
    a.volume(cabelo, 0, 0.172, -0.016, 0.116, 0.073, 0.148);
    a.arco(0xbe875d, [0, 0.113, 0.108], [0, 0.081, 0.143], [0, 0.061, 0.148], 0.017, 0.018, 0.8);
    for (const s of [-1, 1]) {
      a.volume(0x57382c, s * 0.042, 0.094, 0.116, 0.034, 0.017, 0.016);
      a.volume(0xdbcdab, s * 0.04, 0.092, 0.129, 0.021, 0.008, 0.006);
      a.volume(0x283528, s * 0.038, 0.092, 0.134, 0.008, 0.009, 0.005);
      a.arco(0x31211a, [s * 0.012, 0.099, 0.131], [s * 0.056, 0.124, 0.133], [s * 0.084, 0.11, 0.096], 0.014, 0.012);
      a.arco(cabelo, [s * 0.078, 0.174, 0.069], [s * 0.118, 0.099, 0.061], [s * 0.083, 0.022, 0.071], 0.036, 0.026);
      a.arco(cabelo, [s * 0.016, 0.145, 0.117], [s * 0.086, 0.184, 0.158], [s * 0.107, 0.086, 0.065], 0.024, 0.029);
      a.arco(0x694d32, [s * 0.077, 0.186, -0.037], [s * 0.159, 0.223, -0.088], [s * 0.181, 0.317, -0.104], 0.021);
      a.arco(0x947452, [s * 0.126, 0.225, -0.072], [s * 0.19, 0.24, -0.044], [s * 0.219, 0.284, -0.018], 0.012);
      a.arco(cabelo, [0, 0.036, 0.113], [s * 0.043, 0.036, 0.119], [s * 0.067, 0.009, 0.092], 0.019, 0.016);
      for (let i = 0; i < 8; i++) {
        const x = s * (i + 0.45) * 0.011;
        a.arco(i % 3 ? cabelo : 0x67564a, [x, 0.011 + i * 0.005, 0.102 - i * 0.006], [x, -0.012, 0.128 - i * 0.006], [x * 0.64, -0.079 + 0.005 * i, 0.107], 0.02, 0.017);
        a.arco(i % 3 ? cabelo : 0x514339, [x, 0.148, 0.133 - i * 0.005], [x * 1.47, 0.289 - i * 0.009, -0.014], [x * 1.22, 0.036 - i * 0.013, -0.124], 0.036, 0.028);
      }
    }
    a.montar(g);
  });
  return { extras, esconder: 'Hood|Hair' };
}

export function corpoDoAnimal(c: Corpo, animal: Animal, saida: Saida, doador: Animal | null) {
  traje(c, saida, animal);
  for (const lado of lados) {
    const braco = doador === 'urso' && lado === 'r' ? 'urso' : animal;
    const perna = doador === 'sapo' ? 'sapo' : animal;
    const forte = braco === 'urso' ? 1.47 : braco === 'lobo' ? 1.21 : 1;
    membro(c, 'upperarm_' + lado, 'lowerarm_' + lado, braco, 0.091 * forte, saida);
    membro(c, 'lowerarm_' + lado, 'hand_' + lado, braco, 0.081 * forte, saida);
    membro(c, 'thigh_' + lado, 'calf_' + lado, perna, perna === 'sapo' ? 0.147 : 0.109, saida);
    membro(c, 'calf_' + lado, 'foot_' + lado, perna, perna === 'cervo' ? 0.069 : 0.086, saida);
    noOsso(c, 'hand_' + lado, saida, g => { extremidade(g, braco, true); });
    noOsso(c, 'foot_' + lado, saida, g => { extremidade(g, perna, false); });
  }
  if (animal === 'sapo' || doador === 'sapo') noOsso(c, 'neck_01', saida, g => {
    const a = new Escultura();
    a.volume(0xa5a359, 0, -0.041, 0.157, 0.118, 0.121, 0.104);
    a.montar(g);
  });
  if (animal === 'lobo' || doador === 'lobo' || animal === 'tatu') noOsso(c, 'pelvis', saida, g => {
    const a = new Escultura();
    const cor = animal === 'tatu' && doador !== 'lobo' ? 0x70543d : 0x605a52;
    a.arco(cor, [0, 0.019, -0.116], [0.346, -0.272, -0.54], [0.502, -0.617, -0.314], 0.096, 0.103);
    a.montar(g);
  });
}
