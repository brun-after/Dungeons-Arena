// 24/12/2026 (D-243): as vestes dos quatro primeiros guardiões humanoides de O Último Sino, no estilo sombrio dos outros
// chefes: Orvel (o escrivão que apagou sete nomes), Haldora (a viúva que pôs a coroa do sino e congelou a guarda), Malco
// (o carcereiro que guardou o badalo na corrente) e Ulmar (o fundidor que derreteu os escudos da retaguarda).

import * as THREE from 'three';
import { mao } from '../skin-ceifador';
import { cinto, membros, ombreira, saia } from '../pecas-sombrias';
import { aceso, caixa, comuns, esfera, liso, metal, pano, seg, torno, V } from '../sombrio-base';
import { Corpo, noOsso, type Ossos, type PecaSombria } from './humanos-base';
import {
  badalo, chifreDeLado, cinta, corrente, couraca, escalado, espaldeira, flamula, gravado, haste, LADOS, manga, mascaraMortuaria, metaisDoSino, pena, pergaminho, pluma, plumagem, ponta, por, rachado, sinal, sino, tomado,
  tunica, vara, vela, veuLongo, type Extras,
} from './sino-pecas';

const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);

/** Orvel, o Escrivão Cego: a máscara de coruja vendada, o manto de plumas roxas, o hábito que a tinta foi tomando, a estola com
 * os sete nomes riscados, o livro acorrentado e a pena do tamanho de uma lança. */
export function orvel(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), s = metaisDoSino();
  const extras: Extras = [];
  const ambar = aceso(0xff9a30, 0.9);
  const plumas = [pluma('#4a24a8', 721), pluma('#7348cf', 722), pluma('#2c1468', 723)];
  const barbas = [pluma('#c9d3ee', 717), pluma('#a48fe0', 718), pluma('#e2e4ea', 719)], capa = pano('#8c1236', 720, { aspereza: 0.7 });
  const habito = tomado(pano('#371877', 725, { rasgo: 0.88 }), [7, 5, 16], 0.5, 726);
  const cera = liso(0xd6cfbf, 0.7);

  extras.push(tunica(c, habito, { roda: 0.72, folga: 0.012, dobras: 9 }));
  extras.push(tunica(c, pergaminho(727, 11, 7), { topo: 0.93, barra: 0.13, roda: 0.74, folga: 0.026, arco: [Math.PI / 2 - 0.36, 0.72], dobra: 0.03, colunas: 10, solto: 0.5 }));
  for (const l of LADOS) extras.push(manga(c, l, habito, 0.14));
  extras.push(cinta(c, s.couro, 0.66, 0.055, 0.036));

  // o manto de plumas, dos ombros ao meio das costas
  noOsso(c, 'spine_03', extras, (g) => {
    plumagem(g, { camadas: 5, n: 32, rx: 0.285, rz: 0.2, y: 0.035, subir: 0.155, compr: 0.27, largura: 0.075, cair: 0.42, mats: plumas, semente: 728, z: -0.015, afinar: 0.24 });
    for (const [x, z, h] of [[0.17, 0.03, 0.07], [0.205, -0.03, 0.045], [0.15, -0.06, 0.09]] as const) vela(g, x, 0.155, z, h, cera, ambar);
  });
  // o rosto de coruja: os discos de pluma, a venda manchada, o bico de osso e as orelhas
  noOsso(c, 'Head', extras, (g) => {
    const cabeca = mesh(esfera(0.128, 24, 16), plumas[2] ?? s.couro);
    g.add(por(escalado(cabeca, 1.02, 1.14, 1.08), 0, 0.09, -0.012));
    for (const lado of [-1, 1]) {
      for (let i = 0; i < seg(20, 12); i++) {
        const a = (i / seg(20, 12)) * Math.PI * 2;
        const p = pena(0.085 + 0.018 * Math.max(0, Math.sin(a)), 0.03, -0.02, plumas[i % 3] ?? s.osso, 4);
        g.add(por(p, lado * 0.05 + Math.cos(a) * 0.026, 0.098 + Math.sin(a) * 0.028, 0.112, -0.32 * Math.sin(a), lado * 0.24, a - Math.PI / 2));
      }
      const disco = torno([[0, -0.5], [0.024, -0.3], [0.045, 0.2], [0.05, 0.5]], s.osso, 20);
      g.add(por(escalado(disco, 1, 0.026, 1.12), lado * 0.049, 0.1, 0.121, Math.PI / 2, 0, -lado * 0.26));
      g.add(ponta(0.17, 0.02, 0.7, plumas[1] ?? s.osso, lado * 0.075, 0.175, 0.03, -0.5, lado * 0.5, -lado * 0.34));
      for (let i = 0; i < 3; i++) g.add(por(pena(0.15 - i * 0.025, 0.04, 0.02, plumas[i] ?? s.osso), lado * (0.07 + i * 0.013), 0.17, 0.05 - i * 0.02, -0.25 - i * 0.2, 0, -lado * (0.36 + i * 0.2)));
      // a tinta que escorre da venda
      g.add(por(caixa(0.007, 0.085, 0.004, k.fenda), lado * 0.045, 0.045, 0.142), por(caixa(0.005, 0.05, 0.004, k.fenda), lado * 0.062, 0.058, 0.136));
      g.add(por(mesh(new THREE.TorusGeometry(0.014, 0.0028, 4, 14), ambar), lado * 0.046, 0.1, 0.156));
    }
    const venda = torno([[0.133, -0.5], [0.139, -0.1], [0.139, 0.2], [0.133, 0.5]], tomado(s.linho, [10, 8, 10], 0.75, 729), 32);
    g.add(por(escalado(venda, 1.02, 0.046, 1.12), 0, 0.103, 0.004, 0.05));
    g.add(ponta(0.12, 0.03, 1.35, s.osso, 0, 0.08, 0.13, Math.PI / 2 - 0.15, 0, 0));
    for (const lado of [-1, 1]) g.add(por(flamula(0.04, 0.34, s.linho, { solto: 0.9, semente: lado }), lado * 0.03, 0.11, -0.142, 0.1, 0, lado * 0.14));
  });
  // o livro dos nomes, acorrentado ao cinto, e os tinteiros
  noOsso(c, 'pelvis', extras, (g) => {
    const livro = new THREE.Group();
    livro.add(caixa(0.17, 0.225, 0.062, s.osso), caixa(0.185, 0.24, 0.012, capa, 0, 0, 0.034), caixa(0.185, 0.24, 0.012, capa, 0, 0, -0.034), caixa(0.014, 0.24, 0.08, capa, -0.09, 0, 0));
    for (const x of [-0.08, 0.08]) for (const y of [-0.105, 0.105]) livro.add(caixa(0.034, 0.034, 0.018, s.ouro, x, y, 0.036));
    livro.add(por(mesh(new THREE.OctahedronGeometry(0.02), ambar), 0, 0, 0.044), por(mesh(new THREE.TorusGeometry(0.032, 0.004, 5, 18), s.ouro), 0, 0, 0.042));
    g.add(por(livro, 0.235, -0.17, 0.09, 0.05, 0.75, -0.1));
    corrente(g, [V(0.17, 0.04, 0.12), V(0.21, 0.0, 0.13), V(0.235, -0.05, 0.1)], 0.028, s.negro);
    corrente(g, [V(0.2, 0.03, 0.02), V(0.255, -0.06, 0), V(0.25, -0.1, 0.03)], 0.028, s.negro);
    for (const [x, z] of [[-0.17, 0.12], [-0.215, 0.055]] as const) {
      g.add(por(escalado(torno([[0, -0.5], [0.8, -0.48], [1, -0.2], [0.9, 0.2], [0.4, 0.34], [0.46, 0.5]], liso(0x14131a, 0.15, 0.1), 14), 0.028, 0.07, 0.028), x, -0.03, z));
      g.add(por(mesh(new THREE.TorusGeometry(0.013, 0.004, 4, 12), ambar), x, 0.004, z, Math.PI / 2));
    }
  });
  // a pena: o cálamo de ferro com a ponta de escrever e as barbas rasgadas acima da cabeça
  haste(c, 'r', extras, (g) => {
    g.add(vara(V(0, -0.72, 0), V(0, 0.42, 0), 0.011, 0.014, s.osso), vara(V(0, 0.42, 0), V(0.05, 1.36, -0.06), 0.013, 0.004, s.osso));
    g.add(por(escalado(torno([[0, -0.5], [0.34, -0.36], [1, 0.1], [0.72, 0.42], [0.5, 0.5]], s.negro, 12), 0.022, 0.15, 0.011), 0, -0.76, 0), por(escalado(torno([[0.6, -0.5], [1, 0], [0.6, 0.5]], s.ouro, 12), 0.022, 0.06, 0.022), 0, -0.66, 0));
    for (const y of [-0.12, 0.13]) g.add(por(mesh(new THREE.TorusGeometry(0.015, 0.006, 5, 14), s.ouro), 0, y, 0, Math.PI / 2));
    for (let i = 0; i < 26; i++) {
      const t = i / 25, lado = i % 2 ? 1 : -1;
      const compr = 0.3 * Math.pow(Math.sin(Math.PI * (0.14 + t * 0.8)), 0.8) * (i % 7 === 3 ? 0.55 : 1);
      g.add(por(pena(compr, 0.075, 0.02 * lado, barbas[i % 3] ?? s.osso, 4), 0.045 * t * t, 0.4 + t * 0.9, -0.05 * t * t, 0, lado * 0.18, -lado * (0.78 - t * 0.5)));
    }
    g.add(por(mesh(new THREE.OctahedronGeometry(0.014), ambar), 0, -0.82, 0));
  });
  return { extras, tecido: s.couro, esconder: 'Hood|Hair|Pauldron|Eyes|Superhero|Body|Legs|Feet' };
}

/** Haldora, a Viúva da Geada: o luto cerúleo com a geada subindo da barra, o véu, a boca do sino por coroa com as
 * pontas de gelo, o ombro tomado pelo gelo e o cetro com o sininho congelado. */
export function haldora(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), s = metaisDoSino();
  const extras: Extras = [];
  const gelo = liso(0x74bdee, 0.16, 0.15), fundo = liso(0x2a72c8, 0.2, 0.2), luz = aceso(0x9fe4ff, 1.6);
  const luto = tomado(pano('#0e4678', 731, { rasgo: 0.93 }), [128, 186, 222], 0.4, 732, 150);
  const seda = tomado(pano('#0a2c52', 733, { rasgo: 0.76 }), [98, 156, 200], 0.28, 734, 110);
  const prata = metal('#93a9c9', 736, 0.92, 0.36);
  const cristal = (g: THREE.Object3D, x: number, y: number, z: number, h: number, rx: number, rz: number, m = gelo) => {
    g.add(por(escalado(torno([[0, -0.5], [1, -0.34], [0.86, 0.12], [0, 0.5]], m, 6), h * 0.15, h, h * 0.13), x, y, z, rx, x * 7, rz));
  };

  extras.push(tunica(c, luto, { roda: 0.94, dobras: 11, dobra: 0.09, solto: 0.45 }));
  extras.push(tunica(c, seda, { topo: 0.68, barra: 0.04, roda: 1.02, folga: 0.022, arco: [Math.PI / 2 + 0.55, Math.PI * 2 - 1.1], dobras: 13, solto: 0.75 }));
  extras.push(cinta(c, prata, 0.68, 0.035, 0.022));
  for (const l of LADOS) extras.push(manga(c, l, luto, 0.17, 0.55));
  extras.push(veuLongo(c, seda, 0.62, 0.8));
  noOsso(c, 'spine_02', extras, (g) => {
    for (let i = 0; i < 5; i++) g.add(por(caixa(0.1 - Math.abs(i - 2) * 0.012, 0.007, 0.006, prata), 0, 0.17 - i * 0.05, 0.155 - Math.abs(i - 1) * 0.006, -0.1));
  });
  // a gola de geada e o ombro que o gelo tomou
  noOsso(c, 'spine_03', extras, (g) => {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.62 + (i / 12) * 1.76);
      cristal(g, Math.sin(a) * 0.15, 0.2 + 0.02 * Math.abs(Math.cos(a)), Math.cos(a) * 0.125 - 0.01, 0.15 + 0.07 * ((i * 37) % 10) / 10, Math.cos(a) * 0.55, -Math.sin(a) * 0.55, i % 3 ? gelo : fundo);
    }
  });
  noOsso(c, 'upperarm_l', extras, (g) => {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = 0.028 + 0.006 * i;
      cristal(g, 0.02 + Math.cos(a) * r, 0.055 + 0.02 * Math.sin(i), Math.sin(a) * r, 0.27 - i * 0.015, Math.sin(a) * 0.75, -0.3 - Math.cos(a) * 0.7, i % 3 === 0 ? fundo : gelo);
    }
  });
  for (const l of LADOS) mao(c, l, { osso: gelo }, extras, 1.5, 1.04);
  ombreira(c, 'r', 'placa', prata, s.bronze, extras, 3);
  // o rosto que o gelo cobriu, com a trinca, e a coroa: a boca de um sino partido, com os nomes, e o gelo que nasceu dela
  noOsso(c, 'Head', extras, (g) => {
    g.add(por(escalado(mesh(esfera(0.112, 20, 14), k.fenda), 1, 1.15, 1), 0, 0.085, -0.012), por(mascaraMortuaria(liso(0x5a93c2, 0.4, 0.05), 0.112), 0, 0.085, 0.012));
    for (const lado of [-1, 1]) g.add(por(caixa(0.034, 0.0085, 0.008, luz), lado * 0.04, 0.106, 0.131, 0, lado * 0.32, lado * 0.16));
    for (const [x, y, h, z] of [[0.052, 0.15, 0.05, -0.5], [0.066, 0.115, 0.035, 0.35], [0.058, 0.08, 0.045, -0.3]] as const) g.add(por(caixa(0.003, h, 0.003, k.fenda), x, y, 0.121 - Math.abs(y - 0.11) * 0.3, 0, 0.5, z));
    const aro = torno([[0.172, -0.5], [0.168, -0.42], [0.146, -0.1], [0.134, 0.32], [0.133, 0.5], [0.124, 0.5], [0.126, 0.1], [0.152, -0.44], [0.172, -0.5]], gravado(s.bronze, 0x8fd6ff, 0.55, 735, 3, [2, 1]), 40);
    g.add(por(escalado(aro, 1, 0.1, 1.07), 0, 0.185, 0, -0.06));
    for (const [r, y] of [[0.17, 0.142], [0.136, 0.226]] as const) g.add(por(escalado(mesh(new THREE.TorusGeometry(r, 0.0055, 5, seg(36)), s.ouro), 1, 1.07, 1), 0, y, 0, Math.PI / 2 - 0.06));
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2, frente = Math.max(0, Math.cos(a));
      const h = 0.13 + 0.15 * frente ** 2 + 0.045 * ((i * 53) % 10) / 10;
      cristal(g, Math.sin(a) * 0.134, 0.225 + h * 0.4, Math.cos(a) * 0.142, h, Math.cos(a) * 0.3, -Math.sin(a) * 0.36, i % 4 === 2 ? fundo : gelo);
    }
    g.add(por(escalado(mesh(new THREE.OctahedronGeometry(0.018), luz), 1, 1.7, 0.7), 0, 0.186, 0.17));
    for (const lado of [-1, 1]) {
      corrente(g, [V(lado * 0.145, 0.15, 0.07), V(lado * 0.148, 0.06, 0.075), V(lado * 0.15, -0.02, 0.07)], 0.02, s.ouro);
      g.add(por(sino(0.018, 0.034, s.bronze, s.ouro), lado * 0.15, -0.045, 0.07));
    }
  });
  // o cetro: a haste de ferro, o sininho preso no gelo e a luz fria dentro dele
  haste(c, 'r', extras, (g) => {
    g.add(vara(V(0, -0.78, 0), V(0, 0.82, 0), 0.012, 0.014, s.negro));
    for (const y of [-0.7, -0.1, 0.12, 0.66]) g.add(por(escalado(torno([[0.5, -0.5], [1, 0], [0.5, 0.5]], prata, 10), 0.026, 0.05, 0.026), 0, y, 0));
    g.add(por(sino(0.075, 0.13, s.bronze, s.ouro), 0, 0.9, 0), por(badalo(0.1, 0.016, s.negro), 0, 0.85, 0), por(escalado(mesh(new THREE.OctahedronGeometry(0.03), luz), 1, 1.5, 1), 0, 0.82, 0));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      cristal(g, Math.sin(a) * 0.055, 0.86 + (i % 3) * 0.035, Math.cos(a) * 0.055, 0.24 + (i % 3) * 0.05, Math.cos(a) * 0.42, -Math.sin(a) * 0.42, i % 2 ? gelo : fundo);
    }
    cristal(g, 0, 1.08, 0, 0.3, 0, 0, gelo);
  });
  return { extras, tecido: s.couro, esconder: 'Hair|Hood|Pauldron|Belt|Body|Legs|Feet|Eyes|Superhero|Regular' };
}

/** Malco das Correntes: o couro esmeralda, o balde de ferro com a grade azinhavrada e a brasa dentro, a porta de uma cela nas costas, as correntes
 * cruzadas no peito, as argolas de chaves e o badalo do sino por maça. */
export function malco(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), s = metaisDoSino();
  const extras: Extras = [];
  const brasa = aceso(0xff7a35, 1.2);
  const couro = pano('#0b5238', 741, { tachas: true, aspereza: 0.8 }), grade = metal('#1d6b56', 742, 0.85, 0.46);
  const barra = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r = 0.011) => { g.add(vara(a, b, r, r, grade, 7)); };

  noOsso(c, 'Head', extras, (g) => {
    const casco = torno([[0, 0.5], [0.1, 0.48], [0.132, 0.4], [0.138, 0.1], [0.146, -0.3], [0.158, -0.5], [0.146, -0.5], [0.126, 0]], s.negro, 36, Math.PI * 1.42, Math.PI * 0.29);
    g.add(por(escalado(casco, 1, 0.33, 1.08), 0, 0.105, 0.005));
    g.add(por(mesh(esfera(0.105, 18, 12), k.fenda), 0, 0.09, 0.005));
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.27;
      barra(g, V(Math.sin(a) * 0.144, -0.045, Math.cos(a) * 0.156), V(Math.sin(a) * 0.132, 0.215, Math.cos(a) * 0.142), 0.0085);
    }
    for (const y of [-0.04, 0.085, 0.205]) g.add(por(escalado(mesh(new THREE.TorusGeometry(0.143, 0.0125, 6, seg(36)), grade), 1, 1.08, 1), 0, y, 0.006, Math.PI / 2));
    for (const lado of [-1, 1]) {
      g.add(por(escalado(mesh(esfera(0.02, 10, 8), brasa), 1.3, 0.7, 0.6), lado * 0.044, 0.118, 0.1));
      g.add(chifreDeLado(0.27, 0.036, 1.75, s.osso, lado, 0.115, 0.165, 0));
      g.add(por(mesh(new THREE.TorusGeometry(0.034, 0.009, 5, 14), grade), lado * 0.14, 0.164, 0.01, 0, Math.PI / 2, 0));
    }
    // o cadeado que fecha a própria máscara
    g.add(caixa(0.052, 0.05, 0.026, s.bronze, 0, -0.082, 0.165), por(mesh(new THREE.TorusGeometry(0.019, 0.006, 5, 14, Math.PI), s.negro), 0, -0.058, 0.165), caixa(0.007, 0.018, 0.004, k.fenda, 0, -0.084, 0.179));
  });
  // a porta da cela
  noOsso(c, 'spine_02', extras, (g) => {
    const porta = new THREE.Group();
    const L = 0.29, H = 0.44;
    for (const x of [-L, L]) barra(porta, V(x, -H, 0), V(x, H + 0.03, 0), 0.02);
    for (const y of [-H, -0.14, 0.17, H]) barra(porta, V(-L - 0.02, y, 0), V(L + 0.02, y, 0), y === -H || y === H ? 0.02 : 0.014);
    for (let i = 1; i < 6; i++) {
      const x = -L + (i / 6) * L * 2, torta = i === 2 ? 0.05 : 0;
      barra(porta, V(x, -H, 0), V(x + torta, 0.02, -torta), 0.012);
      barra(porta, V(x + torta, 0.02, -torta), V(x, H + 0.1, 0), 0.012);
      porta.add(por(mesh(new THREE.ConeGeometry(0.022, 0.08, 6), grade), x, H + 0.13, 0));
    }
    porta.add(caixa(0.1, 0.13, 0.045, s.negro, L - 0.05, 0.02, -0.01), caixa(0.012, 0.035, 0.004, brasa, L - 0.05, 0.015, -0.035));
    g.add(por(porta, 0, 0.13, -0.235, 0.1, 0, 0.16));
  });
  // o tronco: a couraça de couro, as correntes cruzadas e o cinto das chaves
  couraca(c, couro, grade, extras, 1.03);
  noOsso(c, 'spine_02', extras, (g) => {
    for (const lado of [-1, 1]) for (const d of [0, 0.045]) {
      const pontos = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return V(Math.sin(a) * 0.222, 0.12 + lado * Math.sin(a) * 0.17 - d, Math.cos(a) * 0.202 + 0.012);
      });
      corrente(g, pontos, 0.052, d ? grade : s.negro);
    }
    g.add(por(escalado(torno([[0, -0.5], [1, -0.2], [0.8, 0.3], [0, 0.5]], s.bronze, 8), 0.06, 0.03, 0.06), 0, 0.1, 0.222, Math.PI / 2));
  });
  // as tiras de couro em volta do quadril, com o rebite na ponta
  noOsso(c, 'pelvis', extras, (g) => {
    const tira = tomado(pano('#094634', 743, { rasgo: 0.92, tachas: true, aspereza: 0.8 }), [4, 12, 14], 0.55, 744);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2, h = 0.4 + 0.09 * ((i * 37) % 10) / 10;
      g.add(por(flamula(0.115, h, tira, { solto: 0.3, onda: 0.012, semente: i }), Math.sin(a) * 0.205, 0.02, Math.cos(a) * 0.185, -0.2 * Math.cos(a), a, 0));
    }
  });
  extras.push(...cinto(c, s.couro, s.bronze, 0), cinta(c, s.couro, 0.65, 0.07, 0.045));
  noOsso(c, 'pelvis', extras, (g) => {
    for (const [x, z, n] of [[0.18, 0.1, 5], [-0.19, 0.06, 4]] as const) {
      g.add(por(mesh(new THREE.TorusGeometry(0.052, 0.006, 5, 20), s.negro), x, -0.05, z, 0, x * 3, 0));
      for (let i = 0; i < n; i++) {
        const chave = new THREE.Group();
        chave.add(por(mesh(new THREE.TorusGeometry(0.015, 0.005, 5, 12), i % 2 ? s.bronze : grade), 0, -0.012, 0), caixa(0.009, 0.105, 0.007, i % 2 ? s.bronze : grade, 0, -0.078, 0), caixa(0.03, 0.011, 0.007, i % 2 ? s.bronze : grade, 0.015, -0.12, 0), caixa(0.024, 0.01, 0.007, i % 2 ? s.bronze : grade, 0.012, -0.1, 0));
        g.add(por(chave, x + (i - n / 2) * 0.012, -0.09, z + 0.01, 0, x * 3, (i - n / 2) * 0.24));
      }
    }
  });
  // os ombros: uma placa rebitada de um lado e a grade do outro
  espaldeira(c, 'l', s.negro, grade, 3, 0.18, extras, (g) => {
    for (let i = 0; i < 4; i++) g.add(ponta(0.11, 0.02, 0.4, grade, 0.02 + i * 0.035, 0.15 - i * 0.026, 0, 0, 0, -0.3 - i * 0.25));
  });
  noOsso(c, 'upperarm_r', extras, (g) => {
    for (let i = 0; i < 6; i++) {
      const arcoDeFerro = mesh(new THREE.TorusGeometry(0.152, 0.0105, 5, 20, Math.PI), grade);
      g.add(por(arcoDeFerro, -0.025, -0.02, 0, 0, (i / 6) * Math.PI, 0.42));
    }
    g.add(por(mesh(new THREE.TorusGeometry(0.152, 0.015, 6, 28), s.negro), -0.025, -0.02, 0, Math.PI / 2, 0.42, 0));
  });
  extras.push(...membros(c, 'maos', 4, { leve: couro, placa: s.negro, junta: grade, luva: [s.couro, s.negro], borda: s.bronze }));
  extras.push(...membros(c, 'pes', 4, { leve: couro, placa: s.negro, junta: grade, luva: [s.couro, s.negro], borda: grade }));
  for (const l of LADOS) mao(c, l, { osso: s.negro }, extras, 2.1, 1.12);
  // as algemas com o resto da corrente
  for (const l of LADOS) noOsso(c, `hand_${l}`, extras, (g) => {
    g.add(por(mesh(new THREE.TorusGeometry(0.066, 0.015, 6, 20), grade), 0, 0.02, 0, Math.PI / 2 + 0.3));
    if (l === 'l') corrente(g, [V(0.03, 0, 0.05), V(0.05, -0.14, 0.07), V(0.03, -0.3, 0.05), V(0.06, -0.47, 0.03)], 0.055, s.negro);
  });
  // o badalo, no fim da corrente que sai do punho
  haste(c, 'r', extras, (g) => {
    corrente(g, [V(0, 0.02, 0), V(-0.04, -0.09, 0.02), V(-0.05, -0.2, 0.01), V(-0.05, -0.3, 0)], 0.062, s.negro);
    corrente(g, [V(0.03, 0.02, 0.04), V(-0.04, 0.05, 0.05), V(-0.06, 0.02, -0.04), V(0.03, -0.02, -0.04), V(0.05, 0.05, 0.03)], 0.05, s.negro);
    g.add(por(mesh(new THREE.TorusGeometry(0.042, 0.013, 6, 18), s.negro), -0.05, -0.33, 0));
    g.add(por(badalo(0.62, 0.135, gravado(s.bronze, 0xff7a35, 0.5, 745, 14, [3, 1])), -0.05, -0.64, 0));
    g.add(por(mesh(new THREE.TorusGeometry(0.128, 0.011, 6, 26), grade), -0.05, -0.845, 0, Math.PI / 2));
  });
  return { extras, tecido: couro, calca: pano('#0c2f33', 746, { aspereza: 0.85 }), esconder: 'Hair|Eyes|Superhero|Regular' };
}

/** Ulmar, o Fundidor: a máscara rebitada com a fenda em brasa, a fornalha de duas chaminés nas costas, os escudos dos
 * soldados meio derretidos nos ombros, o avental cinábrio queimado e o martelo ainda rubro. */
export function ulmar(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), s = metaisDoSino();
  const extras: Extras = [];
  const FOGO = 0xff5a1f;
  const brasa = aceso(FOGO, 0.8), miolo = aceso(0xff6a1c, 0.9);
  const derretido = rachado(s.negro, FOGO, 1.7, 751, 9), chapa = metal('#2b2a35', 752, 0.85, 0.52), cobre = metal('#c4581d', 758, 0.9, 0.42);
  const avental = tomado(pano('#9c2806', 753, { rasgo: 0.9, aspereza: 0.75 }), [16, 6, 8], 0.55, 754);

  noOsso(c, 'Head', extras, (g) => {
    const casco = torno([[0, 0.5], [0.075, 0.46], [0.122, 0.3], [0.134, 0], [0.132, -0.36], [0.12, -0.5]], chapa, 36);
    g.add(por(escalado(casco, 1, 0.3, 1.1), 0, 0.11, -0.004));
    // a viseira: a chapa curva por cima, com a fenda e os rebites
    const viseira = torno([[0.1, -0.5], [0.132, -0.3], [0.142, 0.1], [0.137, 0.4], [0.126, 0.5]], s.negro, 24, Math.PI * 1.1, -Math.PI * 0.55);
    g.add(por(escalado(viseira, 1.02, 0.25, 1.12), 0, 0.085, 0.008));
    g.add(caixa(0.135, 0.02, 0.014, miolo, 0, 0.118, 0.163), caixa(0.158, 0.012, 0.026, cobre, 0, 0.138, 0.158), caixa(0.158, 0.012, 0.026, cobre, 0, 0.099, 0.16));
    for (let i = 0; i < 5; i++) g.add(caixa(0.007, 0.042, 0.01, brasa, (i - 2) * 0.021, 0.024, 0.153 - Math.abs(i - 2) * 0.004));
    for (const lado of [-1, 1]) for (let i = 0; i < 3; i++) g.add(por(mesh(esfera(0.008, 8, 6), cobre), lado * (0.108 + i * 0.006), 0.17 - i * 0.062, 0.103 - i * 0.004));
  });
  // a fornalha: a caldeira, a boca acesa atrás e as duas chaminés
  noOsso(c, 'spine_03', extras, (g) => {
    g.add(por(escalado(torno([[0, -0.5], [0.8, -0.48], [1, -0.3], [1, 0.25], [0.78, 0.46], [0, 0.5]], chapa, 24), 0.2, 0.5, 0.15), 0, -0.05, -0.27));
    for (const y of [-0.21, 0.0, 0.1]) g.add(por(escalado(mesh(new THREE.TorusGeometry(0.202, 0.011, 5, seg(32)), cobre), 1, 0.76, 1), 0, y, -0.27, Math.PI / 2));
    g.add(por(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, seg(18)), s.negro), 0, -0.08, -0.41, Math.PI / 2), por(mesh(new THREE.CircleGeometry(0.08, seg(18)), miolo), 0, -0.08, -0.437, 0, Math.PI));
    for (let i = 0; i < 4; i++) g.add(caixa(0.011, 0.17, 0.012, s.negro, (i - 1.5) * 0.04, -0.08, -0.442));
    for (const [x, h, inc] of [[0.12, 0.56, -0.13], [-0.13, 0.4, 0.17]] as const) {
      const chamine = new THREE.Group();
      chamine.add(por(mesh(new THREE.CylinderGeometry(0.052, 0.062, h, seg(16), 1, true), chapa), 0, h / 2, 0), por(mesh(new THREE.TorusGeometry(0.054, 0.012, 6, 18), cobre), 0, h, 0, Math.PI / 2), por(mesh(new THREE.TorusGeometry(0.059, 0.009, 6, 18), cobre), 0, h * 0.42, 0, Math.PI / 2), por(mesh(new THREE.CircleGeometry(0.048, 14), miolo), 0, h - 0.035, 0, -Math.PI / 2));
      for (let i = 0; i < 3; i++) chamine.add(por(escalado(torno([[0, -0.5], [0.9, -0.25], [0.6, 0.1], [0, 0.5]], brasa, 7), 0.03 - i * 0.006, 0.12 + i * 0.03, 0.03 - i * 0.006), (i - 1) * 0.018, h + 0.03 + i * 0.012, (i % 2) * 0.012));
      g.add(por(chamine, x, 0.13, -0.26, -0.12, 0, inc));
    }
  });
  couraca(c, pano('#66140a', 755, { tachas: true, aspereza: 0.8 }), cobre, extras, 1.04);
  extras.push(tunica(c, avental, { topo: 0.9, barra: 0.2, roda: 0.74, folga: 0.068, fundo: 1.6, arco: [Math.PI / 2 - 0.92, 1.84], dobra: 0.035, solto: 0.3, colunas: 22 }));
  extras.push(...saia(c, 0.4, pano('#4a0f0a', 756, { rasgo: 0.8 }), 0.9, true), cinta(c, s.couro, 0.655, 0.06, 0.055));
  noOsso(c, 'pelvis', extras, (g) => {
    g.add(caixa(0.095, 0.075, 0.02, cobre, 0, 0.055, 0.222), caixa(0.05, 0.036, 0.024, derretido, 0, 0.055, 0.226));
    for (const [x, m] of [[0.225, s.negro], [0.255, cobre]] as const) g.add(por(vara(V(0, 0.05, 0), V(0, -0.3, 0), 0.011, 0.009, m), x, 0, 0.06, 0.05, 0, 0.12), por(mesh(new THREE.TorusGeometry(0.03, 0.008, 5, 14), m), x + 0.034, -0.31, 0.044, 0, 0.6, 0));
  });
  // os escudos fundidos: dois de cada lado, com o metal escorrendo
  for (const l of LADOS) noOsso(c, `upperarm_${l}`, extras, (g) => {
    const sx = sinal(l);
    for (const [i, r, m] of [[0, 0.205, chapa], [1, 0.165, derretido]] as const) {
      const escudo = new THREE.Group();
      escudo.add(escalado(torno([[0, 0.5], [0.3, 0.44], [0.72, 0.16], [1, -0.4], [0.97, -0.5]], m, 26), r, r * 0.42, r));
      escudo.add(por(mesh(new THREE.TorusGeometry(r * 0.99, 0.011, 6, seg(28)), cobre), 0, -r * 0.17, 0, Math.PI / 2), por(mesh(esfera(r * 0.26, 12, 8), cobre), 0, r * 0.18, 0));
      for (let j = 0; j < 7; j++) {
        const a = j * 0.9 + i, h = 0.05 + 0.075 * ((j * 37) % 10) / 10;
        escudo.add(por(escalado(torno([[0.5, 0.5], [0.42, 0.1], [0.8, -0.3], [0.5, -0.46], [0, -0.5]], j % 3 ? derretido : brasa, 7), 0.015, h, 0.015), Math.sin(a) * r * 0.97, -r * 0.17 - h * 0.45, Math.cos(a) * r * 0.97));
      }
      g.add(por(escudo, sx * (0.03 + i * 0.055), 0.085 - i * 0.085, 0, 0, 0, -sx * (0.5 + i * 0.36)));
    }
  });
  extras.push(...membros(c, 'maos', 4, { leve: s.couro, placa: derretido, junta: chapa, luva: [s.couro, derretido], borda: brasa }));
  extras.push(...membros(c, 'pes', 4, { leve: s.couro, placa: chapa, junta: chapa, luva: [s.couro, chapa], borda: cobre }));
  for (const l of LADOS) mao(c, l, { osso: derretido }, extras, 2.2, 1.14);
  // o martelo: a cabeça de bigorna aberta em brasa, apoiada no chão
  haste(c, 'r', extras, (g) => {
    const m = new THREE.Group();
    m.add(vara(V(0, 0.3, 0), V(0, -0.72, 0), 0.023, 0.02, s.negro));
    for (const y of [0.28, 0.1, -0.1, -0.5]) m.add(por(mesh(new THREE.TorusGeometry(0.024, 0.008, 5, 14), cobre), 0, y, 0, Math.PI / 2));
    m.add(por(mesh(new THREE.ConeGeometry(0.03, 0.09, 6), cobre), 0, 0.34, 0));
    const cabeca = new THREE.Group();
    cabeca.add(por(mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.17, 8), derretido), 0.17, 0, 0, 0, 0, -Math.PI / 2), caixa(0.2, 0.17, 0.18, chapa), por(mesh(new THREE.CylinderGeometry(0.1, 0.118, 0.15, 8), derretido), -0.16, 0, 0, 0, 0, Math.PI / 2));
    for (const x of [-0.09, 0.09]) cabeca.add(caixa(0.028, 0.2, 0.21, cobre, x, 0, 0));
    cabeca.add(por(mesh(new THREE.CircleGeometry(0.1, 8), brasa), 0.257, 0, 0, 0, Math.PI / 2), por(mesh(new THREE.ConeGeometry(0.036, 0.11, 6), s.negro), 0, -0.13, 0, Math.PI));
    m.add(por(cabeca, 0, -0.72, 0, 0, Math.PI / 2 - 0.5));
    g.add(por(m, -0.05, 0.02, 0, 0, 0, -0.05));
  });
  return { extras, tecido: pano('#5e1409', 757, { aspereza: 0.9 }), calca: pano('#22070f', 759, { aspereza: 0.85 }), esconder: 'Hair|Eyes|Superhero|Regular' };
}
