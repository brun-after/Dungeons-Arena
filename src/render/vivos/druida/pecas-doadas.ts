// Marco 61 (12/12/2026, D-222): as peças que o segundo animal doa à quimera do Druida, grandes para ler de longe (nada
// de pintura na pele), e a pegada das garras pelo corpo: o lobo morde as lâminas, o falcão as leva nas esporas, o sapo
// na ponta da língua, o tatu na carapaça, os corvos as carregam e o cervo as amarra na galhada; só o urso as empunha
// (a arma da mão fica). Medidas em metros do rig; a frente é +z.

import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { bola, em, mat } from '../feras-vivas';
import { aoLongo, Corpo, grupoEm, V } from '../sombrio-base';
import { galhadaGrande, lamina } from './cabecas';

type Saida = THREE.Object3D[];
const cone = (r: number, h: number, m: THREE.Material, lados = 8) => new THREE.Mesh(new THREE.ConeGeometry(r, h, lados), m);
const caixa = (x: number, y: number, z: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m);

/** Um grupo no osso `nome`, no lugar dele (em repouso), preso a ele. */
function noOsso(c: Corpo, nome: string, saida: Saida, montar: (g: THREE.Group) => void): void {
  const g = grupoEm(c, c.p(nome));
  montar(g);
  c.prender(nome, g, saida);
}

/** Uma peça ao longo do osso `de` até o osso `ate` (o meio do caminho, deitada nele), presa a `de`. */
function entreOssos(c: Corpo, de: string, ate: string, o: THREE.Object3D, saida: Saida): THREE.Group {
  const g = grupoEm(c, c.p(de));
  aoLongo(o, V(), c.p(ate).sub(c.p(de)).divideScalar(c.u), 0.5);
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
  for (const s of [-1, 1]) g.add(em(caixa(0.12, 0.006, 0.06, m), s * 0.07, 0.02, 0, 0, 0, s * 0.5));
  if (comLamina) g.add(em(lamina(0.14), 0, -0.04, 0.06, Math.PI / 2 + 0.3));
  return g;
}

// ---------- as peças doadas ----------

/** As asas do falcão: duas asas inteiras nas costas, meio abertas. */
function asas(c: Corpo, saida: Saida): void {
  const penas = mat(0x7a4f2a), escuras = mat(0x3f2a18), claras = mat(0xe6dcc4);
  noOsso(c, 'spine_03', saida, (g) => {
    for (const s of [-1, 1]) {
      const ombro = new THREE.Group();
      ombro.position.set(s * 0.1, 0.12, -0.12);
      ombro.rotation.set(0.25, s * 0.35, s * 0.55);
      g.add(ombro);
      ombro.add(em(caixa(0.06, 0.42, 0.05, penas), 0, 0.21, 0));
      for (let i = 0; i < 7; i++) {
        const pena = caixa(0.07, 0.36 - i * 0.025, 0.012, i % 2 ? escuras : penas);
        ombro.add(em(pena, s * 0.03, 0.4 - i * 0.055, -0.03, 0, 0, s * (0.5 + i * 0.12)));
      }
      ombro.add(em(caixa(0.05, 0.2, 0.012, claras), s * 0.02, 0.15, 0.02, 0, 0, s * 0.3));
    }
  });
}

/** A crina e a cauda do lobo: a juba eriçada nos ombros e no pescoço e a cauda peluda. */
function crinaECauda(c: Corpo, saida: Saida): void {
  const pelo = mat(0x5f5b56), dorso = mat(0x2b2724);
  noOsso(c, 'spine_03', saida, (g) => {
    for (let i = 0; i < 18; i++) {
      const a = (i / 17 - 0.5) * 2.6;
      g.add(em(cone(0.045, 0.2, i % 3 ? pelo : dorso, 5), Math.sin(a) * 0.16, 0.2 + Math.cos(a) * 0.05, -0.06 - Math.cos(a) * 0.06, -0.9, 0, -a * 0.55));
    }
  });
  noOsso(c, 'pelvis', saida, (g) => {
    const cauda = new THREE.Group();
    cauda.position.set(0, 0.0, -0.12);
    cauda.rotation.x = -2.3;
    g.add(cauda);
    for (let i = 0; i < 5; i++) cauda.add(em(bola(0.06 + i * 0.006, i === 4 ? dorso : pelo, 1, 1.5, 1), 0, i * 0.09, 0));
  });
}

/** O braço de urso: o direito vira uma pata enorme de pelo e garras (o osso cresce na postura). */
function bracoDeUrso(c: Corpo, saida: Saida): void {
  const pelo = mat(0x5e3c25), escuro = mat(0x3a2416), marfim = mat(0xe8dcc0, { roughness: 0.4 });
  entreOssos(c, 'lowerarm_r', 'hand_r', bola(0.07, pelo, 1, 2.2, 1), saida);
  noOsso(c, 'upperarm_r', saida, (o) => { o.add(em(bola(0.09, pelo, 1.1, 1, 1.1), 0, 0, 0)); });
  noOsso(c, 'hand_r', saida, (o) => {
    o.add(em(bola(0.08, escuro, 1.2, 0.7, 1.3), -0.04, -0.02, 0.02));
    for (const k of [-1.5, -0.5, 0.5, 1.5]) o.add(em(cone(0.014, 0.09, marfim, 5), -0.1, -0.02 + k * 0.025, 0.06, 0, 0, Math.PI / 2 + 0.3));
  });
}

/** As pernas de sapo e o papo: as coxas verdes enormes, os pés de membrana e o papo inflado. */
function pernasDeSapo(c: Corpo, saida: Saida): void {
  const pele = mat(0x5a7a3a, { roughness: 0.55 }), manchas = mat(0x2f4420), barriga = mat(0xd8d39a);
  for (const lado of ['l', 'r'] as const) {
    const coxa = bola(0.11, pele, 1, 2, 1.1);
    const g = entreOssos(c, `thigh_${lado}`, `calf_${lado}`, coxa, saida);
    g.add(em(bola(0.03, manchas, 1, 0.3, 1), coxa.position.x, coxa.position.y + 0.05, coxa.position.z - 0.08));
    noOsso(c, `foot_${lado}`, saida, (o) => {
      const membrana = new THREE.Mesh(new THREE.CircleGeometry(0.1, 7, -0.9, 1.8), mat(0x4a6a30, { side: THREE.DoubleSide }));
      o.add(em(membrana, 0, -0.02, 0.08, -Math.PI / 2));
    });
  }
  noOsso(c, 'neck_01', saida, (o) => { o.add(em(bola(0.085, barriga, 1.2, 0.9, 1), 0, 0.02, 0.1)); });
}

/** A couraça do tatu: as cintas de placas nas costas, as ombreiras de casco e as placas dos antebraços. */
function couraca(c: Corpo, saida: Saida): void {
  const casco = mat(0x9a8566, { roughness: 0.45 }), cinta = mat(0x6d5a42);
  for (const [i, nome] of (['spine_01', 'spine_02', 'spine_03'] as const).entries()) {
    noOsso(c, nome, saida, (o) => {
      const placa = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI / 2), i % 2 ? casco : cinta);
      placa.scale.set(1.05, 0.55, 1);
      o.add(em(placa, 0, 0.06, -0.02, -Math.PI / 2 + 0.2));
    });
  }
  for (const lado of ['l', 'r'] as const) {
    noOsso(c, `upperarm_${lado}`, saida, (o) => { o.add(em(bola(0.085, casco, 1.1, 0.6, 1.1), 0, 0.04, 0)); });
    noOsso(c, `lowerarm_${lado}`, saida, (o) => { o.add(em(bola(0.06, cinta, 1, 0.5, 1), 0, 0.12, 0)); });
  }
}

/** O manto de corvos: a capa de penas negras até os joelhos e dois corvos pousados nos ombros. */
function mantoDeCorvos(c: Corpo, saida: Saida): void {
  const penas = mat(0x1c1a22, { roughness: 0.5, side: THREE.DoubleSide });
  noOsso(c, 'spine_03', saida, (o) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.4;
      const tira = caixa(0.09, 0.85, 0.012, penas);
      o.add(em(tira, Math.sin(a) * 0.17, -0.3, -Math.cos(a) * 0.14, 0.12 * Math.cos(a), a, 0));
      o.add(em(cone(0.05, 0.12, penas, 3), Math.sin(a) * 0.18, -0.76, -Math.cos(a) * 0.16, Math.PI, a, 0));
    }
  });
  for (const s of [-1, 1]) {
    noOsso(c, s < 0 ? 'clavicle_l' : 'clavicle_r', saida, (o) => {
      const k = corvinho(penas, false);
      k.position.set(s * 0.1, 0.08, 0);
      k.rotation.y = s * 0.4;
      o.add(k);
    });
  }
}

/** A galhada do cervo sobre a cabeça que houver. */
function galhada(c: Corpo, saida: Saida): void {
  noOsso(c, 'Head', saida, (g) => { galhadaGrande(g, 1.05); });
}

const PECAS: Readonly<Record<Animal, (c: Corpo, saida: Saida) => void>> = {
  falcao: asas, lobo: crinaECauda, urso: bracoDeUrso, sapo: pernasDeSapo, tatu: couraca, revoada: mantoDeCorvos, cervo: galhada,
};

export function pecaDoada(c: Corpo, a: Animal, saida: Saida): void {
  PECAS[a](c, saida);
}

// ---------- a pegada das garras pelo corpo ----------

const PEGADAS: Readonly<Record<Animal, ((c: Corpo, saida: Saida) => void) | null>> = {
  // O lobo morde as lâminas: uma de cada lado do focinho.
  lobo: (c, saida) => { noOsso(c, 'Head', saida, (g) => {
    for (const s of [-1, 1]) g.add(em(lamina(0.2), s * 0.04, 0.02, 0.24, 0, 0, -s * Math.PI / 2));
  }); },
  // O urso empunha nas mãos (a arma da mão fica).
  urso: null,
  // As esporas do falcão: uma lâmina em cada pé, para a frente.
  falcao: (c, saida) => {
    for (const lado of ['l', 'r'] as const) noOsso(c, `foot_${lado}`, saida, (g) => { g.add(em(lamina(0.16), 0, -0.05, 0.1, Math.PI / 2)); });
  },
  // O sapo deixa a língua para fora com a lâmina na ponta.
  sapo: (c, saida) => { noOsso(c, 'Head', saida, (g) => {
    g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.16, 8), mat(0xc0506a, { roughness: 0.35 })), 0, 0.05, 0.25, Math.PI / 2 + 0.3));
    g.add(em(lamina(0.16), 0, 0.0, 0.33, Math.PI / 2 + 0.3));
  }); },
  // As lâminas em fila no espinhaço da carapaça.
  tatu: (c, saida) => { noOsso(c, 'spine_02', saida, (g) => {
    for (let i = 0; i < 4; i++) g.add(em(lamina(0.14), 0, 0.02 + i * 0.09, -0.2, -Math.PI / 2 - 0.5));
  }); },
  // Dois corvos em volta dos ombros carregam as lâminas.
  revoada: (c, saida) => { noOsso(c, 'spine_03', saida, (g) => {
    const penas = mat(0x1c1a22, { roughness: 0.5 });
    for (const s of [-1, 1]) {
      const k = corvinho(penas, true);
      k.position.set(s * 0.32, 0.25, 0.08);
      k.rotation.set(0, s * -0.3, s * 0.2);
      g.add(k);
    }
  }); },
  // O cervo amarra as lâminas nas pontas da galhada (cabecas.ts, na cabeça do cervo).
  cervo: null,
};

/** A pegada das garras pelo corpo da quimera; devolve se a arma da mão fica (só o urso empunha). */
export function pegadaDasGarras(c: Corpo, corpo: Animal, saida: Saida): boolean {
  const p = PEGADAS[corpo];
  if (p) p(c, saida);
  return corpo === 'urso';
}
