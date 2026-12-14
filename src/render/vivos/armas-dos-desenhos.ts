// As armas que só existiam como desenho do inventário (14/12/2026): sem construção 3D própria, caíam no modelo
// genérico do item (a espada curta virava a espada de guerra, a colheita a foice, o lamento o cajado comum). Cada uma
// segue a ilustração dela (src/assets/inventario). Mesmo arranjo de armas3d.ts: o cabo na origem, a arma para +y, a
// face larga para +z; o grau muda o material e o ornamento.

import * as THREE from 'three';
import type { Kit } from './armas3d';
import { CORDA_EM_REPOUSO } from './corda-do-arco';

type Construtor = (k: Kit) => void;
type P = [number, number];

const COURO = 0x4a3424;
const MADEIRA_CLARA = 0x8a6a48;
const MADEIRA_VELHA = 0x5a3426;

/** A lâmina em losango: o perfil chanfrado e a nervura no meio, do talão em `y0` até a ponta. */
function laminaEmLosango(k: Kit, y0: number, compr: number, larg: number): void {
  const m = k.aco(), l = larg / 2;
  k.perfil([[-l, y0], [l, y0], [l * 0.92, y0 + compr * 0.7], [0, y0 + compr], [-l * 0.92, y0 + compr * 0.7]], 0.008, m);
  k.caixa(0.007, compr * 0.82, 0.014, m, 0, y0 + compr * 0.42);
}

/** O pomo em roda (a espada curta) ou em bola (a adaga). */
function pomo(k: Kit, y: number, roda: boolean): void {
  if (roda) {
    const disco = k.cil(0.03, y - 0.011, y + 0.011, k.enfeite());
    disco.rotation.x = Math.PI / 2;
    const cruz = k.bola(0.009, k.aco(), 0, y, 0.013);
    cruz.scale.z = 0.5;
  } else k.bola(0.03, k.enfeite(), 0, y, 0, 2);
}

/** Uma haste que serpenteia (o galho do cajado e do arco velho): um tubo pelos pontos. */
function galho(k: Kit, pontos: [number, number, number][], raio: number, m: THREE.Material): THREE.Mesh {
  const curva = new THREE.CatmullRomCurve3(pontos.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return k.add(new THREE.Mesh(new THREE.TubeGeometry(curva, pontos.length * 8, raio, 8, false), m));
}

/** As voltas de tira em volta da haste (o couro, o barbante, a fita vermelha). */
function amarras(k: Kit, y0: number, y1: number, r: number, m: THREE.Material, voltas: number, x = 0): void {
  for (let i = 0; i < voltas; i++) {
    const y = y0 + (y1 - y0) * (i + 0.5) / voltas;
    const volta = k.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.22, 5, 14), m), x, y);
    volta.rotation.x = Math.PI / 2 + (i % 2 ? 0.25 : -0.25);
  }
}

/** O arco de madeira com a corda reta (em x = 0) e o punho amarrado; `nos` deixa a madeira nodosa e com musgo. */
function arcoDeMadeira(k: Kit, alto: number, curva: number, cor: number, nos: boolean): void {
  const madeira = k.mat(cor, { roughness: 0.82 });
  // o braço do arco: da ponta de cima, pela barriga (em +x), até a ponta de baixo, com as pontas viradas para fora
  const pontos: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, y = alto * (1 - 2 * t), s = Math.sin(Math.PI * t);
    const torto = nos ? 0.012 * Math.sin(t * 23) : 0;
    pontos.push([curva * s - 0.03 * (1 - s) ** 3 + torto, y, nos ? 0.01 * Math.cos(t * 17) : 0]);
  }
  galho(k, pontos, 0.014 + 0.002 * k.n, madeira);
  const pontaDeCima = pontos[0], pontaDeBaixo = pontos[12];
  if (pontaDeCima && pontaDeBaixo) {
    const reta = k.cil(0.0032, pontaDeBaixo[1], pontaDeCima[1], k.mat(0xe5e1d8), (pontaDeCima[0] + pontaDeBaixo[0]) / 2);
    reta.name = CORDA_EM_REPOUSO;
  }
  // o punho amarrado no meio da barriga
  amarras(k, -0.05, 0.05, 0.02, k.mat(nos ? 0x6a3a2a : 0xc9b07a, { roughness: 0.9 }), 6, curva);
  if (nos) {
    const musgo = k.mat(0x5b6b34, { roughness: 1 });
    for (const t of [0.18, 0.31, 0.66, 0.8]) {
      const i = Math.round(t * 12), p = pontos[i];
      if (!p) continue;
      k.bola(0.02, madeira, p[0] + 0.006, p[1], p[2], 0).scale.set(1, 0.7, 1);
      k.bola(0.013, musgo, p[0] + 0.012, p[1] + 0.012, p[2] + 0.008, 0);
    }
  }
  if (k.n >= 2) k.bola(0.016, k.brilho(), curva + 0.02, 0, 0.018);
}

export const ARMAS_DOS_DESENHOS: Readonly<Record<string, Construtor>> = {
  // a espada curta: lâmina em losango, a guarda reta com as pontas caídas e o pomo em roda
  espada_curta: (k) => {
    k.cabo(-0.1, 0.03, 0.017);
    pomo(k, -0.115, true);
    k.caixa(0.17, 0.018, 0.022, k.aco(), 0, 0.04);
    for (const s of [-1, 1]) k.bola(0.012, k.aco(), s * 0.088, 0.035, 0, 1).scale.y = 1.4;
    laminaEmLosango(k, 0.05, 0.42, 0.056);
  },
  // a adaga do saque: a lâmina larga e curta, a guarda arredondada e o pomo em bola
  'fixo-adaga': (k) => {
    k.cabo(-0.085, 0.025, 0.017);
    pomo(k, -0.105, false);
    const guarda = k.cil(0.02, 0.025, 0.045, k.aco(), 0, 0, 0.026);
    guarda.scale.set(2.4, 1, 1);
    laminaEmLosango(k, 0.045, 0.25, 0.062);
  },
  // o arco simples: madeira clara, uma curva só, o punho amarrado de barbante
  arco_simples: (k) => { arcoDeMadeira(k, 0.4, 0.12, MADEIRA_CLARA, false); },
  // o arco de madeira antiga: o galho nodoso, avermelhado, com musgo nos nós
  'fixo-arco_de_madeira_antiga': (k) => { arcoDeMadeira(k, 0.41, 0.13, MADEIRA_VELHA, true); },
  // o cajado de aprendiz: dois galhos torcidos um no outro, a ponta enrolada em gancho, a pena e as contas pendentes
  cajado_aprendiz: (k) => {
    const madeira = k.mat(0x6e4a30, { roughness: 0.85 });
    for (const fase of [0, Math.PI]) {
      const fio: [number, number, number][] = [];
      for (let i = 0; i <= 16; i++) {
        const y = -0.35 + i * 0.058, a = fase + i * 0.9;
        fio.push([Math.cos(a) * 0.011, y, Math.sin(a) * 0.011]);
      }
      galho(k, fio, 0.012, madeira);
    }
    // o gancho do alto: a espiral que se fecha para dentro
    const gancho: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const a = i * 0.42, r = 0.075 * (1 - i / 22);
      gancho.push([r * Math.sin(a), 0.65 - r * Math.cos(a), 0]);
    }
    galho(k, [[0, 0.55, 0], ...gancho], 0.013, madeira);
    amarras(k, 0.36, 0.42, 0.02, k.mat(COURO, { roughness: 0.9 }), 3);
    // a pena e a conta pendurada no barbante
    k.cil(0.0015, 0.28, 0.39, k.mat(0xcbb193), 0.03);
    const pena = k.perfil([[0.03, 0.28], [0.045, 0.24], [0.04, 0.17], [0.03, 0.15], [0.022, 0.2]], 0.004, k.mat(0xd8cdb8, { roughness: 0.9 }));
    pena.rotation.y = 0.5;
    k.bola(0.008, k.n >= 2 ? k.brilho() : k.mat(0x9a7a3e), 0.03, 0.29, 0, 1);
  },
  // o lamento: o cetro de prata lavrada, o bulbo com a lágrima de cristal e o véu negro caindo em volta
  lamento: (k) => {
    const prata = k.mat(0x9aa0a6, { metalness: 0.85, roughness: 0.35 });
    k.cil(0.016, -0.32, 0.5, prata);
    for (const y of [-0.3, -0.05, 0.2, 0.42]) k.cil(0.024, y - 0.012, y + 0.012, k.enfeite());
    k.cabo(-0.12, 0.05, 0.019, 0x2a2224);
    // o bulbo em gaiola: os arcos de prata em volta da lágrima
    for (let i = 0; i < 4; i++) {
      const arco = k.curva(0.07, Math.PI, 0.006, prata, 0, 0.6, Math.PI / 2);
      arco.rotation.y = i * Math.PI / 4;
    }
    const lagrima = k.bola(0.032, k.brilho(0xcfe6ff, 0.3 + 0.1 * k.n), 0, 0.59, 0, 2);
    lagrima.scale.y = 1.4;
    k.add(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 6), prata), 0, 0.7);
    for (const s of [-1, 1]) k.cil(0.003, 0.7, 0.73, prata, 0, 0).rotation.z = s * Math.PI / 2;
    // o véu: a renda escura e transparente que cai do bulbo
    const veu = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.3, 18, 6, true), k.mat(0x2b2a30, { transparent: true, opacity: 0.4, side: THREE.DoubleSide, roughness: 1, depthWrite: false }));
    const p = veu.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)), baixo = 0.5 - p.getY(i) / 0.3;
      const dobra = 1 + 0.12 * Math.sin(a * 7) * baixo;
      p.setXYZ(i, p.getX(i) * dobra, p.getY(i), p.getZ(i) * dobra);
    }
    veu.geometry.computeVertexNormals();
    k.add(veu, 0, 0.45);
  },
  // a colheita: a lâmina de foice em meia-lua na ponta da vara, o feixe de trigo amarrado e as fitas
  colheita: (k) => {
    k.cil(0.017, -0.35, 0.62, k.mat(0x5e4630, { roughness: 0.82 }));
    amarras(k, -0.02, 0.06, 0.021, k.mat(0x7a2a22, { roughness: 0.9 }), 4);
    amarras(k, 0.5, 0.58, 0.021, k.mat(COURO, { roughness: 0.9 }), 3);
    k.cil(0.024, 0.58, 0.64, k.enfeite());
    // a meia-lua: sai do alto da vara para trás e se curva para baixo, o fio por dentro
    k.perfil([[0.01, 0.6], [-0.07, 0.68], [-0.19, 0.7], [-0.3, 0.64], [-0.37, 0.52], [-0.38, 0.4], [-0.34, 0.46],
      [-0.27, 0.56], [-0.17, 0.61], [-0.07, 0.6], [0.01, 0.56]], 0.012, k.aco());
    // o feixe de trigo amarrado na vara: as hastes quase paralelas e as espigas no alto
    const trigo = k.mat(0xc9a55a, { roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.06, x = 0.03 + (i % 2) * 0.008, z = (i - 2.5) * 0.007;
      const haste = k.cil(0.0028, 0, 0.26, trigo, 0, 0);
      haste.geometry.translate(0, 0.13, 0);
      haste.position.set(x, 0.42, z);
      haste.rotation.z = -0.12 + a;
      const espiga = k.bola(0.011, trigo, x + Math.sin(0.12 - a) * 0.27, 0.42 + Math.cos(0.12 - a) * 0.27, z, 0);
      espiga.scale.set(0.6, 2, 0.6);
    }
    amarras(k, 0.47, 0.5, 0.03, k.mat(0x7a2a22, { roughness: 0.9 }), 1, 0.01);
  },
  // o escudo de tábuas: as tábuas de alturas desiguais, as duas cintas de ferro rebitadas e a ponta em escudo
  'fixo-escudo_madeira': (k) => {
    const larg = 0.18, curvatura = (x: number) => 0.05 * (1 - (x / larg) ** 2);
    const fundo = (x: number) => -0.27 + 0.2 * (Math.abs(x) / larg) ** 1.7;
    const tabuas = 5;
    for (let i = 0; i < tabuas; i++) {
      const x0 = -larg + (2 * larg * i) / tabuas + 0.002, x1 = -larg + (2 * larg * (i + 1)) / tabuas - 0.002;
      const topo = 0.2 + (i % 2 ? 0.012 : -0.006) + (i === 3 ? 0.02 : 0);
      const contorno: P[] = [[x0, fundo(x0)], [(x0 + x1) / 2, fundo((x0 + x1) / 2) - 0.004], [x1, fundo(x1)], [x1, topo], [x0, topo - 0.01]];
      const tabua = k.perfil(contorno, 0.026, k.mat(i % 2 ? 0x7a5a3a : 0x6e5034, { roughness: 0.95 }));
      const p = tabua.geometry.getAttribute('position');
      for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + curvatura(p.getX(j)));
      tabua.geometry.computeVertexNormals();
    }
    const ferro = k.mat(0x6a6460, { metalness: 0.5, roughness: 0.6 });
    for (const y of [0.12, -0.09]) {
      const cinta = new THREE.Mesh(new THREE.BoxGeometry(2 * larg + 0.01, 0.03, 0.008, 16, 1, 1), ferro);
      const p = cinta.geometry.getAttribute('position');
      for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + curvatura(p.getX(j)) + 0.017);
      cinta.geometry.computeVertexNormals();
      k.add(cinta, 0, y);
      for (const x of [-0.15, -0.05, 0.05, 0.15]) k.bola(0.007, ferro, x, y, curvatura(x) + 0.023, 0);
    }
    if (k.n >= 2) k.bola(0.02, k.brilho(), 0, 0.015, curvatura(0) + 0.02);
  },
  // o machado orc: a lâmina grande e lascada de um lado, o esporão do outro, o cabo grosso todo amarrado
  'fixo-machado_orc': (k) => {
    k.cil(0.022, -0.14, 0.52, k.mat(0x5a3e28, { roughness: 0.88 }));
    amarras(k, -0.12, 0.04, 0.024, k.mat(COURO, { roughness: 0.9 }), 6);
    amarras(k, 0.33, 0.47, 0.025, k.mat(0x8a6a42, { roughness: 0.9 }), 4);
    const y = 0.4;
    k.perfil([[0.01, y - 0.06], [0.1, y - 0.13], [0.2, y - 0.17], [0.215, y - 0.05], [0.195, y + 0.02], [0.215, y + 0.1], [0.19, y + 0.14], [0.1, y + 0.1], [0.01, y + 0.05]], 0.022, k.aco(0x8a8478));
    k.perfil([[-0.01, y - 0.03], [-0.08, y - 0.06], [-0.12, y + 0.04], [-0.07, y + 0.03], [-0.01, y + 0.04]], 0.022, k.aco(0x8a8478));
    k.add(new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 5), k.aco()), 0, 0.55);
    if (k.n >= 2) k.bola(0.018, k.brilho(), 0.1, y, 0.016);
  },
};
