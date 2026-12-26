// As silhuetas de aura do Orango (26/12/2026, D-248): a pata do urso em volta da mão, a cabeça do lobo que morde, as
// asas do falcão, a galhada do cervo, a língua do sapo, as cintas do tatu. Tudo de luz (aura.ts), no lugar e no tamanho
// do corpo do Orango; quem as mostra é a pose (poses.ts) ou, na quimera, o golpe (aura-no-rig.ts).

import * as THREE from 'three';
import type { Animal } from '../../../../combat/druida/dados';
import { seg } from '../../sombrio-base';
import { Escultura } from '../escultura';
import { cabecaAnimal } from '../silhuetas';
import { aura } from './aura';

const LADOS = [-1, 1] as const;
type Ponto = readonly [number, number, number];
/** A almofada da pata fica na cor da aura, quase transparente; as unhas, mais claras, acendem (o traço de aura.ts). */
const ALMOFADA = 0x808080, UNHA = 0xc4c4c4;

/** Troca a pele de tudo o que há no grupo pela aura do animal, com o molde que deixa ver só a camada da frente. */
function deLuz(g: THREE.Object3D, animal: Animal): void {
  const malhas: THREE.Mesh[] = [];
  g.traverse((o) => { if (o instanceof THREE.Mesh) malhas.push(o as THREE.Mesh); });
  for (const m of malhas) {
    m.material = aura(animal, 'cabeca');
    m.renderOrder = 3;
    const molde = new THREE.Mesh(m.geometry, aura(animal, 'molde'));
    molde.renderOrder = 2;
    m.add(molde);
  }
}

/**
 * A pata em volta da mão (os dedos em -y, a palma em -z): a almofada larga e as garras compridas que passam dos dedos.
 * O urso tem cinco garras grossas; o lobo, quatro finas; o tatu, três de cavar.
 */
export function pataDeAura(g: THREE.Object3D, animal: Animal, tamanho = 1): void {
  const a = new Escultura(), n = animal === 'urso' ? 5 : animal === 'tatu' ? 3 : 4;
  const largo = animal === 'urso' ? 0.115 : 0.09, garra = animal === 'lobo' ? 0.2 : 0.25;
  a.volume(ALMOFADA, 0, -0.07, 0, largo, 0.115, 0.075);
  a.arco(ALMOFADA, [0, 0.11, 0], [0, 0.03, 0], [0, -0.06, 0], largo * 0.82, 0.07, 0.95, 0.5);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) / ((n - 1) / 2) * largo * 0.88, l = 0.15 - Math.abs(x) * 0.35;
    a.volume(ALMOFADA, x, -l, 0.012, 0.036, 0.05, 0.042);
    a.arco(UNHA, [x, -l - 0.02, 0.03], [x * 1.25, -l - garra * 0.72, 0.075], [x * 1.4, -l - garra, -0.055], 0.028, 0.026, 0, 1);
  }
  const pata = a.montar(g, aura(animal));
  pata.scale.setScalar(tamanho);
  deLuz(pata, animal);
}

/** A cabeça do animal, de luz, em volta da do Orango. Com `queixo`, a boca abre e fecha. */
export function cabecaDeAura(g: THREE.Group, animal: Animal, escala: number, queixo?: THREE.Group): void {
  cabecaAnimal(g, animal, escala, queixo);
  deLuz(g, animal);
}

/** Uma asa do falcão: o braço da asa em `ombro` e as rêmiges compridas da ponta em `ponta` (o pivô do pulso). */
export function asaDeAura(ombro: THREE.Object3D, ponta: THREE.Object3D, lado: number, escala = 1, animal: Animal = 'falcao'): void {
  const raiz = new Escultura(), fim = new Escultura();
  const p = (x: number, y: number, z: number): Ponto => [lado * x * escala, y * escala, z * escala];
  raiz.arco(0xffffff, p(0, 0, 0), p(0.2, 0.16, -0.06), p(0.42, 0.14, -0.1), 0.034 * escala, 0.026 * escala, 0.8, 0.8);
  for (let camada = 0; camada < 2; camada++) for (let i = 0; i < 8; i++) {
    const t = i / 7, x = 0.05 + t * 0.36, l = (0.3 + 0.2 * t) * (1 - camada * 0.42), y = 0.05 + Math.sin(t * 2.6) * 0.1;
    raiz.arco(0xffffff, p(x, y, -0.04 - camada * 0.012), p(x + 0.05, y - l * 0.5, -0.12), p(x + 0.09 + t * 0.05, y - l, -0.13 - t * 0.04), 0.046 * escala, 0.01 * escala, 0.1, 0.55, true);
  }
  for (let camada = 0; camada < 2; camada++) for (let i = 0; i < 9; i++) {
    const t = i / 8, ang = -1.45 + t * 1.75, l = (0.5 + 0.24 * Math.sin(t * 2.6)) * (1 - camada * 0.45);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    fim.arco(0xffffff, p(0, 0, -camada * 0.012), p(dx * l * 0.55, dy * l * 0.55 + 0.05, -0.05), p(dx * l, dy * l, -0.13), 0.05 * escala, 0.01 * escala, 0.04, 0.45, true);
  }
  raiz.montar(ombro, aura(animal));
  fim.montar(ponta, aura(animal));
}

/** As garras do falcão em volta dos pés: três para a frente e o esporão. */
export function garrasDoPe(g: THREE.Object3D): void {
  const a = new Escultura();
  a.volume(ALMOFADA, 0, -0.02, 0.05, 0.075, 0.06, 0.1);
  for (const i of [-1, 0, 1]) a.arco(UNHA, [i * 0.045, -0.01, 0.12], [i * 0.085, 0.02, 0.27], [i * 0.1, -0.14, 0.31], 0.028, 0.026, 0, 1);
  a.arco(UNHA, [0, -0.01, -0.03], [0, 0.0, -0.13], [0, -0.11, -0.14], 0.026, 0.024, 0, 1);
  deLuz(a.montar(g, aura('falcao')), 'falcao');
}

/** A galhada do cervo: dois ramos largos com as pontas para o alto. */
export function galhadaDeAura(g: THREE.Object3D, escala = 1): void {
  const a = new Escultura();
  for (const s of LADOS) {
    a.arco(0xffffff, [s * 0.06, 0.25, 0.01], [s * 0.2, 0.36, -0.08], [s * 0.4, 0.46, -0.07], 0.034, 0.032, 0.5, 1);
    a.arco(0xffffff, [s * 0.36, 0.44, -0.08], [s * 0.54, 0.53, -0.08], [s * 0.5, 0.82, -0.02], 0.024, 0.023, 0, 1);
    for (let i = 0; i < 4; i++) {
      const x = 0.13 + i * 0.09, y = 0.31 + i * 0.045;
      a.arco(0xffffff, [s * x, y, -0.05], [s * (x - 0.035), y + 0.13, 0.03], [s * (x + 0.03), y + 0.26 + 0.03 * i, 0.05], 0.021, 0.02, 0, 1);
    }
    a.arco(0xffffff, [s * 0.08, 0.27, 0.02], [s * 0.1, 0.32, 0.14], [s * 0.15, 0.42, 0.2], 0.02, 0.019, 0, 1);
  }
  a.montar(g, aura('cervo')).scale.setScalar(escala);
}

/** O casco do cervo em volta do punho que desce (os dedos em -y). */
export function cascoDeAura(g: THREE.Object3D): void {
  const a = new Escultura();
  for (const s of LADOS) a.arco(0xffffff, [s * 0.022, 0.05, 0], [s * 0.05, -0.1, 0.02], [s * 0.052, -0.23, 0.05], 0.07, 0.085, 0.72, 0.45);
  a.montar(g, aura('cervo'));
}

/** As orelhas e a juba do lobo, que ficam com ele o tempo todo. */
export function orelhasDeAura(g: THREE.Object3D): void {
  const a = new Escultura();
  for (const s of LADOS) a.arco(0xffffff, [s * 0.09, 0.23, -0.01], [s * 0.125, 0.35, -0.02], [s * 0.15, 0.46, -0.06], 0.056, 0.03, 0, 1);
  a.montar(g, aura('lobo'));
}

/** Uma cauda de aura que nasce na bacia: a do lobo, cheia; a do tatu, em anéis. */
export function caudaDeAura(g: THREE.Object3D, animal: 'lobo' | 'tatu'): void {
  const a = new Escultura();
  if (animal === 'lobo') {
    a.arco(0xffffff, [0, 0, 0], [0, 0.12, -0.24], [0, 0.02, -0.52], 0.085, 0.085, 0, 0.45);
    for (const s of LADOS) a.arco(0xffffff, [0, 0.02, -0.1], [s * 0.09, 0.11, -0.28], [s * 0.06, 0.04, -0.46], 0.05, 0.035);
  } else for (let i = 0; i < 6; i++) a.volume(0xffffff, 0, -0.02 - 0.012 * i * i, -0.05 - i * 0.075, 0.075 - i * 0.01, 0.07 - i * 0.01, 0.05);
  a.montar(g, aura(animal));
}

/** As cintas da carapaça do tatu por cima das costas (a origem no ombro, o corpo para baixo). */
export function cintasDeAura(g: THREE.Object3D): void {
  const a = new Escultura(), N = 6;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = 0.52 - t * 0.66, r = 0.3 + 0.07 * Math.sin(t * Math.PI);
    for (const s of LADOS) a.arco(0xffffff, [0, y, -r * 0.98], [s * r * 1.02, y - 0.015, -r * 0.92], [s * r * 1.12, y - 0.05, 0.03], 0.072, 0.03, 0.55, 1);
  }
  a.montar(g, aura('tatu'));
}

/** A língua do sapo, ao longo de +z com um metro: o pivô a encolhe e a estica. */
export function linguaDeAura(g: THREE.Object3D): void {
  const a = new Escultura();
  a.arco(0xffffff, [0, 0, 0], [0, 0.035, 0.5], [0, 0, 0.93], 0.042, 0.03, 0.9, 0.9);
  a.volume(0xffffff, 0, 0, 0.94, 0.085, 0.07, 0.08);
  a.montar(g, aura('sapo'));
}

/** Os olhos saltados e o papo do sapo, de luz. */
export function olhosDeSapo(g: THREE.Object3D): void {
  const a = new Escultura();
  for (const s of LADOS) a.volume(0xffffff, s * 0.12, 0.31, 0.035, 0.068, 0.062, 0.068);
  a.montar(g, aura('sapo'));
}
export function papoDeAura(g: THREE.Object3D): void {
  const a = new Escultura();
  a.volume(0xffffff, 0, 0, 0, 0.125, 0.085, 0.095);
  a.montar(g, aura('sapo'));
}

/** O halo de uma parte do corpo: a casca maior que ela, só na beira da silhueta. */
export function haloDe(g: THREE.Object3D, animal: Animal, y: number, rx: number, ry: number, rz: number, z = 0): void {
  // Uma esfera de verdade: a escultura afina nas pontas, e as línguas da aura viravam um espinho no alto.
  const casca = new THREE.Mesh(new THREE.SphereGeometry(1, seg(30, 10), seg(22, 8)), aura(animal, 'halo'));
  casca.position.set(0, y, z);
  casca.scale.set(rx, ry, rz);
  g.add(casca);
}
