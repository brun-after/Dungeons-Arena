// 24/12/2026 (D-243): as vestes dos outros três humanoides de O Último Sino: a Oitava Bandeira (a armadura vazia que
// continuou a marchar), Neris (a barqueira do rio que o rei mandou apagar, com a proa do barco nas costas) e Vael'Thor
// (o Rei Esquecido, com os nomes dos soldados gravados na couraça e o sino partido por auréola).

import * as THREE from 'three';
import { mao } from '../skin-ceifador';
import { membros } from '../pecas-sombrias';
import { aceso, anel, caixa, chifre, comuns, esfera, liso, metal, pano, seg, sorteio, torno, V } from '../sombrio-base';
import { Corpo, noOsso, type Ossos, type PecaSombria } from './humanos-base';
import {
  bandeira, cinta, corrente, couraca, escalado, espaldeira, faldas, flamula, gravado, haste, LADOS, madeira, manga, mascaraMortuaria, metaisDoSino, pena, plumagem, ponta, por, sino, tomado, tunica, vara, veuLongo, type Extras,
} from './sino-pecas';

const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);

/** A Oitava Bandeira: ninguém dentro. O elmo vazio, as placas soltas sobre um pano escuro, as mãos de ferro, as sete
 * bandeiras mortas nas costas e a oitava, ainda inteira, na lança. */
export function oitavaBandeira(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), s = metaisDoSino();
  const extras: Extras = [];
  const placa = metal('#717d9e', 761, 0.9, 0.4), alma = aceso(0xe8b84a, 0.9), vazio = liso(0x08070a, 1);
  const trapo = tomado(pano('#7c1019', 763, { rasgo: 0.72 }), [14, 6, 12], 0.7, 764);

  // o vazio: nada entre as placas além do trapo da cintura e do fôlego pálido que sobe pela gola e pelos cotovelos
  extras.push(tunica(c, trapo, { topo: 0.6, barra: 0.12, roda: 0.56, folga: -0.03, dobras: 8, solto: 0.9 }));
  const folego = liso(0xe6d29a, 0.9);
  folego.transparent = true;
  folego.opacity = 0.3;
  folego.depthWrite = false;
  const sopro = (g: THREE.Object3D, n: number, raio: number, altura: number, y: number) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      g.add(por(escalado(torno([[0, -0.5], [1, -0.22], [0.5, 0.12], [0, 0.5]], folego, 7), raio * 0.4, altura * (0.7 + (i % 3) * 0.2), raio * 0.4), Math.sin(a) * raio * 0.6, y + altura * 0.3, Math.cos(a) * raio * 0.6, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25));
    }
  };
  noOsso(c, 'neck_01', extras, (g) => { sopro(g, 6, 0.1, 0.17, -0.02); });
  for (const l of LADOS) noOsso(c, `lowerarm_${l}`, extras, (g) => { sopro(g, 4, 0.05, 0.14, 0); });
  couraca(c, placa, s.ouro, extras, 1.05);
  faldas(c, placa, s.ouro, 4, extras);
  noOsso(c, 'spine_02', extras, (g) => {
    // o brasão no peito, com as oito estrelas
    g.add(por(escalado(sino(0.085, 0.15, s.ouro, s.bronze), 1, 1, 0.3), 0, 0.12, 0.208, -0.06), por(mesh(esfera(0.016, 10, 8), s.bronze), 0, 0.03, 0.222));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(por(mesh(esfera(0.008, 8, 6), s.ouro), Math.sin(a) * 0.125, 0.115 + Math.cos(a) * 0.125, 0.2 - Math.abs(Math.sin(a)) * 0.035));
    }
  });
  // o elmo sem rosto: a barbuta aberta em T, o vazio dentro e a crista de estandarte
  noOsso(c, 'Head', extras, (g) => {
    g.add(por(mesh(esfera(0.108, 18, 12), vazio), 0, 0.09, 0));
    g.add(por(escalado(torno([[0, 0.5], [0.06, 0.48], [0.115, 0.3], [0.132, 0], [0.13, -0.32], [0.146, -0.5]], placa, 40, Math.PI * 1.66, Math.PI * 0.17), 1.02, 0.36, 1.12), 0, 0.105, 0.004));
    const fronte = torno([[0, 0.5], [0.06, 0.48], [0.115, 0.3], [0.133, 0.06]], placa, 18, Math.PI * 0.36, -Math.PI * 0.18);
    g.add(por(escalado(fronte, 1.02, 0.36, 1.12), 0, 0.105, 0.005));
    g.add(por(caixa(0.017, 0.12, 0.014, s.ouro), 0, 0.09, 0.15, -0.06), por(caixa(0.15, 0.013, 0.014, s.ouro), 0, 0.142, 0.14, -0.1));
    for (const lado of [-1, 1]) {
      g.add(por(caixa(0.034, 0.008, 0.004, alma), lado * 0.036, 0.112, 0.112, 0, 0, lado * 0.2));
      for (let i = 0; i < 4; i++) g.add(por(pena(0.2 - i * 0.03, 0.032, 0.03, s.ouro), lado * (0.122 + i * 0.004), 0.12 - i * 0.026, -0.01 - i * 0.02, -0.75 - i * 0.14, 0, -lado * (0.32 + i * 0.12)));
    }
    g.add(vara(V(0, 0.27, -0.01), V(0, 0.36, -0.03), 0.013, 0.009, s.ouro));
    for (let i = 0; i < 6; i++) g.add(por(flamula(0.05, 0.34 + (i % 3) * 0.07, bandeira('#a3121f', 765, false, 0.7), { solto: 1.2, semente: i }), (i - 2.5) * 0.012, 0.36, -0.035 - i * 0.01, 0.75, 0, (i - 2.5) * 0.12));
  });
  for (const l of LADOS) espaldeira(c, l, placa, s.ouro, 4, 0.185, extras, (g, sx) => {
    g.add(por(escalado(torno([[0, 0.5], [0.4, 0.2], [1, -0.4], [0.9, -0.5]], s.ouro, 8), 0.022, 0.06, 0.022), sx * 0.04, 0.17, 0, 0, 0, -sx * 0.4));
  });
  const liga = { leve: placa, placa, junta: s.ouro, luva: [placa, placa] as const, borda: s.ouro };
  extras.push(...membros(c, 'maos', 4, liga), ...membros(c, 'pernas', 4, liga), ...membros(c, 'pes', 4, liga));
  for (const l of LADOS) mao(c, l, { osso: placa }, extras, 1.9, 1.12);

  // as sete bandeiras mortas: duas nos mastros quebrados e cinco caídas como capa
  const mortas = ['#1f4f9e', '#16704a', '#5b2a92', '#b57a12', '#0f6a80'];
  noOsso(c, 'spine_03', extras, (g) => {
    for (const [i, x, h, inc] of [[0, 0.13, 0.78, -0.24], [1, -0.14, 0.58, 0.32]] as const) {
      const mastro = new THREE.Group();
      mastro.add(vara(V(0, -0.32, 0), V(0, h, 0), 0.014, 0.012, s.couro), vara(V(-0.02, h - 0.05, 0), V(0.3, h - 0.02, 0), 0.009, 0.008, s.negro));
      mastro.add(por(mesh(new THREE.ConeGeometry(0.022, 0.09, 6), s.ouro), 0, h + 0.045, 0));
      const pan = flamula(0.29, 0.66 - i * 0.14, bandeira(mortas[i] ?? '#1f4f9e', 766 + i, true, 0.5), { solto: 1, semente: i, onda: 0.022 });
      mastro.add(por(pan, 0.15, h - 0.035, -0.004));
      g.add(por(mastro, x, 0.02, -0.19, -0.14, i ? Math.PI : 0, inc * (i ? -1 : 1)));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.36;
      const pan = flamula(0.17, 0.92 - Math.abs(i - 2) * 0.1 + (i % 2) * 0.12, bandeira(mortas[i] ?? '#1f4f9e', 770 + i, i % 2 === 0, 0.6), { solto: 0.85, semente: i + 3 });
      g.add(por(pan, Math.sin(a) * 0.235, 0.13, -Math.cos(a) * 0.17 - 0.015, 0.06, Math.PI - a, 0));
    }
    g.add(por(escalado(anel(0.2, 0.012, s.ouro, Math.PI), 1.1, 0.82, 1), 0, 0.13, -0.01, Math.PI / 2, 0, Math.PI));
  });
  // a oitava: a lança-estandarte
  haste(c, 'r', extras, (g) => {
    const l = new THREE.Group();
    l.add(vara(V(0, -0.78, 0), V(0, 1.3, 0), 0.016, 0.014, s.couro), por(escalado(torno([[0, -0.5], [0.5, -0.4], [1, -0.16], [0.36, 0.16], [0, 0.5]], s.negro, 4), 0.045, 0.32, 0.02), 0, 1.5, 0));
    for (const y of [-0.74, -0.14, 0.14, 1.28]) l.add(por(mesh(new THREE.TorusGeometry(0.019, 0.007, 5, 14), s.ouro), 0, y, 0, Math.PI / 2));
    l.add(por(sino(0.045, 0.075, s.bronze, s.ouro), 0, 1.31, 0), vara(V(0.03, 1.2, 0), V(-0.42, 1.2, 0), 0.011, 0.009, s.ouro));
    l.add(por(flamula(0.4, 0.98, bandeira('#850f1b', 775, true, 0.66), { solto: 0.8, onda: 0.026, semente: 5 }), -0.215, 1.19, 0));
    corrente(l, [V(-0.42, 1.2, 0), V(-0.2, 1.29, 0), V(0, 1.27, 0)], 0.026, s.ouro);
    g.add(l);
  });
  return { extras, tecido: trapo, esconder: 'Ranger|Regular|Superhero|Hair|Eyes|Hood' };
}

/** A proa de um barco a remo, de pé: a quilha atrás, as tábuas sobrepostas que se partem embaixo, as cavernas por dentro.
 * A origem fica no meio do casco; o oco olha para +z. */
function proa(g: THREE.Object3D, compr: number, boca: number, fundo: number, tabua: THREE.MeshStandardMaterial, reforco: THREE.Material): void {
  const r = sorteio(781);
  const secao = (t: number) => {
    // t = 0 embaixo (onde o casco se partiu), 1 na ponta da proa, que avança por cima da cabeça
    const largo = boca * Math.pow(1 - Math.pow(t, 2.4), 0.6), prof = fundo * (1 - 0.72 * Math.pow(t, 2.2));
    return { y: (t - 0.42) * compr, x: largo, z: prof, frente: 0.36 * fundo * Math.pow(t, 3) * 3.2 };
  };
  const ponto = (t: number, ang: number, fora = 0): THREE.Vector3 => {
    const q = secao(t);
    return V(Math.sin(ang) * (q.x + fora), q.y, -Math.cos(ang) * (q.z + fora) + q.frente);
  };
  const N = 6, passos = seg(12, 6);
  for (const lado of [-1, 1]) for (let i = 0; i < N; i++) {
    if (lado === 1 && i === 3) continue; // a tábua que falta
    const a0 = (i / N) * 1.5, a1 = ((i + 1.12) / N) * 1.5, inicio = 0.02 + r() * 0.24;
    const pos: number[] = [], uv: number[] = [], ind: number[] = [];
    for (let j = 0; j <= passos; j++) {
      const t = inicio + (0.995 - inicio) * (j / passos);
      const lasca = j === 0 ? (r() - 0.5) * 0.08 : 0;
      for (const [q, ang, fora] of [[0, a0, 0.014], [1, a1, 0]] as const) {
        const p = ponto(Math.max(0, t + (q ? lasca : -lasca)), lado * ang, fora);
        pos.push(p.x, p.y, p.z);
        uv.push((i + q) / N, t * 1.6);
      }
      if (j > 0) { const b = (j - 1) * 2; ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(ind);
    geo.computeVertexNormals();
    g.add(mesh(geo, tabua));
  }
  const tubo = (pts: THREE.Vector3[], raio: number, m: THREE.Material) => g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg(18, 8), raio, 6), m));
  tubo([0, 0.25, 0.5, 0.75, 0.92, 1].map((t) => ponto(t, 0, 0.018)), 0.021, reforco);
  for (const lado of [-1, 1]) tubo([0.1, 0.35, 0.6, 0.82, 0.95, 1].map((t) => ponto(t, lado * 1.5, 0.004)), 0.016, reforco);
  for (const t of [0.12, 0.34, 0.56, 0.75]) tubo([-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((a) => ponto(t, a, -0.012)), 0.013, reforco);
}

/** Neris, a Barqueira Seca: o chapéu de junco, o rosto enfaixado com os olhos da água que sumiu, o manto turquesa que a noite do leito foi tomando,
 * a proa coral do barco nas costas com a lanterna pendurada, e o remo rachado. */
export function neris(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), s = metaisDoSino();
  const extras: Extras = [];
  const agua = aceso(0x2fd4b8, 0.8), tabua = madeira('#7c1d17', 783), reforco = madeira('#17324a', 784), palha = madeira('#a87318', 785);
  const barro = tomado(pano('#0a6e76', 786, { rasgo: 0.86 }), [12, 20, 66], 0.62, 787, 170);
  const manto = tomado(pano('#08485e', 788, { rasgo: 0.7 }), [10, 18, 62], 0.5, 789, 140);
  const faixas = pano('#a9b4ae', 790, { aspereza: 0.95 });
  const corda = pano('#a8741c', 791, { aspereza: 0.95 });

  extras.push(tunica(c, barro, { roda: 0.74, dobras: 9, solto: 0.5 }));
  extras.push(tunica(c, manto, { topo: 1, barra: 0.42, roda: 0.8, folga: 0.03, arco: [Math.PI / 2 + 0.42, Math.PI * 2 - 0.84], dobras: 10, solto: 0.7 }));
  extras.push(cinta(c, corda, 0.67, 0.035, 0.03), cinta(c, corda, 0.64, 0.02, 0.034));
  for (const l of LADOS) extras.push(manga(c, l, barro, 0.115, 0.4));
  // o rosto enfaixado
  noOsso(c, 'Head', extras, (g) => {
    g.add(por(escalado(mesh(esfera(0.121, 22, 14), faixas), 0.98, 1.14, 1.08), 0, 0.085, 0.004));
    for (let i = 0; i < 6; i++) g.add(por(escalado(anel(0.121, 0.0075, faixas), 1, 1.1, 1.6), 0, 0.02 + i * 0.026, 0.006, Math.PI / 2 + (i % 2 ? 0.2 : -0.16), 0, i));
    g.add(por(caixa(0.115, 0.024, 0.02, k.fenda), 0, 0.098, 0.128));
    for (const lado of [-1, 1]) g.add(por(escalado(mesh(esfera(0.0115, 10, 8), agua), 1.5, 0.75, 0.6), lado * 0.034, 0.098, 0.139));
    for (const lado of [-1, 1]) g.add(por(flamula(0.036, 0.26, faixas, { solto: 0.9, semente: lado }), lado * 0.03, 0.04, -0.125, 0.15, 0, lado * 0.2));
    // o chapéu: um cone baixo de junco, com as varetas, a borda esfiapada e as contas penduradas
    const chapeu = new THREE.Group();
    chapeu.add(escalado(torno([[0, 0.5], [0.12, 0.38], [0.62, -0.18], [1, -0.5]], palha, 36), 0.275, 0.17, 0.275), por(mesh(new THREE.TorusGeometry(0.273, 0.0075, 5, seg(36)), corda), 0, -0.083, 0, Math.PI / 2), por(mesh(new THREE.TorusGeometry(0.16, 0.005, 5, seg(30)), corda), 0, -0.014, 0, Math.PI / 2));
    const r = sorteio(792);
    for (let i = 0; i < seg(34, 16); i++) {
      const a = (i / seg(34, 16)) * Math.PI * 2;
      const p = pena(0.05 + r() * 0.075, 0.016, 0.01, palha, 3);
      chapeu.add(por(p, Math.sin(a) * 0.268, -0.08, Math.cos(a) * 0.268, Math.cos(a) * 2.5, 0, -Math.sin(a) * 2.5));
    }
    for (const a of [-1.15, -0.8, 0.8, 1.15, 1.5]) {
      chapeu.add(por(caixa(0.003, 0.13, 0.003, corda), Math.sin(a) * 0.255, -0.15, Math.cos(a) * 0.255));
      for (const [y, m] of [[-0.14, s.osso], [-0.17, s.bronze], [-0.205, s.osso]] as const) chapeu.add(por(mesh(esfera(0.011, 8, 6), m), Math.sin(a) * 0.255, y, Math.cos(a) * 0.255));
    }
    g.add(por(chapeu, 0, 0.225, 0.012, 0.13));
  });
  // a proa nas costas, amarrada com corda no peito, e a lanterna que pende da ponta
  noOsso(c, 'spine_03', extras, (g) => {
    const barco = new THREE.Group();
    proa(barco, 1.62, 0.33, 0.26, tabua, reforco);
    barco.add(por(mesh(new THREE.TorusGeometry(0.032, 0.008, 5, 14), s.verdete), 0, 0.9, 0.235, 0, Math.PI / 2, 0));
    corrente(barco, [V(0, 0.87, 0.24), V(0.02, 0.78, 0.25), V(0, 0.7, 0.25)], 0.032, s.verdete);
    const lanterna = new THREE.Group();
    lanterna.add(por(mesh(new THREE.ConeGeometry(0.052, 0.045, 6), s.verdete), 0, 0.075, 0), por(mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.016, 6), s.verdete), 0, -0.056, 0), por(escalado(mesh(new THREE.OctahedronGeometry(0.03), agua), 0.8, 1.35, 0.8), 0, -0.002, 0));
    for (let i = 0; i < 6; i++) lanterna.add(por(caixa(0.0055, 0.11, 0.0055, s.verdete), Math.sin(i * 1.047) * 0.043, 0, Math.cos(i * 1.047) * 0.043));
    barco.add(por(lanterna, 0, 0.6, 0.25));
    g.add(por(barco, 0, 0.02, -0.2, 0.07, 0, -0.07));
    // as voltas de corda que seguram o casco
    for (const [alto, inclina] of [[0.05, 0.16], [0.0, 0.2], [-0.07, -0.12]] as const) {
      const volta = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return V(Math.sin(a) * 0.262, alto + Math.sin(a) * inclina, Math.cos(a) * 0.196 - 0.012);
      }), true);
      g.add(mesh(new THREE.TubeGeometry(volta, seg(48, 20), 0.0125, 7, true), corda));
    }
    // o ombro coberto de juncos secos
    const r = sorteio(793);
    for (let i = 0; i < 26; i++) {
      const lado = i % 2 ? 1 : -1, t = r();
      g.add(por(pena(0.2 + r() * 0.14, 0.026, 0.05, palha, 4), lado * (0.13 + t * 0.13), 0.15 - t * 0.06, (r() - 0.5) * 0.24, Math.PI - 0.3 + r() * 0.5, 0, lado * (0.4 + r() * 0.35)));
    }
  });
  // a rede com as boias, o gancho e as conchas no cinto
  noOsso(c, 'pelvis', extras, (g) => {
    for (let i = 0; i < 7; i++) {
      const a = 0.7 + i * 0.24;
      corrente(g, [V(Math.sin(a) * 0.225, 0.02, Math.cos(a) * 0.2), V(Math.sin(a + 0.12) * 0.26, -0.12, Math.cos(a + 0.12) * 0.24), V(Math.sin(a - 0.08) * 0.275, -0.28 - (i % 3) * 0.05, Math.cos(a - 0.08) * 0.25)], 0.036, corda);
      if (i % 2 === 0) g.add(por(escalado(mesh(esfera(0.026, 10, 8), tabua), 1, 1.3, 1), Math.sin(a) * 0.28, -0.3 - (i % 3) * 0.05, Math.cos(a) * 0.255));
    }
    g.add(ponta(0.15, 0.014, 2.4, s.verdete, -0.23, -0.08, 0.1, Math.PI, 0.6, 0));
  });
  // o remo
  haste(c, 'r', extras, (g) => {
    const l = new THREE.Group();
    l.add(vara(V(0, -0.78, 0), V(0, 0.92, 0), 0.019, 0.017, reforco), por(escalado(torno([[0, -0.5], [0.42, -0.42], [0.86, -0.1], [1, 0.3], [0.74, 0.46], [0.3, 0.5], [0, 0.5]], tabua, 14), 0.088, 0.56, 0.02), 0, 1.12, 0));
    l.add(por(caixa(0.007, 0.26, 0.046, k.fenda), 0.022, 1.28, 0, 0, 0, 0.08), por(mesh(new THREE.TorusGeometry(0.026, 0.009, 5, 14), s.verdete), 0, 0.86, 0, Math.PI / 2), por(mesh(new THREE.TorusGeometry(0.084, 0.007, 5, 20), s.verdete), 0, 1.02, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) l.add(por(mesh(new THREE.TorusGeometry(0.021, 0.006, 5, 12), corda), 0, -0.08 + i * 0.024, 0, Math.PI / 2 + 0.12));
    l.children.at(-9)?.scale.setZ(0.3);
    for (let i = 0; i < 4; i++) l.add(por(flamula(0.024, 0.2 + i * 0.05, faixas, { solto: 1.1, semente: i }), 0.014 * (i - 1.5), 0.84, 0.018, 0, i * 0.7, 0));
    g.add(l);
  });
  return { extras, tecido: pano('#0c5560', 794, { aspereza: 0.95 }), esconder: 'Hair|Hood|Pauldron|Eyes|Superhero|Belt|Body|Legs|Feet' };
}

/** Vael'Thor, o Rei Esquecido: a armadura negra com os nomes acesos nas chapas, o elmo-máscara liso sob a coroa de cacos
 * de sino, o lábio do sino partido por auréola, a capa real rasgada e o montante com os oito nomes. */
export function vaelThor(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), k = comuns(), s = metaisDoSino();
  const extras: Extras = [];
  const LUZ = 0xf09a2c;
  const placa = metal('#1c1a2c', 801, 0.9, 0.4), nomes = gravado(placa, LUZ, 0.95, 802, 14, [2, 1]);
  const bronzeGravado = gravado(s.bronze, LUZ, 0.8, 803, 6, [6, 1]), luz = aceso(LUZ, 1);
  const rubro = tomado(pano('#7e0a1b', 804, { rasgo: 0.84 }), [22, 4, 14], 0.55, 805, 120), pelo = liso(0xd9d6d2, 1);

  // por baixo da armadura, a veste longa; por cima, o tabardo com o brasão
  extras.push(tunica(c, tomado(pano('#3a0a1c', 806, { rasgo: 0.86 }), [8, 4, 12], 0.5, 807), { topo: 0.9, barra: 0.04, roda: 0.66, arco: [Math.PI / 2 + 0.62, Math.PI * 2 - 1.24], dobras: 9, solto: 0.4 }));
  noOsso(c, 'pelvis', extras, (g) => { g.add(por(flamula(0.27, 0.62, bandeira('#6e0915', 808, true, 0.82), { solto: 0.5, onda: 0.014, semente: 8 }), 0, 0.05, 0.225, -0.16)); });
  couraca(c, nomes, s.ouro, extras, 1.12);
  faldas(c, placa, s.ouro, 4, extras);
  extras.push(cinta(c, s.ouro, 0.655, 0.035, 0.04));
  noOsso(c, 'spine_02', extras, (g) => {
    g.add(por(escalado(mesh(new THREE.OctahedronGeometry(0.036), luz), 1, 1.35, 0.5), 0, 0.13, 0.232), por(mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 24), s.ouro), 0, 0.13, 0.228));
    for (const lado of [-1, 1]) for (let i = 0; i < 3; i++) g.add(por(pena(0.13 - i * 0.02, 0.026, -0.03, s.ouro, 4), lado * 0.056, 0.13 - i * 0.018, 0.222, 0.05, lado * 0.5, -lado * (1.15 + i * 0.36)));
  });
  // a capa real: o pano rasgado até o chão e a gola de pele
  extras.push(tunica(c, rubro, { topo: 0.985, barra: -0.02, roda: 1.12, folga: 0.055, arco: [Math.PI / 2 + 0.95, Math.PI * 2 - 1.9], dobras: 12, dobra: 0.1, solto: 0.9, fundo: 1.05 }));
  noOsso(c, 'spine_03', extras, (g) => {
    // a gola de arminho: branca, com as pontas negras
    plumagem(g, { camadas: 5, n: 40, rx: 0.268, rz: 0.19, y: 0.1, subir: 0.115, compr: 0.13, largura: 0.05, cair: 0.55, mats: [pelo, pelo, pelo, pelo, s.negro], semente: 809, z: -0.015, afinar: 0.26 });
    for (const lado of [-1, 1]) g.add(por(escalado(sino(0.045, 0.07, bronzeGravado, s.ouro), 1, 1, 1), lado * 0.15, 0.05, 0.235));
    corrente(g, [V(-0.15, 0.09, 0.235), V(-0.07, 0.035, 0.262), V(0.07, 0.035, 0.262), V(0.15, 0.09, 0.235)], 0.036, s.ouro);
    corrente(g, [V(-0.15, 0.09, 0.235), V(-0.08, -0.02, 0.262), V(0.08, -0.02, 0.262), V(0.15, 0.09, 0.235)], 0.036, s.ouro);
    // a auréola: o lábio do sino partido, com um pedaço a menos e a trinca acesa
    const aureola = new THREE.Group();
    const labio = torno([[0.8, 0.5], [0.86, 0.1], [1, -0.4], [0.985, -0.5], [0.86, -0.42], [0.76, 0.12], [0.75, 0.5], [0.8, 0.5]], bronzeGravado, 56, Math.PI * 1.62, Math.PI * 0.2);
    aureola.add(escalado(labio, 0.43, 0.13, 0.43));
    for (const [raio, y] of [[0.43, -0.052], [0.352, 0.062]] as const) aureola.add(por(mesh(new THREE.TorusGeometry(raio, 0.008, 6, seg(56), Math.PI * 1.62), s.ouro), 0, y, 0, -Math.PI / 2, 0, -Math.PI * 1.32));
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.27 + i * 0.147);
      aureola.add(por(escalado(torno([[0, -0.5], [1, -0.3], [0.4, 0.1], [0, 0.5]], s.bronze, 4), 0.026, 0.12 + (i % 2) * 0.07, 0.012), Math.sin(a) * 0.49, 0, Math.cos(a) * 0.49, Math.PI / 2, 0, -a));
    }
    g.add(por(aureola, 0, 0.36, -0.24, Math.PI / 2 + 0.08, 0, 0));
  });
  // o elmo: a máscara lisa, sem rosto, com a fenda única, e a coroa de cacos
  noOsso(c, 'Head', extras, (g) => {
    g.add(por(escalado(torno([[0, 0.5], [0.075, 0.46], [0.119, 0.28], [0.13, 0], [0.124, -0.3], [0.104, -0.5]], placa, 40, Math.PI * 1.46, Math.PI * 0.27), 1.04, 0.33, 1.14), 0, 0.105, 0));
    g.add(por(escalado(mesh(esfera(0.11, 16, 12), k.fenda), 1, 1.15, 1), 0, 0.095, 0), por(mascaraMortuaria(s.ouro, 0.12), 0, 0.09, 0.022));
    for (const lado of [-1, 1]) g.add(por(caixa(0.034, 0.008, 0.008, luz), lado * 0.043, 0.113, 0.146, 0, lado * 0.3, lado * 0.12), por(caixa(0.0045, 0.055, 0.004, k.fenda), lado * 0.047, 0.066, 0.15, 0.1, 0, 0));
    g.add(por(escalado(anel(0.132, 0.013, s.ouro), 1.02, 1.12, 1.3), 0, 0.19, 0.002, Math.PI / 2 - 0.08));
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2, frente = Math.max(0, Math.cos(a));
      const h = 0.13 + 0.12 * frente + (i % 3) * 0.028;
      const caco = torno([[0.06, -0.5], [0.052, 0.1], [0.05, 0.5]], i % 4 === 2 ? s.ouro : s.bronze, 5, 0.72 - (i % 2) * 0.14, -0.36);
      const geo = caco.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0; j < geo.count; j++) if (geo.getY(j) > 0.3) geo.setX(j, geo.getX(j) * 0.12 + (i % 2 ? 0.012 : -0.01));
      caco.geometry.computeVertexNormals();
      g.add(por(escalado(caco, 1, h, 1), Math.sin(a) * 0.082, 0.19 + h * 0.46, Math.cos(a) * 0.094 + 0.004, Math.cos(a) * 0.12, a, -Math.sin(a) * 0.12));
    }
    g.add(por(escalado(mesh(new THREE.OctahedronGeometry(0.021), luz), 1, 1.6, 0.6), 0, 0.2, 0.156));
  });
  for (const l of LADOS) {
    espaldeira(c, l, placa, s.ouro, 5, 0.215, extras, (g, sx) => {
      for (let i = 0; i < 3; i++) g.add(por(chifre(0.2 - i * 0.03, 0.03, 0.55, s.bronze, 7), sx * (0.0 + i * 0.05), 0.16 - i * 0.035, 0, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0));
      g.add(por(sino(0.034, 0.055, s.bronze, s.ouro), sx * 0.2, -0.13, 0.04));
    });
  }
  const liga = { leve: placa, placa, junta: s.ouro, luva: [placa, placa] as const, borda: s.ouro };
  extras.push(...membros(c, 'maos', 4, { ...liga, placa: nomes }), ...membros(c, 'pernas', 4, liga), ...membros(c, 'pes', 4, liga));
  for (const l of LADOS) mao(c, l, { osso: placa }, extras, 2, 1.1);
  extras.push(veuLongo(c, pano('#5c0a1a', 810, { rasgo: 0.8 }), 0.2, 1.0, 0.3));
  // o montante, com a ponta no chão
  haste(c, 'r', extras, (g) => {
    const e = new THREE.Group();
    const lamina = torno([[0, -0.5], [0.42, -0.45], [0.8, -0.32], [0.86, 0.2], [1, 0.46], [0.7, 0.5]], gravado(metal('#8790a8', 811, 0.95, 0.3), LUZ, 1.1, 812, 16, [2, 1]), 4);
    e.add(por(escalado(lamina, 0.088, 0.98, 0.021), 0, -0.6, 0), vara(V(0, -0.1, 0), V(0, 0.25, 0), 0.019, 0.017, s.couro));
    e.add(por(caixa(0.36, 0.034, 0.045, s.ouro), 0, -0.1, 0), por(escalado(sino(0.05, 0.08, s.bronze, s.ouro), 1, 1, 1), 0, 0.3, 0, Math.PI), por(escalado(mesh(new THREE.OctahedronGeometry(0.03), luz), 1, 1.3, 0.8), 0, -0.1, 0.022));
    for (const lado of [-1, 1]) e.add(por(chifre(0.12, 0.022, 1.1, s.ouro, 7), lado * 0.17, -0.1, 0, Math.PI, lado * Math.PI / 2, 0));
    for (let i = 0; i < 6; i++) e.add(por(mesh(new THREE.TorusGeometry(0.02, 0.0045, 5, 12), s.ouro), 0, -0.05 + i * 0.05, 0, Math.PI / 2));
    g.add(por(e, -0.06, 0.12, 0.02, 0.04, 0, -0.05));
  });
  return { extras, tecido: pano('#1a1526', 813, { aspereza: 0.9 }), calca: pano('#120e2c', 814, { aspereza: 0.8 }), esconder: 'Hood|Hair|Eyes|Pauldron|Regular|Superhero' };
}
