// Marco 61 (12/12/2026, D-222): o corpo da quimera do Druida além da cabeça. O animal que é o corpo cobre o que a
// armadura não cobre e rompe o resto: tufos de pelo (ou penas, ou placas) nos antebraços, nos ombros e nas canelas, as
// mãos viradas em garras, membranas ou cascos, os pés em patas, garras ou cascos, e a cauda. É o que faz a quimera ler
// como fera de longe, e não como gente de máscara. Medidas em metros do rig (+y para cima, +z para a frente).

import * as THREE from 'three';
import type { Animal } from '../../../combat/druida/dados';
import { bola, em, mat } from '../feras-vivas';
import type { Corpo } from '../sombrio-base';
import { entreOssos, noOsso } from './pecas-doadas';

type Saida = THREE.Object3D[];
const LADOS = ['l', 'r'] as const;
const cone = (r: number, h: number, m: THREE.Material, lados = 6) => new THREE.Mesh(new THREE.ConeGeometry(r, h, lados), m);

interface Pelagem {
  /** O pelo principal e o escuro (pontas, listras). */
  pelo: number;
  escuro: number;
  /** Os tufos: o feitio (cone de pelo, pena chata, placa) e o tamanho. */
  tufo: 'pelo' | 'pena' | 'placa' | 'pele';
  tamanho: number;
  /** A mão e o pé. */
  mao: 'garras' | 'membrana' | 'casco' | 'penas';
  pe: 'pata' | 'garras' | 'membrana' | 'casco';
  /** A cauda (null: sem cauda). */
  cauda: 'peluda' | 'leque' | 'curta' | 'placas' | null;
}

const PELAGENS: Readonly<Record<Animal, Pelagem>> = {
  lobo: { pelo: 0x5f5b56, escuro: 0x2b2724, tufo: 'pelo', tamanho: 1, mao: 'garras', pe: 'pata', cauda: 'peluda' },
  urso: { pelo: 0x5e3c25, escuro: 0x3a2416, tufo: 'pelo', tamanho: 1.35, mao: 'garras', pe: 'pata', cauda: null },
  falcao: { pelo: 0x7a4f2a, escuro: 0x3f2a18, tufo: 'pena', tamanho: 1.4, mao: 'penas', pe: 'garras', cauda: 'leque' },
  sapo: { pelo: 0x5a7a3a, escuro: 0x2f4420, tufo: 'pele', tamanho: 1, mao: 'membrana', pe: 'membrana', cauda: null },
  tatu: { pelo: 0x9a8566, escuro: 0x6d5a42, tufo: 'placa', tamanho: 1.1, mao: 'garras', pe: 'garras', cauda: 'placas' },
  revoada: { pelo: 0x1c1a22, escuro: 0x0c0c10, tufo: 'pena', tamanho: 1.3, mao: 'penas', pe: 'garras', cauda: 'leque' },
  cervo: { pelo: 0x8a5a34, escuro: 0x4a3020, tufo: 'pelo', tamanho: 0.8, mao: 'casco', pe: 'casco', cauda: 'curta' },
};

/** Um tufo voltado para fora do membro, na direção `a` em volta dele (no grupo alinhado ao osso, +y ao longo dele). */
function tufo(p: Pelagem, m: THREE.Material, a: number, y: number, raio: number): THREE.Mesh {
  const t = p.tamanho;
  const x = Math.sin(a) * raio, z = Math.cos(a) * raio;
  switch (p.tufo) {
    case 'pelo': return em(cone(0.04 * t, 0.15 * t, m, 5), x, y, z, Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2);
    case 'pena': {
      const pena = new THREE.Mesh(new THREE.BoxGeometry(0.06 * t, 0.2 * t, 0.008), m);
      return em(pena, x * 1.3, y - 0.06 * t, z * 1.3, Math.cos(a) * 0.5, a, 0);
    }
    case 'placa': {
      const placa = bola(0.06 * t, m, 1.2, 0.5, 1);
      return em(placa, x, y, z, 0, a, 0);
    }
    case 'pele': return em(bola(0.035 * t, m, 1, 0.5, 1), x, y, z);
  }
}

/** Os tufos em volta de um trecho do membro (de um osso ao outro). */
function membro(c: Corpo, de: string, ate: string, p: Pelagem, saida: Saida, n = 7, raio = 0.055, so?: 'fora' | 'tras'): void {
  const g = new THREE.Group();
  const claro = mat(p.pelo), escuro = mat(p.escuro);
  // A manga do animal: cobre o membro humano inteiro (o comprimento do trecho), e os tufos saem dela.
  const compr = c.p(ate).distanceTo(c.p(de)) / c.u;
  g.add(bola(raio * 1.05, claro, 1, (compr * 0.55) / (raio * 1.05), 1));
  for (let i = 0; i < n; i++) {
    const a = so === 'tras' ? Math.PI + (i / n - 0.5) * 2 : so === 'fora' ? (i / n) * Math.PI : (i / n) * Math.PI * 2;
    g.add(tufo(p, i % 3 === 0 ? escuro : claro, a, ((i % 3) - 1) * 0.08, raio));
  }
  entreOssos(c, de, ate, g, saida);
}

function mao(c: Corpo, lado: 'l' | 'r', p: Pelagem, saida: Saida): void {
  const unha = mat(0xe8dcc0, { roughness: 0.4 }), escuro = mat(p.escuro), pelo = mat(p.pelo);
  noOsso(c, `hand_${lado}`, saida, (g) => {
    const s = lado === 'l' ? 1 : -1;
    switch (p.mao) {
      case 'garras':
        g.add(em(bola(0.075, pelo, 1.2, 0.85, 1.25), s * 0.07, -0.01, 0));
        for (const k of [-1, 0, 1]) g.add(em(cone(0.016, 0.12, unha, 5), s * 0.15, -0.05, k * 0.03, 0, 0, s * 2.4));
        break;
      case 'membrana':
        g.add(em(new THREE.Mesh(new THREE.CircleGeometry(0.08, 7, -0.8, 1.6), mat(p.pelo, { side: THREE.DoubleSide })), s * 0.1, -0.03, 0, 0, Math.PI / 2, -Math.PI / 2));
        for (const k of [-1, 0, 1]) g.add(em(bola(0.014, mat(0xd8d39a)), s * 0.16, -0.03 + k * 0.04, 0));
        break;
      case 'casco':
        g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.07, 8), escuro), s * 0.08, -0.02, 0, 0, 0, Math.PI / 2));
        break;
      case 'penas':
        for (let i = 0; i < 4; i++) g.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.006), i % 2 ? escuro : pelo), s * 0.08, -0.1, -0.03 + i * 0.02, 0, 0, s * (0.2 + i * 0.12)));
        g.add(em(cone(0.012, 0.07, unha, 5), s * 0.09, -0.04, 0.03, 0, 0, s * 2.6));
        break;
    }
  });
}

function pe(c: Corpo, lado: 'l' | 'r', p: Pelagem, saida: Saida): void {
  const unha = mat(0xe8dcc0, { roughness: 0.4 }), escuro = mat(p.escuro), pelo = mat(p.pelo), amarelo = mat(0xd9a530);
  noOsso(c, `foot_${lado}`, saida, (g) => {
    switch (p.pe) {
      case 'pata':
        g.add(em(bola(0.07, pelo, 1, 0.6, 1.5), 0, -0.02, 0.07));
        for (const k of [-1, 0, 1]) g.add(em(cone(0.012, 0.06, unha, 5), k * 0.03, -0.04, 0.17, Math.PI / 2));
        break;
      case 'garras':
        g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.12, 6), p.tufo === 'placa' ? escuro : amarelo), 0, 0.02, 0.02));
        for (const k of [-1, 0, 1]) g.add(em(cone(0.012, 0.11, unha, 5), k * 0.04, -0.04, 0.1 + (k === 0 ? 0.03 : 0), Math.PI / 2 - 0.3, k * 0.35, 0));
        g.add(em(cone(0.012, 0.08, unha, 5), 0, -0.04, -0.06, -Math.PI / 2 + 0.3));
        break;
      case 'membrana':
        g.add(em(new THREE.Mesh(new THREE.CircleGeometry(0.13, 8, -1, 2), mat(p.pelo, { side: THREE.DoubleSide })), 0, -0.04, 0.06, -Math.PI / 2, 0, Math.PI / 2));
        break;
      case 'casco':
        g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.1, 8), escuro), 0, -0.01, 0.04));
        g.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.1, 0.07), mat(0x111111)), 0, -0.01, 0.08));
        break;
    }
  });
}

function cauda(c: Corpo, p: Pelagem, saida: Saida): void {
  if (!p.cauda) return;
  const pelo = mat(p.pelo), escuro = mat(p.escuro), claro = mat(0xf0ece0);
  noOsso(c, 'pelvis', saida, (g) => {
    const raiz = new THREE.Group();
    raiz.position.set(0, 0.02, -0.12);
    g.add(raiz);
    switch (p.cauda) {
      case 'peluda':
        raiz.rotation.x = -2.2;
        for (let i = 0; i < 6; i++) raiz.add(em(bola(0.055 + i * 0.008, i === 5 ? escuro : pelo, 1, 1.5, 1), 0, i * 0.085, -i * i * 0.004));
        break;
      case 'leque':
        for (let i = 0; i < 7; i++) {
          const a = (i / 6 - 0.5) * 1.1;
          raiz.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.008), i % 2 ? escuro : pelo), Math.sin(a) * 0.14, -0.16, -0.04, 0.5, 0, a));
        }
        break;
      case 'curta':
        raiz.add(em(bola(0.05, claro, 1, 1.4, 0.8), 0, 0.02, -0.02, -0.6));
        break;
      case 'placas':
        raiz.rotation.x = -2.5;
        for (let i = 0; i < 6; i++) raiz.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.05 - i * 0.007, 0.055 - i * 0.007, 0.07, 10), i % 2 ? escuro : pelo), 0, i * 0.07, 0));
        break;
    }
  });
}

/** O corpo do animal sobre o rig: tufos nos braços, ombros e pernas, mãos, pés e cauda. */
export function corpoDoAnimal(c: Corpo, a: Animal, saida: Saida): void {
  const p = PELAGENS[a];
  for (const l of LADOS) {
    membro(c, `lowerarm_${l}`, `hand_${l}`, p, saida, p.tufo === 'pena' ? 6 : 8, 0.05, p.tufo === 'pena' ? 'tras' : undefined);
    membro(c, `upperarm_${l}`, `lowerarm_${l}`, p, saida, 5, 0.06, 'fora');
    membro(c, `calf_${l}`, `foot_${l}`, p, saida, p.pe === 'casco' ? 8 : 6, 0.06);
    membro(c, `thigh_${l}`, `calf_${l}`, p, saida, 6, 0.08);
    mao(c, l, p, saida);
    pe(c, l, p, saida);
  }
  // Os ombros: a juba, o lombo, as penas ou as placas que rompem a armadura.
  noOsso(c, 'spine_03', saida, (g) => {
    const claro = mat(p.pelo), escuro = mat(p.escuro);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 9 - 0.5) * 2.4;
      g.add(tufo(p, i % 2 ? escuro : claro, Math.PI + ang, 0.14 + Math.abs(ang) * -0.03, 0.17));
    }
  });
  cauda(c, p, saida);
}
