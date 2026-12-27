// 27/12/2026 (D-256): os cinco dragões de Filo. Cada um tem as medidas, a pele, uma cor forte só dele e o que lhe cresce no
// corpo, tirados do Monstruário:
// - o da Fornalha (Ignárea), de escória negra e brasa, com lascas de vidro no dorso e a fornalha atrás das costelas;
// - o do Silêncio (Hiemália), esguio e facetado, de gelo azul, com a galhada de cristal e a boca selada;
// - o Engrenado (Fulgúria), de chapas azul-tempestade e cobre, com engrenagens no pescoço e bobinas nos ombros;
// - o Fermentado (Toxívia), inchado, verde vivo, com os sacos de esporo na garganta e os cogumelos roxos no lombo;
// - o das Ruínas (Lítia), de pedra violeta e geodo, com a muralha nas costas e colunas no lugar dos chifres.

import * as THREE from 'three';
import { aceso, anel, esfera, metal, sorteio, V } from '../../sombrio-base';
import { SOTAQUE } from '../kit';
import { espora, type CorpoMontado, type Tecidos } from './corpo';
import { couro, membrana } from './couro';
import { CAUDA, LADOS, type Medidas } from './esqueleto';
import type { P3, Pesos } from './malha';
import { ameia, bobina, chapeu, coluna, engrenagem, escalado, lamina, lasca, por, tufo } from './pecas';

export type NomeDeDragao = 'fornalha' | 'silencio' | 'engrenado' | 'fermentado' | 'ruinas';
export interface VesteDeDragao { medidas: Medidas; tecidos: Tecidos; vestir: (c: CorpoMontado) => void }

const CABECA: Pesos = { cabeca: 1 }, QUEIXO: Pesos = { mandibula: 1 };
const { PI } = Math;
/** Um chifre da cabeça por três pontos (nas medidas do crânio), nos dois lados. */
const chifres = (c: CorpoMontado, a: P3, b: P3, d: P3, r: number, m: THREE.Material, achata = 1, pesos = CABECA): void => {
  for (const l of LADOS) c.pele.peca(espora(c.naCabeca(l * a[0], a[1], a[2]), c.naCabeca(l * b[0], b[1], b[2]), c.naCabeca(l * d[0], d[1], d[2]), r * c.medidas.cabeca, m, 10, achata, 10), pesos);
};
/** Percorre o dorso da nuca à cauda: `n` lugares, com a fração (0 na nuca, 1 na ponta) e a altura que a peça pede ali. */
function dorso(c: CorpoMontado, n: number, de: number, ate: number, f: (t: number, k: number, i: number, alto: number) => void): void {
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), t = de + (ate - de) * k, ombros = Math.exp(-(((t - c.t.ombros) / 0.16) ** 2));
    f(t, k, i, 0.34 + 0.66 * ombros);
  }
}
/** Um vidro ou gelo sem transparência: liso, com a luz por dentro. */
const pedraAcesa = (cor: number, luz: number, forca: number, aspereza = 0.12): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza, metalness: 0.15, emissive: luz, emissiveIntensity: forca, flatShading: true });

function fornalha(): VesteDeDragao {
  const vidro = pedraAcesa(0x120a10, 0xff3a08, 0.035, 0.1), brasa = aceso(0xff6a1a, 1.7), ferro = metal('#241a1e', 961, 0.7, 0.42), chifre = metal('#2b171a', 962, 0.35, 0.34);
  return {
    medidas: { peito: 1.36, ventre: 1.14, pescoco: 0.84, grossura: 1.34, pernas: 1.38, cabeca: 1.4, asa: 1.08, cauda: 1.22 },
    tecidos: {
      couro: couro({ tintas: { dorso: '#110c0e', flanco: '#36100f', ventre: '#a8300a', fundo: '#060304', beira: '#b8481c' }, luz: 0xff4a0c, forca: 2.6, brilho: 'lava', corte: 'escama', semente: 1101, aspereza: 0.42, metal: 0.2 }),
      membrana: membrana({ osso: '#200a0a', meio: '#7d180a', beira: '#2a0c0a', luz: 0xff4a10, forca: 0.75, rasgos: 5, semente: 1102 }),
      chifre, garra: metal('#1a1216', 963, 0.4, 0.28), dente: metal('#e8dcc4', 964, 0.02, 0.45), olho: SOTAQUE.ignarea,
    },
    vestir(c) {
      const r = sorteio(1103), { pele, espinha, t } = c;
      // as lascas de vidro: a fila grande do meio e as miúdas dos lados
      dorso(c, 25, t.pescoco(5) + 0.01, 0.03, (x, _k, i, alto) => {
        const h = (0.62 * alto + 0.05) * (i % 2 ? 0.78 : 1);
        pele.cravar(lasca(h, h * 0.36, vidro, r, { achata: 0.34, deita: 0.55, lados: 6 }), espinha.lugar(x), { afunda: 0.03 });
        if (x > t.quadril - 0.08 && x < t.pescoco(3)) for (const l of LADOS) pele.cravar(lasca(h * 0.55, h * 0.22, vidro, r, { achata: 0.4, deita: 0.5 }), espinha.lugar(x - 0.008, l * (0.42 + r() * 0.12)), { afunda: 0.03, tomba: -l * 0.25 });
      });
      // a coroa: dois pares de chifres varridos para trás e as pontas da nuca
      chifres(c, [0.12, 0.17, -0.02], [0.3, 0.42, -0.26], [0.27, 0.62, -0.78], 0.066, chifre);
      chifres(c, [0.17, 0.09, -0.08], [0.42, 0.16, -0.26], [0.5, 0.34, -0.62], 0.05, chifre);
      chifres(c, [0.17, -0.03, -0.06], [0.34, -0.1, -0.2], [0.4, -0.04, -0.44], 0.036, chifre);
      // a fornalha: a brasa no peito e as costelas de ferro que a seguram
      const peito = espinha.lugar(t.ombros + 0.004, PI);
      pele.cravar(escalado(new THREE.Mesh(esfera(0.24, 18, 12), brasa), 0.8, 0.3, 1.15), peito, { afunda: 0.035 });
      for (let i = 0; i < 6; i++) {
        const x = espinha.lugar(t.peito + 0.012 + i * 0.0155, PI);
        for (const l of LADOS) pele.cravar(espora(V(0, 0.035, 0), V(l * 0.2, 0.09, 0), V(l * 0.36, -0.12, -0.03), 0.026, ferro, 7), x);
      }
      for (const [i, a] of [[0, 0.9], [1, 1.15], [2, 1.0]] as const) for (const l of LADOS) pele.cravar(lasca(0.2, 0.06, vidro, r, { deita: 0.7, achata: 0.5 }), espinha.lugar(t.ombros - 0.02 + i * 0.022, l * a), { afunda: 0.02 });
      const ponta = espinha.lugar(0.012);
      for (const s of [-1, 0, 1]) pele.cravar(lasca(s ? 0.26 : 0.42, 0.08, vidro, r, { achata: 0.45, lados: 6 }), ponta, { deita: 1.35, tomba: s * 0.55, afunda: 0.05 });
    },
  };
}

function silencio(): VesteDeDragao {
  const gelo = pedraAcesa(0x8fd6ff, 0x3aa4f2, 0.42, 0.06), fundo = pedraAcesa(0x3f8fe0, 0x1f62d8, 0.5, 0.08);
  return {
    medidas: { peito: 1.12, ventre: 0.92, pescoco: 0.98, grossura: 1.08, pernas: 1.14, cabeca: 1.26, asa: 1.16, cauda: 1.0 },
    tecidos: {
      couro: couro({ tintas: { dorso: '#0f4a9e', flanco: '#3f8fd2', ventre: '#c2e6fa', fundo: '#071f4c', beira: '#dff5ff' }, luz: 0x59c8ff, forca: 0.9, brilho: 'geada', corte: 'faceta', colunas: 17, semente: 1111, aspereza: 0.2, metal: 0.18, relevo: 4 }),
      membrana: membrana({ osso: '#174a9c', meio: '#3f98dc', beira: '#e2f7ff', luz: 0x3fb0ff, forca: 0.55, rasgos: 3, semente: 1112, aspereza: 0.16 }),
      chifre: gelo, garra: fundo, dente: metal('#eef8ff', 971, 0.02, 0.3), olho: 0xbff0ff,
    },
    vestir(c) {
      const r = sorteio(1113), { pele, espinha, t } = c;
      // a crista: tufos altos na nuca e nos ombros, afinando pela cauda
      dorso(c, 21, t.pescoco(5) + 0.012, 0.05, (x, k, i, alto) => {
        const h = Math.max(0.66 * alto, 0.55 * (1 - k * 3)) * (i % 3 === 1 ? 1 : 0.72);
        pele.cravar(tufo(i % 3 === 1 ? 4 : 2, h, h * 0.15, i % 2 ? gelo : fundo, 1120 + i, 0.6), espinha.lugar(x), { deita: 0.62, afunda: 0.03 });
      });
      // a galhada de cristal: o tronco e os galhos
      const galho = (a: P3, b: P3, d: P3, q: number) => { chifres(c, a, b, d, q, gelo); };
      galho([0.11, 0.17, -0.02], [0.34, 0.5, -0.12], [0.36, 0.96, -0.5], 0.05);
      galho([0.26, 0.44, -0.12], [0.44, 0.58, 0.02], [0.56, 0.84, -0.02], 0.032);
      galho([0.33, 0.66, -0.25], [0.5, 0.78, -0.3], [0.62, 1.0, -0.42], 0.026);
      galho([0.16, 0.12, -0.08], [0.4, 0.2, -0.3], [0.5, 0.42, -0.66], 0.042);
      galho([0.17, -0.02, -0.06], [0.36, 0.0, -0.22], [0.46, 0.08, -0.5], 0.032);
      // o selo do silêncio: as tiras de gelo que prendiam a boca, partidas, e os pingentes no queixo
      for (const l of LADOS) for (let i = 0; i < 4; i++) {
        const z = 0.24 + i * 0.1, x = 0.15 - i * 0.016;
        pele.peca(espora(c.naCabeca(l * x, 0.0, z), c.naCabeca(l * (x + 0.035), -0.09, z + 0.01), c.naCabeca(l * (x - 0.01), -0.2 - 0.03 * (i % 2), z), 0.018, gelo, 6), CABECA);
        pele.peca(espora(c.naCabeca(l * (0.1 - i * 0.012), -0.16, 0.12 + i * 0.12), c.naCabeca(l * (0.1 - i * 0.012), -0.26, 0.11 + i * 0.12), c.naCabeca(l * (0.09 - i * 0.012), -0.36 + 0.04 * (i % 2) - (i === 3 ? 0.1 : 0), 0.08 + i * 0.12), 0.026, gelo, 6), QUEIXO);
      }
      // os ombros e as ancas nascem em cristal, e a cauda termina num deles
      for (const l of LADOS) for (const [x, a, h] of [[t.ombros - 0.005, 0.95, 0.3], [t.quadril + 0.012, 0.95, 0.24], [t.peito, 0.8, 0.2]] as const) pele.cravar(tufo(3, h, h * 0.17, gelo, 1140 + Math.round(h * 100) + l, 0.7), espinha.lugar(x, l * a), { deita: 0.55, afunda: 0.04 });
      pele.cravar(tufo(6, 0.62, 0.085, gelo, 1150, 0.62), espinha.lugar(0.02), { deita: 1.45, afunda: 0.06 });
      for (let i = 1; i < 6; i++) for (const l of LADOS) pele.cravar(lasca(0.13 + 0.03 * r(), 0.03, gelo, r, { deita: 0.4 }), espinha.lugar(t.cauda(i), l * 1.1), { deita: 0.7 });
    },
  };
}

function engrenado(): VesteDeDragao {
  const cobre = metal('#c4701f', 981, 0.88, 0.32), ferro = metal('#1c2140', 982, 0.85, 0.42), ouro = metal('#e0a02a', 983, 0.92, 0.3), raio = aceso(0xffe34d, 1.8);
  return {
    medidas: { peito: 1.4, ventre: 1.06, pescoco: 0.82, grossura: 1.28, pernas: 1.4, cabeca: 1.38, asa: 1.06, cauda: 1.12 },
    tecidos: {
      couro: couro({ tintas: { dorso: '#111a63', flanco: '#1e31a0', ventre: '#b5631a', fundo: '#04061a', beira: '#e39a45' }, luz: 0xffdf3f, forca: 1.7, brilho: 'faisca', corte: 'chapa', colunas: 16, semente: 1161, aspereza: 0.34, metal: 0.66 }),
      membrana: membrana({ osso: '#10163f', meio: '#2a3ba6', beira: '#c4701f', luz: 0xffd93a, forca: 0.35, rasgos: 0, semente: 1162, aspereza: 0.4, metal: 0.5, chapas: true }),
      chifre: cobre, garra: ouro, dente: metal('#d9dbe6', 984, 0.85, 0.25), olho: SOTAQUE.fulguria,
    },
    vestir(c) {
      const { pele, espinha, t } = c;
      dorso(c, 19, t.pescoco(5), 0.06, (x, _k, i, alto) => {
        const h = 0.44 * alto + 0.06;
        pele.cravar(lamina(h, h * 0.62, i % 2 ? cobre : ferro, 0.16, 0.7), espinha.lugar(x), { afunda: 0.02 });
      });
      // as chapas de cobre que abraçam o pescoço e o tronco, como as de um elmo articulado
      for (let i = 0; i < 5; i++) for (const l of LADOS) {
        const x = t.pescoco(i) + 0.022, q = 1 - i * 0.1;
        pele.cravar(por(engrenagem(0.21 * q, i % 2 ? cobre : ouro, ferro, 9), 0, 0.03, 0), espinha.lugar(x, l * 1.35), { gira: i * 0.3 });
      }
      // as rodas grandes do ombro e da anca, uma mordendo a outra
      for (const l of LADOS) {
        pele.cravar(por(engrenagem(0.38, cobre, ouro, 14), 0, 0.05, 0), espinha.lugar(t.ombros - 0.012, l * 1.12));
        pele.cravar(por(engrenagem(0.24, ouro, ferro, 9), 0, 0.06, 0), espinha.lugar(t.peito - 0.014, l * 1.05), { gira: 0.2 });
        pele.cravar(por(engrenagem(0.31, cobre, ouro, 12), 0, 0.05, 0), espinha.lugar(t.quadril + 0.004, l * 1.1));
        pele.cravar(bobina(0.72, 0.092, ferro, cobre, raio), espinha.lugar(t.ombros - 0.03, l * 0.36), { deita: 0.34, tomba: -l * 0.12, afunda: 0.03 });
        pele.cravar(bobina(0.5, 0.07, ferro, cobre, raio), espinha.lugar(t.cintura - 0.004, l * 0.38), { deita: 0.5, tomba: -l * 0.12, afunda: 0.03 });
      }
      // os chifres de carneiro em cobre, com as voltas de fio e a ponta que faísca
      chifres(c, [0.13, 0.15, -0.02], [0.46, 0.46, -0.32], [0.5, 0.1, -0.7], 0.078, cobre);
      chifres(c, [0.1, 0.19, 0.0], [0.16, 0.44, -0.12], [0.13, 0.62, -0.46], 0.042, ferro);
      for (const l of LADOS) for (let i = 1; i < 6; i++) {
        const k = i / 8, p = new THREE.QuadraticBezierCurve3(c.naCabeca(l * 0.13, 0.15, -0.02), c.naCabeca(l * 0.46, 0.46, -0.32), c.naCabeca(l * 0.5, 0.1, -0.7)), a = anel(0.078 * Math.pow(1 - k, 0.8) + 0.012, 0.014, ouro);
        a.position.copy(p.getPoint(k));
        a.quaternion.setFromUnitVectors(V(0, 0, 1), p.getTangent(k));
        pele.peca(a, CABECA);
      }
      // o ventre: o visor do reator
      pele.cravar(escalado(new THREE.Mesh(esfera(0.12, 16, 10), raio), 1, 0.45, 1), espinha.lugar(t.ombros + 0.012, PI), { afunda: 0.0 });
      const aro = por(anel(0.15, 0.036, ouro), 0, 0.012, 0, PI / 2);
      pele.cravar(aro, espinha.lugar(t.ombros + 0.012, PI));
      // a cauda em forquilha, com o arco entre as pontas
      for (const l of LADOS) pele.cravar(espora(V(0, 0, 0), V(l * 0.3, 0.16, 0), V(l * 0.1, 0.52, 0), 0.055, cobre), espinha.lugar(0.02), { deita: 1.5, afunda: 0.04 });
      pele.cravar(por(new THREE.Mesh(esfera(0.07, 12, 8), raio), 0, 0.27, 0), espinha.lugar(0.02), { deita: 1.5 });
      for (let i = 1; i < 6; i += 2) pele.cravar(escalado(anel(espinha.corte(t.cauda(i) + 0.012).rx * 1.06, 0.03, cobre), 1, 1, 1.6), { ...espinha.lugar(t.cauda(i) + 0.012), p: espinha.corte(t.cauda(i) + 0.012).c, fora: espinha.eixos(t.cauda(i) + 0.012).frente, frente: V(0, 1, 0) }, { afunda: 0 });
    },
  };
}

function fermentado(): VesteDeDragao {
  const saco = new THREE.MeshStandardMaterial({ color: 0x8dbb1c, roughness: 0.2, emissive: 0x4f9408, emissiveIntensity: 0.34 }), roxo = metal('#8d1fa0', 991, 0.05, 0.34), pe = metal('#e6dcb8', 992, 0, 0.8);
  const pinta = aceso(0xe6ff8a, 0.9), musgo = metal('#2f7a14', 993, 0, 0.95), chifre = metal('#4b3a63', 994, 0.05, 0.5);
  return {
    medidas: { peito: 1.36, ventre: 1.56, pescoco: 0.78, grossura: 1.46, pernas: 1.44, cabeca: 1.44, asa: 1, cauda: 1.4 },
    tecidos: {
      couro: couro({ tintas: { dorso: '#123a10', flanco: '#2f7514', ventre: '#a9b53a', fundo: '#061606', beira: '#9ed23a' }, luz: 0xa8ff2e, forca: 1.1, brilho: 'veia', corte: 'bolha', colunas: 18, semente: 1181, aspereza: 0.36, metal: 0.02, relevo: 4 }),
      membrana: membrana({ osso: '#1c4a12', meio: '#47791a', beira: '#5a1f6a', luz: 0x8ae01f, forca: 0.45, rasgos: 15, semente: 1182 }),
      chifre, garra: metal('#3a2a50', 995, 0.05, 0.4), dente: metal('#e4dc9a', 996, 0.02, 0.5), olho: 0xd4ff3a,
    },
    vestir(c) {
      const r = sorteio(1183), { pele, espinha, t } = c;
      // os sacos da garganta, um colar que incha para baixo
      for (let i = 0; i < 5; i++) for (const l of LADOS) {
        const g = 0.2 - i * 0.017 + r() * 0.035;
        pele.cravar(escalado(new THREE.Mesh(esfera(g, 38, 24), saco), 1.05, 1.02, 1.12), espinha.lugar(t.pescoco(i) + 0.006, l * (2.35 + (i % 2) * 0.35)), { afunda: g * 0.46 });
        if (i % 2) pele.cravar(new THREE.Mesh(esfera(g * 0.62, 30, 20), saco), espinha.lugar(t.pescoco(i) + 0.03, l * 1.8), { afunda: g * 0.26 });
      }
      for (let i = 0; i < 9; i++) pele.cravar(new THREE.Mesh(esfera(0.05 + r() * 0.06, 24, 16), saco), espinha.lugar(t.quadril + r() * (t.ombros - t.quadril), (r() < 0.5 ? -1 : 1) * (1.2 + r() * 0.8)), { afunda: 0.02 });
      // a mata do lombo: os chapéus grandes no meio, os miúdos em volta, tapetes de musgo
      for (let i = 0; i < 11; i++) {
        const k = i / 10, x = t.pescoco(1) - k * (t.pescoco(1) - t.cauda(3)), g = (0.13 + 0.2 * Math.sin(k * PI * 0.85 + 0.35)) * (i % 2 ? 0.7 : 1.1);
        pele.cravar(chapeu(g, roxo, pe, pinta, 1190 + i), espinha.lugar(x, (i % 2 ? 1 : -1) * (0.12 + r() * 0.42)), { afunda: 0.03, deita: 0.18 });
        pele.cravar(chapeu(0.08 + r() * 0.05, roxo, pe, pinta, 1220 + i), espinha.lugar(x + 0.012, (i % 2 ? -1 : 1) * (0.5 + r() * 0.4)), { afunda: 0.015 });
        pele.cravar(escalado(new THREE.Mesh(esfera(0.15 + r() * 0.08, 10, 6), musgo), 1, 0.24, 1.3), espinha.lugar(x - 0.01, (r() - 0.5) * 1.5), { afunda: 0.005 });
      }
      // as barbas de musgo que pendem do queixo, do pescoço e do ventre
      const pende = (p: THREE.Vector3, h: number, w: Pesos) => { pele.peca(espora(p.clone().add(V(0, 0.03, 0)), p.clone().add(V((r() - 0.5) * 0.08, -h * 0.5, 0.03)), p.clone().add(V((r() - 0.5) * 0.1, -h, -0.03)), 0.026 + r() * 0.012, musgo, 5, 0.5, 5), w); };
      for (let i = 0; i < 10; i++) pende(c.naCabeca((i % 2 ? 1 : -1) * (0.05 + (i % 3) * 0.035), -0.15, 0.02 + i * 0.05), 0.16 + r() * 0.18, QUEIXO);
      for (let i = 0; i < 22; i++) { const x = t.cauda(1) + r() * (t.pescoco(3) - t.cauda(1)), l = espinha.lugar(x, PI + (r() - 0.5) * 1.5); pende(l.p, 0.1 + r() * 0.16, l.pesos); }
      // os chifres tortos e grossos
      chifres(c, [0.13, 0.15, -0.02], [0.4, 0.3, -0.1], [0.44, 0.58, -0.34], 0.078, chifre);
      chifres(c, [0.18, 0.05, -0.08], [0.4, 0.02, -0.18], [0.5, 0.18, -0.38], 0.052, chifre);
      chifres(c, [0.08, 0.2, 0.05], [0.14, 0.34, 0.04], [0.12, 0.42, -0.1], 0.036, chifre);
      for (const l of LADOS) pele.peca(por(chapeu(0.07, roxo, pe, pinta, 1240 + l), ...c.naCabeca(l * 0.07, 0.2, -0.12).toArray(), -0.3, 0, -l * 0.3), CABECA);
      // a cauda termina num bulbo de esporos
      pele.cravar(escalado(new THREE.Mesh(esfera(0.17, 34, 22), saco), 1, 1.25, 1), espinha.lugar(0.03), { deita: 1.5, afunda: -0.04 });
      for (let i = 0; i < 5; i++) pele.cravar(espora(V(Math.cos(i * 1.26) * 0.1, 0, Math.sin(i * 1.26) * 0.1), V(Math.cos(i * 1.26) * 0.24, 0.12, Math.sin(i * 1.26) * 0.24), V(Math.cos(i * 1.26) * 0.12, 0.36, Math.sin(i * 1.26) * 0.12), 0.036, chifre), espinha.lugar(0.03), { deita: 1.5 });
    },
  };
}

function ruinas(): VesteDeDragao {
  const pedra = metal('#a89fc4', 1001, 0.02, 0.86), escura = metal('#4a3d7c', 1002, 0.05, 0.8), cristal = pedraAcesa(0xa03cf0, 0x9a2cff, 0.75, 0.07), ouro = metal('#d9a43a', 1003, 0.9, 0.34);
  return {
    medidas: { peito: 1.54, ventre: 1.34, pescoco: 0.8, grossura: 1.52, pernas: 1.6, cabeca: 1.46, asa: 1.1, cauda: 1.44 },
    tecidos: {
      couro: couro({ tintas: { dorso: '#392b74', flanco: '#5a47a0', ventre: '#2a1d5a', fundo: '#0d0722', beira: '#a996dc' }, luz: 0xc04dff, forca: 1.8, brilho: 'geodo', corte: 'bloco', colunas: 15, semente: 1201, aspereza: 0.78, metal: 0.02, relevo: 4.5 }),
      membrana: membrana({ osso: '#2a1c5a', meio: '#472a92', beira: '#1d1240', luz: 0xa94dff, forca: 0.6, rasgos: 11, semente: 1202, aspereza: 0.7 }),
      chifre: pedra, garra: escura, dente: metal('#d8d0e8', 1004, 0.02, 0.5), olho: 0xe08cff,
    },
    vestir(c) {
      const r = sorteio(1203), { pele, espinha, t } = c;
      // a muralha acompanha a espinha, com torres de ametista nas falhas
      const muros = 9;
      for (let i = 0; i < muros; i++) {
        const x = t.pescoco(1) - (i / (muros - 1)) * (t.pescoco(1) - t.cauda(1)), g = 1.0 + 0.66 * Math.sin(((i + 1) / (muros + 1)) * PI);
        pele.cravar(ameia(0.34 * g, 0.36 * g, 0.2 * g, i % 3 === 2 ? escura : pedra, 1210 + i), espinha.lugar(x), { afunda: 0.05, gira: PI / 2 + (r() - 0.5) * 0.2, deita: 0.05 });
        if (i % 2) for (const l of LADOS) pele.cravar(tufo(4, 0.3 * g, 0.05 * g, cristal, 1230 + i * 2 + l, 0.7), espinha.lugar(x, l * 0.62), { afunda: 0.03, deita: 0.15 });
      }
      // os contrafortes: placas de pedra nos ombros e nas ancas, com o friso de ouro
      for (const l of LADOS) for (const [x, a, g] of [[t.ombros - 0.004, 0.98, 1.1], [t.quadril + 0.006, 0.98, 0.95]] as const) {
        const e = espinha.lugar(x, l * a);
        for (const [k, dz] of [[1, 0.13], [0.86, -0.12]] as const) pele.cravar(por(ameia(0.36 * g * k, 0.13 * g, 0.24 * g, pedra, Math.round(g * 100) + (l > 0 ? 7 : 4)), 0, 0, dz * g), e, { afunda: 0.02 });
        pele.cravar(por(escalado(anel(0.12, 0.022, ouro), 1, 1, 1), 0, 0.14 * g, 0, PI / 2), e);
        pele.cravar(por(lasca(0.2, 0.07, cristal, r, { lados: 6 }), 0, 0.08, 0), e);
      }
      // as colunas no lugar dos chifres: as da frente inteiras, com capitel; as de trás, partidas
      for (const l of LADOS) {
        const h = c.medidas.cabeca, haste = (o: THREE.Object3D, em: P3, rx: number, rz: number) => { const p = c.naCabeca(l * em[0], em[1], em[2]); pele.peca(por(o, p.x, p.y, p.z, rx, 0, -l * rz), CABECA); };
        haste(coluna(0.6 * h, 0.072 * h, pedra, false, 3), [0.12, 0.12, -0.02], -0.86, 0.42);
        haste(coluna(0.42 * h, 0.056 * h, pedra, true, 5 + l), [0.17, 0.03, -0.08], -1.12, 0.95);
        haste(tufo(3, 0.2, 0.04, cristal, 1250 + l), [0.06, 0.18, 0.06], -0.6, 0.2);
      }
      // uma coluna tombada atravessada no lombo e a testa coberta de cristal
      pele.cravar(por(coluna(0.62, 0.075, pedra, true, 11), 0.3, 0.2, -0.05, 0.1, 0, 1.25), espinha.lugar(t.cintura));
      // a maça da cauda: o bloco partido, cheio de ametista
      const fim = espinha.lugar(0.03);
      pele.cravar(por(lasca(0.42, 0.21, escura, r, { lados: 7, ombro: 0.7 }), 0, -0.06, 0), fim, { deita: 1.5 });
      for (let i = 0; i < 6; i++) pele.cravar(por(lasca(0.28, 0.055, cristal, r), Math.cos(i * 1.05) * 0.1, 0.12, Math.sin(i * 1.05) * 0.1, Math.sin(i * 1.05) * 1.1, 0, -Math.cos(i * 1.05) * 1.1), fim, { deita: 1.5 });
      for (let i = 1; i < CAUDA - 1; i++) pele.cravar(ameia(0.17 - i * 0.014, 0.17 - i * 0.014, 0.1, pedra, 1270 + i), espinha.lugar(t.cauda(i) - 0.02), { afunda: 0.03, gira: PI / 2 });
    },
  };
}

export const VESTES: Readonly<Record<NomeDeDragao, () => VesteDeDragao>> = { fornalha, silencio, engrenado, fermentado, ruinas };
