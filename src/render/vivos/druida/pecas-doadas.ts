// Marco 61 (12/12/2026, D-223): as peças que o segundo animal doa à quimera do Druida, grandes para ler de longe (nada
// de pintura na pele), e a pegada das garras pelo corpo: o lobo morde as lâminas, o falcão as leva nas esporas, o sapo
// na ponta da língua, o tatu na carapaça, os corvos as carregam e o cervo as amarra na galhada; só o urso as empunha
// (a arma da mão fica). Medidas em metros do rig; a frente é +z.

import { asaDeCorvo } from './silhuetas';
import { Escultura } from './escultura';
import { grupoNaFrente } from './frente';
import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { bola, em, mat } from '../feras-vivas';
import { aoLongo, Corpo, V } from '../sombrio-base';
import { galhadaGrande, lamina } from './cabecas';

type Saida = THREE.Object3D[];
const cone = (r: number, h: number, m: THREE.Material, lados = 8) => new THREE.Mesh(new THREE.ConeGeometry(r, h, lados), m);

/** Um grupo no osso `nome`, no lugar dele (em repouso), preso a ele. */
export function noOsso(c: Corpo, nome: string, saida: Saida, montar: (g: THREE.Group) => void): void {
  const g = grupoNaFrente(c, c.p(nome));
  montar(g);
  c.prender(nome, g, saida);
}

/** Uma peça ao longo do osso `de` até o osso `ate` (o meio do caminho, deitada nele), presa a `de`. */
export function entreOssos(c: Corpo, de: string, ate: string, o: THREE.Object3D, saida: Saida): THREE.Group {
  const g = grupoNaFrente(c, c.p(de));
  // O grupo já gira pela frente: o trecho vai para o referencial dele.
  const d = c.p(ate).sub(c.p(de)).divideScalar(c.u).applyAxisAngle(V(0, 1, 0), -g.rotation.y);
  aoLongo(o, V(), d, 0.5);
  g.add(o);
  c.prender(de, g, saida);
  return g;
}

/** Um corvo pequeno parado (os do manto e os que levam as lâminas). */
function corvinho(m: THREE.Material, comLamina: boolean): THREE.Group {
  const g = new THREE.Group();
  g.add(bola(0.045, m, 1, 0.9, 1.8));
  g.add(em(bola(0.032, m), 0, 0.03, 0.07));
  g.add(em(cone(0.011, 0.05, mat(0x0c0c0e), 5), 0, 0.025, 0.12, Math.PI / 2));
  g.add(em(bola(0.008, mat(0xff5a3a, { emissive: 0xff5a3a, emissiveIntensity: 1 })), 0.018, 0.04, 0.09));
  for (const s of [-1, 1]) {
    const asa = new THREE.Group();
    asaDeCorvo(asa, s);
    g.add(em(asa, s * 0.03, 0.02, 0, 0, 0, s * 0.5));
  }
  if (comLamina) g.add(em(lamina(0.14), 0, -0.04, 0.06, Math.PI / 2 + 0.3));
  return g;
}

// ---------- as peças doadas ----------

/** As asas do falcão: duas asas inteiras nas costas, meio abertas. */
function asas(c: Corpo, saida: Saida): void {
  noOsso(c, 'spine_03', saida, g => {
    const asa = new Escultura();
    for (const s of [-1, 1]) {
      for (let camada = 0; camada < 3; camada++) {
        for (let i = 0; i < 13; i++) {
          const t = i / 12, x = 0.107 + t * 0.486;
          const h = 0.08 + 0.37 * t;
          const l = 1 - camada * 0.27;
          const cor = camada === 1 ? (i % 2 ? 0x907e66 : 0xb8aa92) : (i % 2 ? 0x493a30 : 0x685748);
          const z = -0.18 + 0.027 * camada;
          asa.arco(cor, [s * x, h, z], [s * (x + 0.24 * l), h - 0.09 * l, z - 0.133], [s * (x + l * (0.17 + t * 0.36)), h + l * (0.55 * t - 0.442), z - 0.23], 0.097, 0.024, 0.05, 0.73, true);
        }
      }
    }
    asa.montar(g);
  });
}

/** A crina e a cauda do lobo: a juba eriçada nos ombros e no pescoço e a cauda peluda. */
function crina(c: Corpo, saida: Saida): void {
  noOsso(c, 'spine_03', saida, g => {
    const a = new Escultura();
    for (let i = 0; i < 37; i++) {
      const t = i * 2.4, x = Math.sin(t), z = Math.cos(t);
      const cor = i % 3 === 0 ? 0x443d39 : i % 2 ? 0x928676 : 0x665f58;
      a.arco(cor, [x * 0.11, 0.2, z * 0.09], [x * 0.27, 0.244, z * 0.181], [x * 0.402, 0.037 + Math.sin(i) * 0.068, z * 0.273], 0.055, 0.039);
    }
    a.montar(g);
  });
}

/** Cada faixa segue a curvatura da carapaça e se sobrepõe à próxima. */
function escamas(g: THREE.Group, raio: number, fileiras: number, ombro: boolean) {
  const a = new Escultura();
  for (let i = 0; i < fileiras; i++) {
    const y = (fileiras - 1) * 0.034 - i * 0.068;
    const r = raio * (ombro ? 1 - i * 0.08 : 1);
    a.arco(0x422d23, [0, y - 0.046, 0], [0, y, 0], [0, y + 0.046, 0], r, r, 0.82, 0.83);
    for (let j = 0; j < 10; j++) {
      const t = (j + (i % 2) * 0.5) * Math.PI / 5;
      const x = Math.sin(t) * r, z = Math.cos(t) * r;
      const tom = (i + j) % 3 ? 0x815b3e : 0x694731;
      a.arco(tom, [x * 0.76, y + 0.049, z * 0.76], [x * 1.23, y, z * 1.23],
        [x * 1.02, y - 0.062, z * 1.02], r * 0.35, 0.022, 0.39, 0.83);
    }
  }
  a.montar(g);
}

/** A couraça do tatu: as cintas de placas nas costas, as ombreiras de casco e as placas dos antebraços. */
function couraca(c: Corpo, saida: Saida): void {
  const casco = mat(0x674328, { roughness: 0.45 }), cinta = mat(0x412b1c);
  for (const [i, nome] of (['spine_01', 'spine_02', 'spine_03'] as const).entries()) {
    noOsso(c, nome, saida, (o) => {
      const placa = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI / 2), i % 2 ? casco : cinta);
      placa.scale.set(1.05, 0.55, 1);
      o.add(em(placa, 0, 0.06, -0.02, -Math.PI / 2 + 0.2));
    });
  }
  for (const lado of ['l', 'r'] as const) {
    // As ombreiras de casco em três cintas e as placas do antebraço, à vista de frente.
    noOsso(c, `upperarm_${lado}`, saida, (o) => {
      escamas(o, 0.156, 3, true);
    });
    entreOssos(c, `lowerarm_${lado}`, `hand_${lado}`, (() => {
      const placas = new THREE.Group();
      escamas(placas, 0.097, 3, false);
      return placas;
    })(), saida);
  }
}

/** O manto de corvos: a capa de penas negras até os joelhos e dois corvos pousados nos ombros. */
function mantoDeCorvos(c: Corpo, saida: Saida): void {
  const penas = mat(0x1c1a22, { roughness: 0.5, side: THREE.DoubleSide });
  // Os corvos que se soltam do manto e voam em volta do corpo.
  noOsso(c, 'pelvis', saida, (o) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const k = corvinho(penas, false);
      k.position.set(Math.sin(a) * 0.42, 0.25 + (i % 3) * 0.22, Math.cos(a) * 0.36);
      k.rotation.set(0.2, a + Math.PI / 2, 0.3);
      k.scale.setScalar(1.6);
      o.add(k);
    }
  });
  noOsso(c, 'spine_03', saida, (o) => {
    const manto = new Escultura();
    for (let i = 0; i < 22; i++) {
      const a = (i / 21 - 0.5) * 2.6;
      const s = Math.sin(a), z = -Math.cos(a);
      manto.arco(i % 2 ? 0x292b3a : 0x1a1921,
        [s * 0.19, 0.09, z * 0.17], [s * 0.36, -0.34, z * 0.24 - 0.12],
        [s * 0.44, -0.84 + 0.23 * s * s + 0.08 * Math.cos(i * 12.9), z * 0.33 - 0.17], 0.068, 0.02, 0, 0.78, true);
    }
    manto.montar(o);
  });
  for (const s of [-1, 1]) {
    noOsso(c, s < 0 ? 'clavicle_l' : 'clavicle_r', saida, (o) => {
      const k = corvinho(penas, false);
      k.position.set(s * 0.12, 0.12, 0);
      k.rotation.y = s * 0.4;
      k.scale.setScalar(2);
      o.add(k);
    });
  }
}

/** A galhada do cervo sobre a cabeça que houver. */
function galhada(c: Corpo, saida: Saida): void {
  noOsso(c, 'Head', saida, (g) => { galhadaGrande(g, 1.1); });
}

const PECAS: Readonly<Partial<Record<Animal, (c: Corpo, saida: Saida) => void>>> = {
  falcao: asas, lobo: crina, tatu: couraca, revoada: mantoDeCorvos, cervo: galhada,
};

export function pecaDoada(c: Corpo, a: Animal, saida: Saida): void {
  PECAS[a]?.(c, saida);
}

// ---------- a pegada das garras pelo corpo ----------

const PEGADAS: Readonly<Record<Animal, ((c: Corpo, saida: Saida) => void) | null>> = {
  // O lobo morde as lâminas: uma de cada lado do focinho.
  lobo: (c, saida) => {
    noOsso(c, 'Head', saida, (g) => {
      for (const s of [-1, 1]) g.add(em(lamina(0.2), s * 0.04, 0.02, 0.24, 0, 0, -s * Math.PI / 2));
    });
  },
  // O urso empunha nas mãos (a arma da mão fica).
  urso: null,
  // As esporas do falcão: uma lâmina em cada pé, para a frente.
  falcao: (c, saida) => {
    for (const lado of ['l', 'r'] as const) noOsso(c, `foot_${lado}`, saida, (g) => { g.add(em(lamina(0.16), 0, -0.05, 0.1, Math.PI / 2)); });
  },
  // O sapo deixa a língua para fora com a lâmina na ponta.
  sapo: (c, saida) => {
    noOsso(c, 'Head', saida, (g) => {
      const lingua = new Escultura();
      lingua.arco(0xb5545a, [0, 0.053, 0.201], [0, -0.139, 0.413], [0.11, -0.02, 0.533], 0.033, 0.019, 0.64);
      lingua.montar(g);
      for (const k of [-1, 0, 1]) g.add(em(lamina(0.147), 0.11 + k * 0.023, -0.022, 0.531, Math.PI / 2 - 0.344, k * 0.14));
    });
  },
  // As lâminas em fila no espinhaço da carapaça.
  tatu: (c, saida) => {
    noOsso(c, 'spine_02', saida, (g) => {
      for (let i = 0; i < 4; i++) g.add(em(lamina(0.14), 0, 0.02 + i * 0.09, -0.2, -Math.PI / 2 - 0.5));
    });
  },
  // Dois corvos em volta dos ombros carregam as lâminas.
  revoada: (c, saida) => {
    noOsso(c, 'spine_03', saida, (g) => {
      const penas = mat(0x1c1a22, { roughness: 0.5 });
      for (const s of [-1, 1]) {
        const k = corvinho(penas, true);
        k.position.set(s * 0.32, 0.25, 0.08);
        k.rotation.set(0, s * -0.3, s * 0.2);
        g.add(k);
      }
    });
  },
  // O cervo amarra as lâminas nas pontas da galhada (cabecas.ts, na cabeça do cervo).
  cervo: null,
};

/** A pegada das garras pelo corpo da quimera; devolve se a arma da mão fica (só o urso empunha). */
export function pegadaDasGarras(c: Corpo, corpo: Animal, saida: Saida): boolean {
  const p = PEGADAS[corpo];
  if (p) p(c, saida);
  return corpo === 'urso';
}
