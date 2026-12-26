// O cabelo louro da Muse Elf (26/12/2026, D-250: saiu de skin-muse-elf.ts). O retrato dos menus o monta mecha por mecha,
// cada uma um tubo; no jogo ele são poucas folhas contínuas, com os fios pintados e a ponta recortada (cabeleira.ts), nos
// mesmos lugares e com o mesmo vento.

import * as THREE from 'three';
import { caindo, fiosPintados, folhaDeCabelo, onda, type Folha } from './cabeleira';
import { mix, type Eixos } from './skin-ceifador';
import type { Regua } from './skin-muse-elf';
import { CABELO, MARCOS } from './skin-muse-elf-medidas';
import type { MateriaisDaMuseElf as M } from './skin-muse-elf-texturas';
import { flutuante, mecha, ventoso } from './skin-pano';
import { paraOJogo, sorteio, V, type Corpo } from './sombrio-base';

type Obj = THREE.Object3D;
/** O centro e o raio da cabeça. */
export interface Cabeca { centro: THREE.Vector3; raio: number }

/** Um ponto da cabeça: `az` em volta (0 = a frente), `el` a elevação e `d` a distância em raios. */
const naCabeca = (h: Cabeca, az: number, el: number, d = 1) => h.centro.clone().add(V(Math.sin(az) * Math.cos(el) * 0.9, Math.sin(el) * 1.08, Math.cos(az) * Math.cos(el)).multiplyScalar(h.raio * d));
/** A elevação dos olhos. */
const olhosDa = (h: Cabeca, R: Regua) => Math.asin(Math.max(-1, Math.min(1, (R.y(MARCOS.olhos) - h.centro.y) / (h.raio * 1.08))));

function materiaisPintados() {
  const pintado = (semente: number, inteira: number, curto: number) => flutuante(ventoso(new THREE.MeshStandardMaterial({
    ...fiosPintados({ semente, tons: [[0, '#bf8c38'], [0.28, '#e7bf67'], [1, '#f8e2a4']], sombra: '166,122,60', luz: '255,250,224', fios: 34, inteira, curto }),
    alphaTest: 0.5, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide,
  })), 0.035);
  return { fios: pintado(1541, 0.34, 0.6), raizes: pintado(1543, 0.5, 0.66) };
}

/** O cabelo do jogo: as mesmas partes das mechas, cada uma numa folha ou duas. */
function folhas(c: Corpo, e: Eixos, R: Regua, h: Cabeca, extras: Obj[]): void {
  const m = materiaisPintados(), u = c.u, { centro, raio } = h;
  const folha = (f: Folha, material: THREE.Material) => { extras.push(folhaDeCabelo(f, 'Head', material)); };
  // a touca: da risca para os lados e para trás, até a nuca
  folha({ colunas: 24, linhas: 7, voltas: 2.2, ponta: 0.25, ponto: (s, t) => naCabeca(h, mix(0.5, Math.PI * 2 - 0.5, s), mix(1.55, -0.75, t), 1.02 + 0.05 * t + 0.015 * onda(s, 2) * t) }, m.raizes);
  const elOlhos = olhosDa(h, R), yPeito = R.y(MARCOS.peito);
  for (const s of [1, -1]) {
    // a franja repartida: do alto até a têmpora
    folha({
      colunas: 12, linhas: 7, voltas: 0.8, comeco: s * 0.2, ponta: 0.3,
      ponto: (k, t) => naCabeca(h, s * mix(0.05 + 0.12 * k, mix(0.33, 1.3, k), Math.pow(t, 0.75)), mix(1.15 + 0.15 * k, mix(0.3, -0.72, Math.pow(k, 1.3)), Math.pow(t, 1.5)), 1.03 + 0.06 * t + 0.01 * onda(k, 3 + s)),
    }, m.raizes);
    // a da testa, em arco, que acaba acima dos olhos
    folha({
      colunas: 8, linhas: 6, voltas: 0.45, comeco: 0.5 + s * 0.13, ponta: 0.2,
      ponto: (k, t) => naCabeca(h, s * mix(0.03 + 0.08 * k, mix(0.04, 0.78, k), Math.pow(t, 0.9)), mix(1.2, elOlhos + mix(0.26, 0.06, k), Math.pow(t, 0.8)), 1.045 + 0.04 * Math.sin(t * Math.PI)),
    }, m.raizes);
    // a que cai da têmpora pelo ombro até o peito
    folha({
      colunas: 6, linhas: 8, voltas: 0.3, comeco: 0.3 + s * 0.17, ponta: 0.9,
      ponto: (k, t) => caindo(naCabeca(h, s * mix(1.05, 1.6, k), 0.42 - 0.25 * k, 1.02),
        V(s * e.rx(yPeito) * mix(0.5, 0.9, k), yPeito - 0.06 * u, e.zDe(yPeito) + e.rz(yPeito) * (0.78 - 0.22 * k)), t, 0.01 * u, V(0.012 * onda(k, 5) * u, 0, 0.02 * onda(k, 8 + s) * u)),
    }, m.fios);
  }
  // a cascata das costas: uma folha rente e outra mais aberta por cima dela
  const yCostas = R.y(CABELO.costas), yOmbro = R.y(MARCOS.ombro);
  for (const [k, [el, abre, sobe, longe]] of ([[-0.05, 1.25, -0.16, 1.7], [0.45, 1.95, -0.04, 2.05]] as const).entries()) {
    folha({
      colunas: 22, linhas: 9, voltas: 1.1, comeco: k * 0.41, ponta: 0.95,
      ponto: (s, t) => {
        const az = Math.PI + (s - 0.5) * 2.9, ponta = V(Math.sin(az) * raio * (abre + 0.25 * onda(s, k + 2)), mix(yCostas, yOmbro, sobe + 0.08 * onda(s, k * 4 + 1)) - 0.02 * u, centro.z - raio * (longe + 0.2 * onda(s, k + 6)));
        return caindo(naCabeca(h, az, el, 0.99), ponta, t, 0.03 * u, V(0.03 * onda(s, k * 3) * u, 0, 0.025 * onda(s, k * 2 + 5) * u));
      },
    }, m.fios);
  }
  // as que voam para o lado livre (+x), da mais alta à mais baixa
  for (const [k, fundo] of [0.7, 1.25].entries()) {
    folha({
      colunas: 16, linhas: 9, voltas: 0.8, comeco: 0.2 + k * 0.37, ponta: 1,
      ponto: (s, t) => {
        const ponta = V(R.x(mix(CABELO.pontas.x0, CABELO.pontas.x1, 0.15 + 0.35 * onda(s, k * 3 + 1))) * 1.05, R.y(mix(CABELO.pontas.y0 - 10, CABELO.pontas.y1 + 60, s)), centro.z - raio * (fundo + 0.2 * onda(s, k + 3)));
        return caindo(naCabeca(h, Math.PI * mix(0.55, 1.1, k ? 1 - s * 0.6 : s * 0.6), mix(0.6, -0.15, s), 0.99), ponta, t, 0.035 * u, V(0, 0.03 * onda(s, k * 2 + 7) * u, 0.05 * onda(s, k * 5 + 2) * u));
      },
    }, m.fios);
  }
}

/** Um caminho de mecha: da raiz à ponta, ondulando, com a ponta caindo (`queda`). */
function caminho(raiz: THREE.Vector3, ponta: THREE.Vector3, onda: number, fase: number, queda: number): THREE.Vector3[] {
  return Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    return raiz.clone().lerp(ponta, t).add(V(Math.sin(t * Math.PI * 1.4 + fase) * onda * t, -queda * t * t, Math.cos(t * Math.PI * 1.2 + fase) * onda * 0.5 * t));
  });
}

/**
 * O cabelo louro: a franja repartida que emoldura o rosto, as mechas que caem nos ombros pela frente, a cascata das
 * costas até o meio do corpo e as que voam para o lado livre (+x), como na arte.
 */
export function cabelo(c: Corpo, e: Eixos, R: Regua, m: M, h: Cabeca, extras: Obj[]): void {
  if (paraOJogo()) { folhas(c, e, R, h, extras); return; }
  const r = sorteio(1501);
  const { centro, raio } = h;
  const naEsfera = (az: number, el: number, d = 1) => naCabeca(h, az, el, d);
  // a franja: da risca no alto, para os dois lados, cobrindo a testa e descendo pelas têmporas
  for (let i = 0; i < 70; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const az0 = s * (0.05 + r() * 0.12), el0 = 1.0 + r() * 0.2;
    const ate = r();
    const az1 = s * mix(0.35, 1.25, ate), el1 = mix(0.42, -0.35, Math.pow(ate, 1.3)) + (r() - 0.5) * 0.1;
    const pts = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8;
      return naEsfera(mix(az0, az1, Math.pow(t, 0.75)), mix(el0, el1, Math.pow(t, 1.5)), 1.03 + 0.06 * t);
    });
    extras.push(mecha(pts, R.t(22 + r() * 10), R.t(5), 'Head', m.cabelo, 0.3, pts[4]?.clone().sub(centro).normalize() ?? V(0, 1, 0)));
  }
  // a franja da testa: da risca, em arco, até um pouco acima dos olhos, mais curta no meio
  const elOlhos = olhosDa(h, R);
  for (let i = 0; i < 36; i++) {
    const s = i % 2 === 0 ? 1 : -1, t0 = r();
    const az0 = s * (0.04 + r() * 0.08), az1 = s * mix(0.08, 0.75, t0);
    const el1 = elOlhos + mix(0.32, 0.12, t0) + (r() - 0.5) * 0.06;
    const pts = Array.from({ length: 8 }, (_, k) => {
      const t = k / 7;
      return naEsfera(mix(az0, az1, Math.pow(t, 0.9)), mix(1.15, el1, Math.pow(t, 0.8)), 1.04 + 0.04 * Math.sin(t * Math.PI));
    });
    extras.push(mecha(pts, R.t(18 + r() * 8), R.t(4), 'Head', m.cabelo, 0.2, pts[4]?.clone().sub(centro).normalize() ?? V(0, 1, 0)));
  }
  // a capa de mechas sobre o crânio, penteada da risca para trás
  for (let i = 0; i < 120; i++) {
    const az = (r() - 0.5) * Math.PI * 1.7 + Math.PI, el = 0.1 + r() * 1.35;
    const de = naEsfera(az * 0.2 * (r() < 0.5 ? 1 : -1), 1.25, 1.0);
    const para = naEsfera(az, el - 0.5, 1.06);
    const pontos = caminho(de, para, 0.004 * c.u, r() * 6, 0.004 * c.u), n = para.clone().sub(centro).normalize();
    // (as que acabariam na bochecha ficam de fora: o rosto novo é mais estreito, e elas saíam soltas na frente dele)
    if (n.z > 0.2 && n.y < 0.45) continue;
    extras.push(mecha(pontos, R.t(26), R.t(6), 'Head', m.cabelo, 0.25, n));
  }
  // as mechas da frente: das têmporas pelos ombros até o peito
  const yPeito = R.y(MARCOS.peito);
  for (let i = 0; i < 16; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const raiz = naEsfera(s * (1.2 + r() * 0.3), 0.1 + r() * 0.3, 1.02);
    const ponta = V(s * (e.rx(yPeito) * (0.55 + r() * 0.3)), yPeito - r() * 0.06 * c.u, e.zDe(yPeito) + e.rz(yPeito) * 0.7);
    extras.push(mecha(caminho(raiz, ponta, 0.012 * c.u, r() * 6, 0.01 * c.u), R.t(30), R.t(8), 'Head', m.cabelo, 0.9, V(s, 0, 0.6).normalize()));
  }
  // a cascata das costas e as que voam para o lado livre (+x)
  const yCostas = R.y(CABELO.costas);
  for (let i = 0; i < 90; i++) {
    const az = Math.PI + (r() - 0.5) * 2.4, el = -0.2 + r() * 0.9;
    const raiz = naEsfera(az, el, 0.98);
    const livre = r() < 0.4;
    const ponta = livre
      ? V(R.x(mix(CABELO.pontas.x0, CABELO.pontas.x1, r())) * 0.9, R.y(mix(CABELO.pontas.y0, CABELO.pontas.y1, r())), centro.z - raio * (0.6 + r() * 0.8))
      : V(Math.sin(az) * raio * (0.8 + r() * 1.4), mix(yCostas, R.y(MARCOS.ombro), r() * 0.45), centro.z - raio * (1.2 + r() * 0.6));
    const grossa = r() < 0.55;
    extras.push(mecha(caminho(raiz, ponta, (0.015 + r() * 0.025) * c.u, r() * 6, (0.02 + r() * 0.04) * c.u),
      R.t(grossa ? 34 : 20), R.t(grossa ? 9 : 5), 'Head', m.cabelo, 0.8 + r() * 0.4, V(0, 0, -1)));
  }
}
