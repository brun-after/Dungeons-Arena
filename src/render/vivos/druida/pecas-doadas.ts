// Marco 61 (12/12/2026, D-222): as peças que o segundo animal doa à quimera do Druida, grandes para ler de longe (nada
// de pintura na pele), e a pegada das garras pelo corpo: o lobo morde as lâminas, o falcão as leva nas esporas, o sapo
// na ponta da língua, o tatu na carapaça, os corvos as carregam e o cervo as amarra na galhada; só o urso as empunha
// (a arma da mão fica). Medidas em metros do rig; a frente é +z.

import { grupoNaFrente } from './frente';
import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { bola, em, mat } from '../feras-vivas';
import { aoLongo, Corpo, V } from '../sombrio-base';
import { galhadaGrande, lamina } from './cabecas';

type Saida = THREE.Object3D[];
const cone = (r: number, h: number, m: THREE.Material, lados = 8) => new THREE.Mesh(new THREE.ConeGeometry(r, h, lados), m);
const caixa = (x: number, y: number, z: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m);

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
      // O osso da asa sobe das costas e abre para fora (+x é o lado esquerdo do corpo); as rémiges caem em leque.
      const ombro = new THREE.Group();
      ombro.position.set(s * 0.08, 0.1, -0.14);
      ombro.rotation.set(0.3, -s * 0.25, -s * 1.05);
      g.add(ombro);
      ombro.add(em(caixa(0.07, 0.7, 0.05, penas), 0, 0.35, 0));
      // As rémiges largas e sobrepostas (a asa lê como uma superfície, não como ripas), as coberteiras claras por cima.
      for (let i = 0; i < 11; i++) {
        const pena = caixa(0.13, 0.6 - i * 0.025, 0.01, i % 3 === 2 ? escuras : penas);
        ombro.add(em(pena, -s * 0.05, 0.68 - i * 0.058, -0.02 - i * 0.003, 0, 0, s * (1.45 + i * 0.075)));
      }
      for (let i = 0; i < 5; i++) ombro.add(em(caixa(0.1, 0.22, 0.012, claras), -s * 0.04, 0.6 - i * 0.1, 0.012, 0, 0, s * (1.2 + i * 0.08)));
    }
  });
}

/** A crina e a cauda do lobo: a juba eriçada nos ombros e no pescoço e a cauda peluda. */
function crinaECauda(c: Corpo, saida: Saida): void {
  const pelo = mat(0x5f5b56), dorso = mat(0x2b2724);
  noOsso(c, 'spine_03', saida, (g) => {
    // A juba em volta do pescoço inteiro, eriçada para fora e para cima, mais cheia nas costas.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const costas = Math.max(0, -Math.cos(a));
      const compr = 0.22 + 0.12 * costas;
      g.add(em(cone(0.06, compr, i % 3 ? pelo : dorso, 5), Math.sin(a) * 0.2, 0.22 + costas * 0.05, Math.cos(a) * 0.15 - 0.04, Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1));
    }
  });
  noOsso(c, 'pelvis', saida, (g) => {
    const cauda = new THREE.Group();
    cauda.position.set(0, 0.0, -0.12);
    cauda.rotation.x = -2.3;
    g.add(cauda);
    for (let i = 0; i < 6; i++) cauda.add(em(bola(0.075 + i * 0.008, i === 5 ? dorso : pelo, 1, 1.5, 1), 0, i * 0.1, -i * i * 0.005));
  });
}

/** O braço de urso: o direito vira uma pata enorme de pelo e garras (o osso cresce na postura). */
function bracoDeUrso(c: Corpo, saida: Saida): void {
  const pelo = mat(0x5e3c25), escuro = mat(0x3a2416), marfim = mat(0xe8dcc0, { roughness: 0.4 });
  // O braço inteiro maior que o tronco: o antebraço e o braço de pelo, o ombro corcunda, a pata e as garras de marfim.
  const antebraco = entreOssos(c, 'lowerarm_r', 'hand_r', bola(0.17, pelo, 1, 1.4, 1), saida);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    antebraco.add(em(cone(0.05, 0.16, escuro, 5), Math.sin(a) * 0.13, (i % 2) * 0.06, Math.cos(a) * 0.13, Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3));
  }
  entreOssos(c, 'upperarm_r', 'lowerarm_r', bola(0.15, escuro, 1, 1.4, 1), saida);
  noOsso(c, 'upperarm_r', saida, (o) => { o.add(em(bola(0.2, pelo, 1.1, 0.9, 1.1), -0.04, 0.05, -0.03)); });
  noOsso(c, 'hand_r', saida, (o) => {
    o.add(em(bola(0.16, escuro, 1.2, 0.8, 1.3), -0.06, -0.06, 0.02));
    for (const k of [-1.5, -0.5, 0.5, 1.5]) o.add(em(cone(0.03, 0.24, marfim, 5), -0.06 + k * 0.05, -0.2, 0.1, 0.45, 0, 0));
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
    // As ombreiras de casco em três cintas e as placas do antebraço, à vista de frente.
    noOsso(c, `upperarm_${lado}`, saida, (o) => {
      for (let i = 0; i < 3; i++) o.add(em(bola(0.15 - i * 0.02, i % 2 ? cinta : casco, 1.15, 0.45, 1.15), 0, 0.1 - i * 0.07, 0));
    });
    entreOssos(c, `lowerarm_${lado}`, `hand_${lado}`, (() => {
      const placas = new THREE.Group();
      for (let i = 0; i < 4; i++) placas.add(em(bola(0.085, i % 2 ? cinta : casco, 1.1, 0.35, 1.1), 0, -0.09 + i * 0.06, 0));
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
      k.position.set(s * 0.12, 0.12, 0);
      k.rotation.y = s * 0.4;
      k.scale.setScalar(2);
      o.add(k);
    });
  }
}

/** A galhada do cervo sobre a cabeça que houver. */
function galhada(c: Corpo, saida: Saida): void {
  noOsso(c, 'Head', saida, (g) => { galhadaGrande(g, 1.45); });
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
