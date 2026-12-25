// 25/12/2026 (D-245): as cinco criaturas comuns de O Último Sino que não têm corpo de gente, no estilo dos guardiões
// (sino-feras.ts): o Raspa-tinta, o Estalador de bronze, a Mariposa do velório, o Relicário errante e o Agulhão de vidro.
// O Ceifa-luz, que tem corpo de gente, fica em sino-ceifaluz.ts. Uma cor forte por criatura e a origem no chão. Elas
// chegam em bando: cada pivô sai com poucas malhas e, ao vivo, com menos segmentos (elenco-vivo.ts).

import * as THREE from 'three';
import { Escultura } from '../druida/escultura';
import { aceso, anel, aoLongo, caixa, chifre, esfera, liso, metal, pano, seg, sorteio, torno, V } from '../sombrio-base';
import { animarQuadrupede, arco, ciclo, pivo, raizDe, suave, type EstadoFera, type Fera } from './kit';
import { aoRedor, couroVivo, ehGolpe, fundirPorPivo, LADOS, mesh, perna } from './sino-feras-base';
import { asaPintada, bicoDePena, caveira, facetado, folha, laminaDaAsa, mostrador, ossoLongo, ponteiro } from './sino-miudezas';
import { chifreDeLado, corrente, escalado, gravado, mascaraMortuaria, metaisDoSino, pena, pergaminho, pluma, por, rachado, sino, vara, vela } from './sino-pecas';

const { PI } = Math;

/** Uma perna de bicho rasteiro: a coxa sai do tronco e, quando há, a ponta dobra no joelho. */
interface Pata { coxa: THREE.Group; ponta?: THREE.Group; lado: number; i: number }
/** Os passos de quem tem muitas pernas: os grupos se alternam, a que avança sobe. As da frente ajudam no golpe. */
function passos(patas: readonly Pata[], estado: EstadoFera, f: number, amplo = 0.35): void {
  const andando = estado === 'andar' || estado === 'correr';
  const b = ehGolpe(estado) ? arco(f, 0.4) : estado === 'conjurar' ? suave(f * 2) : 0;
  for (const p of patas) {
    const fase = (p.i + (p.lado > 0 ? 1 : 0)) * PI, vel = estado === 'correr' ? 2 : 1;
    const v = andando ? ciclo(f * vel, fase) : 0, sobe = andando ? Math.max(0, Math.cos(f * vel * PI * 2 + fase)) : 0;
    const morta = estado === 'morte' ? suave(f) : 0;
    p.coxa.rotation.set(amplo * v - (p.i === 0 ? 0.35 * b : -0.12 * b), 0, p.lado * (0.2 * sobe + 0.5 * morta + (estado === 'parado' ? 0.015 * ciclo(f, p.i) : 0)));
    p.ponta?.rotation.set(0, 0, p.lado * (0.12 * sobe - 0.9 * morta));
  }
}

/** Raspa-tinta: o bicho de arquivo do tamanho de um cão. O casco azul de tinta com os nomes que ele comeu ainda acesos, as
 * páginas arrancadas entre as placas, o focinho e as pernas em bico de pena, as antenas de pena de escrever. */
export function raspaTinta(): Fera {
  const { grupo, raiz } = raizDe();
  const LUZ = 0x8f7bff, ALTURA = 0.42;
  const casca = gravado(metal('#1a24a8', 901, 0.6, 0.42), LUZ, 1.5, 902, 8, [1, 1]), ouro = metal('#e6a628', 903, 0.6, 0.42), ferro = metal('#2a2c78', 909, 0.55, 0.42);
  const papel = pergaminho(904, 12, 5), tinta = liso(0x100a4a, 0.12, 0.25), luz = aceso(0x6f4dff, 1.5), lacre = liso(0xb3122e, 0.35, 0.05);
  const tronco = pivo('tronco', raiz);
  const r = sorteio(905);

  const placa = (pai: THREE.Object3D, z: number, y: number, rx: number, ry: number, inclina: number, compr = 0.24) => {
    const abre = PI * 1.16, g = new THREE.Group();
    g.add(por(escalado(torno([[0.8, 0.62], [0.95, 0.3], [1, -0.1], [1.05, -0.44], [0.9, -0.52]], casca, 26, abre, PI - abre / 2), rx, compr, ry), 0, 0, 0, PI / 2));
    g.add(por(escalado(anel(1.045, 0.05, ouro, abre), rx, ry, 0.3), 0, 0, -compr * 0.45, 0, 0, PI / 2 - abre / 2));
    pai.add(por(g, 0, y, z, inclina));
  };
  const secoes = [[0.3, 0.03, 0.27, 0.25, 0.3], [0.15, 0.075, 0.325, 0.3, 0.14], [-0.01, 0.1, 0.345, 0.33, 0], [-0.17, 0.09, 0.325, 0.31, -0.16], [-0.32, 0.045, 0.28, 0.27, -0.32]] as const;
  for (const [z, y, rx, ry, a] of secoes) placa(tronco, z, y, rx, ry, a);
  // o ventre inchado de tinta, com a luz dos nomes por baixo
  tronco.add(por(escalado(mesh(esfera(0.3, 20, 12), rachado(metal('#0d0a44', 906, 0.1, 0.3), LUZ, 1.6, 907, 11)), 0.92, 0.72, 1.35), 0, 0.0, -0.04));
  // as páginas que ficaram presas entre as placas e a gola de papel rasgado
  for (const [z, y, rx, , a] of secoes) for (const l of LADOS) {
    tronco.add(por(folha(0.17 + r() * 0.05, 0.2 + r() * 0.1, 1.1, papel), l * rx * 0.92, y - 0.03, z - 0.1, -0.35 + a, l * PI / 2, l * -(0.75 + r() * 0.3)));
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * PI * 1.25;
    tronco.add(por(folha(0.15, 0.17 + r() * 0.08, 0.9, papel), Math.sin(a) * 0.2, 0.02 + Math.cos(a) * 0.19, 0.36, 0.55 * Math.cos(a), 0, -a));
  }
  for (const l of LADOS) {
    const tira = por(folha(0.13, 0.36, 0.5, papel), l * 0.36, 0.06, l * 0.05, PI, 0, l * 0.12);
    tronco.add(tira, por(escalado(torno([[0, 0.5], [0.8, 0.4], [1, 0], [0.9, -0.5]], lacre, 12), 0.045, 0.03, 0.045), l * 0.385, 0.03, l * 0.05, 0, 0, l * -PI / 2));
  }

  const cauda = pivo('cauda', tronco, 0, -0.02, -0.42);
  placa(cauda, -0.03, 0, 0.215, 0.215, -0.5, 0.2);
  placa(cauda, -0.13, -0.075, 0.15, 0.15, -0.7, 0.17);
  for (const l of [-1, 0, 1]) cauda.add(por(chifre(0.52, 0.014, 0.9, ouro, 9), l * 0.05, -0.09, -0.18, -1.95, 0, l * -0.4));

  const cabeca = pivo('cabeca', tronco, 0, -0.02, 0.4);
  cabeca.add(por(escalado(mesh(esfera(0.17, 20, 14), ferro), 1.05, 0.9, 1), 0, -0.01, 0.02));
  // a testa em viseira: a placa que desce até a raiz do bico, com a beira de ouro
  placa(cabeca, 0.05, 0.0, 0.2, 0.19, 0.55, 0.26);
  cabeca.add(por(bicoDePena(0.5, 0.27, ouro), 0, 0.02, 0.1, 2.05), por(escalado(torno([[0, 0.5], [0.35, 0.1], [1, -0.28], [0.7, -0.45], [0, -0.5]], tinta, 10), 0.03, 0.1, 0.03), 0, -0.27, 0.55));
  for (const l of LADOS) {
    for (const [x, y, z, t] of [[0.075, 0.045, 0.165, 0.03], [0.118, 0.0, 0.15, 0.022], [0.128, 0.055, 0.12, 0.016], [0.05, -0.005, 0.185, 0.014]] as const) cabeca.add(por(mesh(esfera(t, 10, 8), luz), l * x, y, z));
    cabeca.add(por(chifre(0.36, 0.036, 1.5, ferro, 9), l * 0.13, -0.09, 0.08, 1.7, 0, l * -0.62));
  }
  const antenas = LADOS.map((l) => {
    const a = pivo(`antena${l > 0 ? 'd' : 'e'}`, cabeca, l * 0.07, 0.13, 0.04);
    a.add(por(pena(0.8, 0.085, 0.42, pluma('#aab6f0', 908)), 0, 0, 0, -0.95, 0, l * -0.45), por(pena(0.5, 0.06, 0.2, pluma('#3a45c8', 910)), l * 0.02, 0, -0.02, -1.15, 0, l * -0.85));
    return a;
  });

  const patas: Pata[] = [];
  for (const [i, z] of [0.24, 0, -0.24].entries()) for (const l of LADOS) {
    const coxa = pivo(`pata${String(i)}${l > 0 ? 'd' : 'e'}`, tronco, l * 0.22, -0.04, z), abre = (1 - i) * 0.12;
    const joelho = V(l * 0.24, 0.13, abre), pe = V(l * 0.36, -0.2, abre * 1.6);
    coxa.add(vara(V(0, 0, 0), joelho, 0.046, 0.03, ferro, 7), por(mesh(esfera(0.038, 8, 6), ferro), joelho.x, joelho.y, joelho.z), vara(joelho, pe, 0.026, 0.034, ferro, 7), por(chifre(0.13, 0.016, 0.5, ferro, 5), joelho.x, joelho.y, joelho.z, -0.4, 0, l * -0.9));
    coxa.add(por(bicoDePena(0.24, 0.12, ouro), pe.x, pe.y + 0.02, pe.z, PI, l * 0.6, l * -0.18));
    patas.push({ coxa, lado: l, i });
  }

  fundirPorPivo(grupo);
  const animar = (estado: EstadoFera, f: number) => {
    const b = ehGolpe(estado) ? arco(f, 0.35) : 0, u = estado === 'conjurar' ? suave(f * 2.5) : 0, m = estado === 'morte' ? suave(f) : 0;
    const anda = estado === 'andar' || estado === 'correr';
    raiz.position.set(0, ALTURA + (anda ? 0.02 * Math.abs(ciclo(f * 2)) : 0.008 * ciclo(f)) * (1 - m) + 0.02 * m + 0.25 * Math.sin(m * PI), 0.16 * b);
    raiz.rotation.set(0, 0, PI * 0.94 * m);
    tronco.rotation.set(-0.3 * b - 0.42 * u + 0.02 * ciclo(f), anda ? 0.05 * ciclo(f) : 0, 0);
    cabeca.rotation.set(0.75 * b - 0.35 * Math.sin(Math.min(1, f * 3) * PI) * (b ? 1 : 0) - 0.3 * u, estado === 'parado' ? 0.2 * ciclo(f, 0.5) : 0, 0);
    cauda.rotation.set(0.35 * (b + u) + 0.06 * ciclo(f, 1), (anda ? 0.2 : 0.08) * ciclo(f, 1.2), 0);
    for (const [k, a] of antenas.entries()) a.rotation.set(-0.12 * ciclo(f, k * 1.7) + 0.5 * b - 0.4 * u, 0, (k ? -1 : 1) * 0.08 * ciclo(f, 0.8 + k));
    passos(patas, estado, f);
  };
  animar('parado', 0);
  return { grupo, animar };
}

/** Estalador de bronze: o javali que nasceu das ferragens do portão. O couro vermelhão, as chapas rebitadas no lombo, os
 * espetos da grade por crina, a aldrava na testa, a argola no focinho e as dobradiças nos joelhos e nos cascos. */
export function estaladorDeBronze(): Fera {
  const { grupo, raiz } = raizDe();
  const s = metaisDoSino();
  const COURO = 0xa3200f, DOBRA = 0x4a0713, CERDA = 0x1c0714, LUZ = 0xffa02e, ALTURA = 0.6;
  const couro = couroVivo(0xff6a1f, 2.1, 911, 520, 0.6), bronze = metal('#bb7d1e', 912, 0.92, 0.44), luz = aceso(LUZ, 1.4);
  const chapa = gravado(metal('#8f5a12', 914, 0.9, 0.5), 0xff7a1e, 1.1, 913, 6, [1, 1]), osso = metal('#e2d6bd', 915, 0.02, 0.7);
  const apoio = pivo('apoio', raiz, 0, ALTURA, 0), tronco = pivo('tronco', apoio);

  const corpo = new Escultura();
  corpo.perfil(COURO, [[-0.62, -0.04, 0, 0], [-0.53, -0.01, 0.19, 0.2], [-0.28, 0.02, 0.27, 0.27], [0.02, 0.08, 0.31, 0.34], [0.26, 0.12, 0.31, 0.36], [0.44, 0.08, 0.24, 0.28], [0.53, 0.05, 0, 0]]);
  for (const l of LADOS) {
    corpo.volume(COURO, l * 0.22, 0.06, 0.26, 0.15, 0.27, 0.2);
    corpo.volume(COURO, l * 0.17, 0, -0.36, 0.14, 0.22, 0.2);
    for (let i = 0; i < 4; i++) aoRedor(corpo, DOBRA, 0.08 - i * 0.12, [0.07 - i * 0.02, 0.305 - i * 0.012, 0.325 - i * 0.02], l * 1.15, l * 2.3, 0.03);
    for (let i = 0; i < 9; i++) corpo.arco(CERDA, [l * 0.05, 0.4 - i * 0.03, 0.38 - i * 0.1], [l * 0.1, 0.62 - i * 0.045, 0.3 - i * 0.1], [l * (0.13 + (i % 2) * 0.05), 0.68 - i * 0.055, 0.1 - i * 0.1], 0.042, 0.024, 0, 0.7);
  }
  corpo.montar(tronco).material = couro;
  // as chapas do portão no lombo, uma por cima da outra, com os rebites, e os espetos da grade na espinha
  const abre = PI * 0.98;
  for (const [z, y, rx, ry, a] of [[0.27, 0.12, 0.36, 0.41, 0.1], [0.06, 0.09, 0.35, 0.385, -0.06], [-0.15, 0.05, 0.32, 0.345, -0.14], [-0.34, 0.02, 0.27, 0.29, -0.2]] as const) {
    const g = new THREE.Group();
    g.add(por(escalado(torno([[0.95, 0.5], [1, 0.42], [1, -0.4], [1.05, -0.5]], chapa, 26, abre, PI - abre / 2), rx, 0.23, ry), 0, 0, 0, PI / 2));
    for (const [rr, zz] of [[1.03, -0.105], [1.0, 0.1]] as const) g.add(por(escalado(anel(rr, 0.045, bronze, abre), rx, ry, 0.35), 0, 0, zz, 0, 0, PI / 2 - abre / 2));
    for (let i = 0; i < 7; i++) {
      const t = (i / 6 - 0.5) * abre * 0.88;
      g.add(por(mesh(esfera(0.02, 7, 5), s.negro), Math.sin(t) * rx * 1.01, Math.cos(t) * ry * 1.01, 0.06));
    }
    tronco.add(por(g, 0, y, z, a));
  }
  for (let i = 0; i < 6; i++) {
    const h = 0.4 - Math.abs(i - 1) * 0.045;
    tronco.add(por(escalado(torno([[0.35, -0.5], [0.35, 0.05], [1, 0.12], [0.55, 0.3], [0, 0.5]], s.negro, 4), 0.055, h, 0.055), 0, 0.6 - Math.max(0, i - 1) * 0.06, 0.3 - i * 0.135, -0.5));
  }

  const pescoco = pivo('pescoco', tronco, 0, 0.08, 0.4), cabeca = pivo('cabeca', pescoco, 0, -0.03, 0.07);
  const cima = new Escultura();
  cima.perfil(COURO, [[-0.14, 0.05, 0.19, 0.22], [0.04, 0.07, 0.215, 0.2], [0.2, 0.02, 0.16, 0.15], [0.38, -0.05, 0.115, 0.105], [0.5, -0.07, 0.12, 0.105], [0.53, -0.07, 0, 0]]);
  for (const l of LADOS) {
    cima.arco(DOBRA, [l * 0.13, 0.2, -0.02], [l * 0.24, 0.32, -0.06], [l * 0.3, 0.3, -0.2], 0.075, 0.022, 0, 0.6);
    cima.arco(DOBRA, [l * 0.07, 0.16, 0.24], [l * 0.16, 0.17, 0.17], [l * 0.21, 0.1, 0.06], 0.035, 0.03, 0.3, 0.4);
    cima.volume(CERDA, l * 0.045, -0.06, 0.525, 0.026, 0.03, 0.012);
  }
  cima.montar(cabeca).material = couro;
  // a aldrava: o espelho de bronze na testa e a argola que bate no focinho
  cabeca.add(por(escalado(torno([[0, 0.5], [0.5, 0.42], [0.86, 0.1], [1, -0.5]], chapa, 20), 0.1, 0.08, 0.14), 0, 0.205, 0.14, 0.62));
  cabeca.add(por(escalado(anel(0.075, 0.014, bronze), 1, 1.2, 1), 0, 0.205, 0.25, 0.75 - PI / 2), por(mesh(esfera(0.026, 9, 7), bronze), 0, 0.255, 0.18));
  for (const l of LADOS) {
    cabeca.add(por(escalado(mesh(esfera(0.042, 10, 8), s.negro), 1.2, 0.75, 0.7), l * 0.145, 0.11, 0.17, 0, l * 0.6, l * 0.4), por(escalado(mesh(esfera(0.024, 9, 7), luz), 1.3, 0.55, 0.8), l * 0.158, 0.108, 0.19, 0, l * 0.6, l * 0.4));
    cabeca.add(chifreDeLado(0.46, 0.05, 1.8, bronze, l, 0.085, -0.1, 0.36, 0.05), chifreDeLado(0.27, 0.032, 1.7, osso, l, 0.1, -0.08, 0.22, 0.3));
  }
  const argola = pivo('argola', cabeca, 0, -0.1, 0.52);
  argola.add(por(anel(0.095, 0.017, bronze), 0, -0.085, 0.01), por(mesh(esfera(0.03, 9, 7), bronze), 0, -0.185, 0.01));
  const mandibula = pivo('mandibula', cabeca, 0, -0.07, 0.06);
  const baixo = new Escultura();
  baixo.perfil(DOBRA, [[-0.1, -0.03, 0.13, 0.09], [0.12, -0.08, 0.13, 0.065], [0.34, -0.085, 0.085, 0.045], [0.4, -0.08, 0, 0]]);
  baixo.montar(mandibula).material = couro;
  for (const l of LADOS) for (let i = 0; i < 5; i++) mandibula.add(por(mesh(new THREE.ConeGeometry(0.014, 0.06 + (i % 2) * 0.02, 5), osso), l * (0.105 - i * 0.009), -0.015 - i * 0.005, 0.12 + i * 0.055, 0.1, 0, l * -0.15));

  // as pernas: a dobradiça no joelho, com a folha rebitada na canela, outra no tornozelo e o casco fendido de ferro
  const pernas = ([[-0.21, -0.03, 0.27, 0], [0.21, -0.03, 0.27, PI], [-0.17, -0.05, -0.36, PI], [0.17, -0.05, -0.36, 0]] as const).map(([x, y, z, fase], i) => {
    const frente = z > 0, l = Math.sign(x), jy = -0.25;
    const p = perna(tronco, i, [x, y, z], [l * 0.02, jy, frente ? 0.03 : -0.04], fase, (e) => {
      e.arco(COURO, [0, 0.12, 0], [l * 0.05, -0.08, frente ? 0.02 : 0.05], [l * 0.02, jy, frente ? 0.03 : -0.04], 0.12, 0.125, 0.55, 0.8);
    }, (e) => {
      e.arco(COURO, [0, 0.02, 0], [0, -0.12, 0.01], [0, -0.25, 0.02], 0.062, 0.068, 0.8, 1);
    }, couro);
    p.canela.add(por(escalado(torno([[0, 0.5], [0.8, 0.47], [1, 0.4], [1, -0.4], [0.8, -0.47], [0, -0.5]], bronze, 12), 0.056, 0.2, 0.056), 0, 0, 0.02, 0, 0, PI / 2));
    p.canela.add(caixa(0.075, 0.17, 0.02, bronze, 0, -0.11, 0.085), por(mesh(esfera(0.015, 6, 5), s.negro), 0, -0.08, 0.097), por(mesh(esfera(0.015, 6, 5), s.negro), 0, -0.15, 0.097));
    p.canela.add(por(escalado(torno([[0, 0.5], [1, 0.45], [1, -0.45], [0, -0.5]], bronze, 10), 0.042, 0.19, 0.042), 0, -0.215, 0.03, 0, 0, PI / 2));
    for (const d of [-1, 1]) p.canela.add(por(escalado(torno([[0, 0.5], [0.55, 0.5], [0.8, 0], [1.05, -0.5], [0, -0.5]], s.negro, 9), 0.062, 0.12, 0.1), d * 0.045, -0.29, 0.05, -0.12, d * 0.18));
    return p;
  });
  const rabo = pivo('rabo', tronco, 0, 0.05, -0.58);
  corrente(rabo, [V(0, 0, 0), V(0, 0.16, 0.02), V(0, 0.32, 0)], 0.075, bronze);
  rabo.add(por(sino(0.06, 0.1, bronze, s.negro), 0, 0.38, 0, PI));

  fundirPorPivo(grupo);
  const animar = (estado: EstadoFera, f: number) => {
    animarQuadrupede({ raiz, apoio, tronco, pescoco, cabeca, mandibula, rabo, pernas, altura: ALTURA }, estado, f, { passo: 0.5, bote: 0.42 });
    const anda = estado === 'andar' || estado === 'correr';
    if (estado !== 'golpe' && estado !== 'golpe2' && estado !== 'golpe3') mandibula.rotation.x += 0.2;
    argola.rotation.set(anda ? 0.5 * ciclo(f * 2, 0.6) : ehGolpe(estado) ? -1.5 * arco(f, 0.5) : 0.1 * ciclo(f), 0, 0);
    if (ehGolpe(estado)) cabeca.rotation.x = 0.35 * suave(f / 0.35) - 0.8 * arco(Math.max(0, (f - 0.3) / 0.7), 0.35);
    if (estado === 'morte') raiz.position.y = 0.24 * suave(f);
  };
  animar('parado', 0);
  return { grupo, animar };
}

/** Mariposa do velório: a máscara de quem morreu no lugar do rosto, a gola de luto, as asas magenta com os olhos que choram
 * letras, as caudas rasgadas e, nas patas, o papel com as últimas palavras. */
export function mariposaDoVelorio(): Fera {
  const { grupo, raiz } = raizDe();
  const LUZ = 0xff8df0, ALTURA = 0.92, POSE = 0.3;
  const s = metaisDoSino();
  const pelo = couroVivo(0xff3fc8, 0.7, 921, 0, 0.5), osso = metal('#cfc2d6', 922, 0.02, 0.66), luz = aceso(LUZ, 1.5), escuro = liso(0x0b0212, 1), barbas = liso(0x9a1c86, 0.7);
  const PELO = 0x4a0c58, CLARO = 0x8c1a7e, FUNDO = 0x1a0428;
  const corpo = pivo('corpo', raiz);

  const torax = new Escultura();
  torax.volume(PELO, 0, 0.02, 0, 0.15, 0.19, 0.14);
  const r = sorteio(923);
  // a gola: três voltas de mechas, a de fora mais clara
  for (let k = 0; k < 3; k++) for (let i = 0; i < 17; i++) {
    const a = ((i + k * 0.5) / 17) * PI * 2, R = 0.1 + k * 0.035, h = 0.13 + r() * 0.09;
    torax.arco(k === 2 ? CLARO : k ? PELO : FUNDO, [Math.sin(a) * R * 0.7, 0.18 - k * 0.05, Math.cos(a) * R * 0.7], [Math.sin(a) * (R + 0.07), 0.19 - k * 0.05, Math.cos(a) * (R + 0.07)], [Math.sin(a) * (R + 0.1), 0.17 - k * 0.05 - h, Math.cos(a) * (R + 0.1)], 0.026, 0.016, 0, 0.6);
  }
  torax.montar(corpo).material = pelo;

  const abdome = pivo('abdome', corpo, 0, -0.1, 0);
  const barriga = new Escultura();
  for (let i = 0; i < 7; i++) {
    const t = i / 6, raio = 0.125 * (1 - t * 0.72);
    barriga.volume(i % 2 ? FUNDO : CLARO, 0, -0.06 - i * 0.075, -0.02 - t * t * 0.1, raio, 0.06, raio);
  }
  barriga.montar(abdome).material = pelo;
  // a mortalha que ela arrasta: três tiras de renda preta, rasgadas na barra
  const luto = pano('#16031f', 927, { rasgo: 0.62 });
  for (const [x, h, giro] of [[0, 0.95, 0], [-0.13, 0.72, 0.16], [0.13, 0.8, -0.13]] as const) abdome.add(por(folha(0.24, h, 0.5, luto), x, 0.06, -0.1, PI, 0, giro));

  const cabeca = pivo('cabeca', corpo, 0, 0.25, 0.05);
  cabeca.add(por(mesh(esfera(0.115, 14, 10), escuro), 0, 0.02, -0.01), por(mascaraMortuaria(osso, 0.125), 0, 0.01, 0.015));
  // a boca aberta no último suspiro
  cabeca.add(por(escalado(mesh(esfera(0.02, 10, 7), escuro), 0.9, 1.5, 0.5), 0, -0.062, 0.142));
  for (const l of LADOS) {
    cabeca.add(por(escalado(mesh(esfera(0.034, 11, 8), escuro), 1.15, 0.95, 0.5), l * 0.047, 0.036, 0.126, 0, 0, l * -0.25));
    // as lágrimas acesas que escorrem da máscara
    cabeca.add(por(caixa(0.008, 0.11, 0.006, luz), l * 0.05, -0.045, 0.133, 0.16, 0, l * -0.06), por(caixa(0.005, 0.06, 0.006, luz), l * 0.034, -0.02, 0.143, 0.1));
    // as antenas em pente: a haste curva e as barbas que afinam até a ponta
    const curva = new THREE.QuadraticBezierCurve3(V(l * 0.05, 0.11, 0.02), V(l * 0.1, 0.38, 0.06), V(l * 0.4, 0.46, 0.02));
    cabeca.add(mesh(new THREE.TubeGeometry(curva, seg(12, 6), 0.008, 4, false), barbas));
    for (let i = 1; i < 12; i++) for (const d of [-1, 1]) {
      const p = curva.getPoint(i / 12), t = curva.getTangent(i / 12), n = V(-t.y, t.x, 0).multiplyScalar(d * 0.085 * Math.sin((i / 12) * PI * 0.85 + 0.3));
      cabeca.add(vara(p, p.clone().add(n).addScaledVector(t, 0.05), 0.006, 0.0025, barbas, 4));
    }
  }

  const asas = ([['frente', 0.1, 0.02, 1.02, 0.86, 0.32], ['tras', -0.02, -0.03, 0.78, 1.12, -0.72]] as const).flatMap(([nome, y, z, larg, alt, sobe]) => LADOS.map((l) => {
    const a = pivo(`asa_${nome}${l > 0 ? 'd' : 'e'}`, corpo, l * 0.06, y, z);
    a.add(laminaDaAsa(larg, alt, l, asaPintada(nome === 'tras', 925), nome === 'tras' ? 0.84 : 0.18));
    return { pivo: a, lado: l, tras: nome === 'tras', sobe };
  }));

  // as pernas finas e o papel que elas seguram
  for (const l of LADOS) for (let i = 0; i < 3; i++) {
    const joelho = V(l * (0.13 + i * 0.02), -0.03 - i * 0.07, 0.17 - i * 0.03), pe = V(l * (0.05 + i * 0.04), -0.17 - i * 0.12, 0.25 - i * 0.06);
    corpo.add(vara(V(l * 0.06, 0.02 - i * 0.04, 0.1), joelho, 0.012, 0.01, s.negro, 5), vara(joelho, pe, 0.01, 0.005, s.negro, 5));
  }
  const carta = pivo('carta', corpo, 0, -0.15, 0.25);
  const papel = pergaminho(926, 9, 1);
  carta.add(por(folha(0.17, 0.46, 0.55, papel), 0, 0.02, 0, PI), por(escalado(torno([[0, 0.5], [1, 0.48], [1, -0.48], [0, -0.5]], papel, 10), 0.022, 0.2, 0.022), 0, 0.02, 0, 0, 0, PI / 2));

  fundirPorPivo(grupo);
  const animar = (estado: EstadoFera, f: number) => {
    const b = ehGolpe(estado) ? arco(f, 0.4) : 0, u = estado === 'conjurar' ? suave(f * 2.5) : 0, m = estado === 'morte' ? suave(f) : 0;
    const anda = estado === 'andar' || estado === 'correr', vel = estado === 'parado' ? 2 : 3;
    const bate = ciclo(f * vel) * (1 - m), sobe = 0.035 * ciclo(f * vel, -1.2) * (1 - m);
    raiz.position.set(0, ALTURA * (1 - m) + 0.1 * m + sobe + 0.1 * u, 0.22 * b);
    raiz.rotation.set(0, 0, 0);
    corpo.rotation.set(POSE + (anda ? 0.22 : 0) + 0.25 * b - 0.35 * u - (PI / 2 + POSE) * m, 0.5 * m, 0);
    abdome.rotation.set(-0.12 + 0.1 * ciclo(f * vel, 0.8) + 0.5 * b, 0, 0);
    cabeca.rotation.set(-POSE * 0.5 - 0.2 * u, estado === 'parado' ? 0.15 * ciclo(f) : 0, 0);
    carta.rotation.set(-POSE - (anda ? 0.45 : 0) + 0.12 * ciclo(f * vel, 1) + 1.1 * b, 0, 0.06 * ciclo(f));
    for (const a of asas) {
      const abre = (a.tras ? 0.12 : 0.18) + (a.tras ? 0.24 : 0.36) * bate * (a.tras ? 0.9 : 1) - 1.05 * b + 0.3 * u;
      a.pivo.rotation.set(0, a.lado * -(abre * (1 - m)) - a.lado * 0.05 * m, a.lado * (a.sobe * (a.tras ? 0.25 : 0.5) + 0.12 * bate - 0.35 * m));
    }
  };
  animar('parado', 0);
  return { grupo, animar };
}

/** Relicário errante: a urna de esmalte esmeralda com os sete soldados nos nichos, a tampa em sino que eles empurram por
 * dentro, as velas do velório escorrendo e as pernas feitas dos fêmures deles. */
export function relicarioErrante(): Fera {
  const { grupo, raiz } = raizDe();
  const LUZ = 0x5dff9e, ALTURA = 0.72;
  const esmalte = gravado(metal('#06593a', 931, 0.55, 0.38), LUZ, 1.1, 932, 10, [2, 1]), ouro = metal('#b98524', 933, 0.95, 0.42);
  const osso = metal('#a59a74', 934, 0.02, 0.8), escuro = liso(0x030c08, 1), luz = aceso(0x12c866, 0.9), cera = liso(0x9db48c, 0.45), ferro = metal('#3c4a50', 935, 0.88, 0.46);
  const corpo = pivo('corpo', raiz);

  const bojo: readonly (readonly [number, number])[] = [[0, -0.5], [0.16, -0.49], [0.3, -0.42], [0.36, -0.36], [0.62, -0.2], [0.86, 0.02], [0.96, 0.2], [0.94, 0.34], [0.84, 0.44], [0.88, 0.5], [0.76, 0.5], [0.7, 0.4]];
  const R = 0.4, H = 0.66;
  corpo.add(escalado(torno(bojo, esmalte, 36), R, H, R));
  for (const [rr, y, t] of [[0.375, -0.36, 0.05], [0.88, 0.45, 0.05], [0.9, 0.05, 0.028]] as const) corpo.add(por(escalado(anel(rr, t, ouro), R, R, R), 0, H * y, 0, PI / 2));
  corpo.add(por(escalado(torno([[0, 0.5], [1, 0.3], [0.7, -0.1], [0.16, -0.5]], ouro, 14), 0.1, 0.12, 0.1), 0, -H * 0.55, 0));
  // a luz que vaza entre a urna e a tampa
  corpo.add(por(escalado(torno([[0, 0.5], [0.8, 0.5], [0.8, -0.5]], luz, 24), R * 0.92, 0.05, R * 0.92), 0, H * 0.5, 0));
  // os sete nichos: o arco de ouro, o escuro e o soldado dentro
  for (let i = 0; i < 7; i++) {
    const n = new THREE.Group(), a = (i / 7) * PI * 2;
    n.add(por(escalado(mesh(esfera(0.1, 12, 8), escuro), 1.0, 1.35, 0.35), 0, -0.01, 0.005), por(caveira(0.075, osso, escuro, luz), 0, 0.0, 0.03, (i % 3) * 0.12 - 0.1, 0, ((i * 5) % 7) * 0.05 - 0.15));
    // o chapéu de ferro que cada um ainda usa
    n.add(por(escalado(torno([[0, 0.5], [0.5, 0.42], [0.72, 0], [0.76, -0.3], [1.15, -0.5]], ferro, 12), 0.084, 0.07, 0.084), 0, 0.092, 0.022, -0.1, 0, ((i * 5) % 7) * 0.05 - 0.15));
    n.add(por(escalado(anel(0.1, 0.016, ouro, PI), 1, 1.45, 1), 0, 0.02, 0.03), vara(V(-0.1, 0.03, 0.022), V(-0.085, -0.13, 0.01), 0.014, 0.014, ouro, 5), vara(V(0.1, 0.03, 0.022), V(0.085, -0.13, 0.01), 0.014, 0.014, ouro, 5));
    const eixo = new THREE.Group();
    eixo.add(por(n, 0, H * 0.22, R * 0.93, -0.1));
    eixo.rotation.y = a;
    corpo.add(eixo);
  }

  // a tampa: a cúpula de sino, a flecha de ouro, as velas e as mãos que saem por baixo dela
  const tampa = pivo('tampa', corpo, 0, H * 0.52, -R * 0.8);
  const t = new THREE.Group();
  t.position.set(0, 0.045, R * 0.8);
  tampa.add(t);
  t.add(por(escalado(torno([[0, 0.5], [0.12, 0.47], [0.3, 0.32], [0.52, 0.08], [0.84, -0.26], [0.99, -0.42], [1, -0.5], [0.9, -0.5]], esmalte, 32), R * 0.98, 0.3, R * 0.98), 0, 0.15, 0));
  for (const [rr, y] of [[0.98, 0.012], [0.56, 0.17]] as const) t.add(por(escalado(anel(rr, 0.045, ouro), R, R, R * 0.8), 0, y, 0, PI / 2));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.52;
    t.add(vara(V(Math.sin(a) * R * 0.98, 0.02, Math.cos(a) * R * 0.98), V(Math.sin(a) * R * 0.5, 0.18, Math.cos(a) * R * 0.5), 0.014, 0.012, ouro, 5));
    if (i !== 2 && i !== 5) {
      const x = Math.sin(a + 0.5) * R * 0.86, z = Math.cos(a + 0.5) * R * 0.86, h = 0.1 + (i % 3) * 0.05;
      vela(t, x, 0.05, z, h, cera, luz);
      t.add(por(escalado(torno([[0, -0.5], [1, -0.2], [0.6, 0.12], [0, 0.5]], luz, 8), 0.022, 0.11, 0.022), x, 0.05 + h + 0.05, z));
    }
    t.add(por(escalado(torno([[0.5, 0.5], [1, 0.2], [0.55, -0.2], [0.8, -0.42], [0, -0.5]], cera, 7), 0.022, 0.12 + (i % 2) * 0.08, 0.018), Math.sin(a + 0.5) * R * 1.0, -0.02 - (i % 2) * 0.04, Math.cos(a + 0.5) * R * 1.0));
  }
  t.add(por(escalado(torno([[1, -0.5], [0.5, -0.36], [0.34, -0.1], [0.75, 0.02], [0.3, 0.1], [0.12, 0.3], [0, 0.5]], ouro, 10), 0.075, 0.34, 0.075), 0, 0.44, 0));
  for (const l of LADOS) for (let d = 0; d < 4; d++) {
    const x = l * (0.13 + d * 0.028), z = R * 0.84;
    tampa.add(vara(V(x, -0.01, z + R * 0.7), V(x, 0.03, z + R * 0.98 - d * 0.012), 0.009, 0.008, osso, 5), vara(V(x, 0.03, z + R * 0.98 - d * 0.012), V(x, -0.035, z + R * 1.06 - d * 0.012), 0.008, 0.005, osso, 5));
  }

  // seis pernas: o fêmur, a canela e o pé de osso, com a caneleira de quem ainda usa a armadura
  const patas: Pata[] = [];
  for (const [i, z] of [0.2, 0, -0.2].entries()) for (const l of LADOS) {
    const abre = (1 - i) * 0.17, coxa = pivo(`pata${String(i)}${l > 0 ? 'd' : 'e'}`, corpo, l * 0.14, -H * 0.4, z * 0.7);
    const joelho = V(l * 0.27, 0.15, abre);
    coxa.add(ossoLongo(V(0, 0, 0), joelho, 0.052, osso));
    const ponta = pivo(`ponta${String(i)}${l > 0 ? 'd' : 'e'}`, coxa, joelho.x, joelho.y, joelho.z), pe = V(l * 0.09, -0.56, abre * 0.35);
    ponta.add(ossoLongo(V(0, 0, 0), pe, 0.046, osso), ossoLongo(V(l * 0.045, -0.06, -0.04), V(pe.x + l * 0.015, pe.y + 0.06, pe.z - 0.04), 0.022, osso), por(mesh(esfera(0.066, 9, 6), i === 1 ? ferro : osso), 0, 0, 0.016));
    if (i === 1) { const cano = torno([[1, 0.5], [0.8, 0], [0.7, -0.5]], ferro, 10); ponta.add(por(escalado(cano, 0.078, 0.32, 0.078), pe.x * 0.45, pe.y * 0.45, pe.z * 0.45, 0, 0, l * 0.16)); }
    // o coturno de ferro, aberto na frente, com os dedos de osso para fora
    ponta.add(por(escalado(torno([[0, -0.5], [1, -0.5], [0.95, -0.1], [0.72, 0.15], [0.86, 0.5]], ferro, 10), 0.07, 0.15, 0.09), pe.x, pe.y + 0.02, pe.z + 0.01));
    for (const d of [-1, 0, 1]) ponta.add(vara(pe, V(pe.x + l * 0.03 + d * 0.055, pe.y - 0.045, pe.z + 0.18), 0.026, 0.012, osso, 5));
    patas.push({ coxa, ponta, lado: l, i });
  }

  fundirPorPivo(grupo);
  const animar = (estado: EstadoFera, f: number) => {
    const b = ehGolpe(estado) ? arco(f, 0.4) : 0, u = estado === 'conjurar' ? suave(f * 2.5) : 0, m = estado === 'morte' ? suave(f) : 0;
    const anda = estado === 'andar' || estado === 'correr';
    raiz.position.set(0, ALTURA * (1 - m) + 0.38 * m + (anda ? 0.025 * Math.abs(ciclo(f)) : 0.012 * ciclo(f)) * (1 - m) - 0.06 * b, 0.12 * b);
    raiz.rotation.set(0.18 * b - 0.15 * u, 0, 1.72 * m);
    corpo.rotation.set(anda ? 0.04 : 0, 0, anda ? 0.07 * ciclo(f) : 0.015 * ciclo(f));
    tampa.rotation.set(-0.1 - 0.05 * Math.max(0, ciclo(f * 2)) - 0.65 * b - 0.75 * u - 0.9 * m, 0, 0);
    passos(patas, estado, f, 0.3);
  };
  animar('parado', 0);
  return { grupo, animar };
}

/** Agulhão de vidro: o escorpião de vidro cobalto que cresceu em volta de um relógio parado. O mostrador nas costas, as
 * pernas e as pinças de ponteiro azulado e o ponteiro dos minutos por ferrão. */
export function agulhaoDeVidro(): Fera {
  const { grupo, raiz } = raizDe();
  const LUZ = 0x4fd2ff, ALTURA = 0.36;
  const vidro = rachado(metal('#08309c', 941, 0.5, 0.3), LUZ, 1.7, 942, 12), claro = rachado(metal('#0a66b4', 946, 0.45, 0.3), LUZ, 1.4, 947, 9), aco = metal('#6480c0', 943, 0.42, 0.8);
  const luz = aceso(0x1296f0, 1), azul = metal('#0c1a5c', 944, 0.95, 0.3);
  const tronco = pivo('tronco', raiz);

  // o corpo em gomos de vidro facetado, com as cintas de aço entre eles
  const gomo = (pai: THREE.Object3D, rx: number, ry: number, rz: number, x: number, y: number, z: number, m: THREE.Material = vidro, lados = 9) => {
    pai.add(por(facetado(escalado(mesh(new THREE.SphereGeometry(1, lados, 6), m), rx, ry, rz)), x, y, z));
  };
  // o tronco é uma pedra só, lapidada: a mesa, a coroa e o pavilhão, comprida como um caixão
  const pedra = (pai: THREE.Object3D, rx: number, ry: number, rz: number, y: number, z: number, m: THREE.Material, lados: number) => {
    pai.add(por(facetado(escalado(torno([[0, 0.42], [0.62, 0.5], [0.86, 0.3], [1, 0.02], [0.8, -0.28], [0.42, -0.48], [0, -0.5]], m, lados), rx, ry * 2, rz)), 0, y, z));
  };
  pedra(tronco, 0.36, 0.17, 0.4, 0.02, -0.06, vidro, 8);
  pedra(tronco, 0.27, 0.15, 0.2, 0.0, 0.33, claro, 7);
  pedra(tronco, 0.24, 0.14, 0.16, 0.03, -0.42, claro, 7);
  // a armação de aço que segura o vidro, como a de um relógio de viagem
  for (const [rr, z, y, ach] of [[0.285, 0.2, 0.015, 0.62], [0.27, -0.3, 0.03, 0.64]] as const) tronco.add(por(escalado(anel(rr, 0.022, aco), 1, ach, 1), 0, y, z));
  tronco.add(por(escalado(anel(0.375, 0.02, aco), 1, 1.12, 1), 0, 0.025, -0.06, PI / 2));
  // o relógio parado nas costas: o aro, o mostrador e os ponteiros presos na hora da última badalada
  const relogio = new THREE.Group();
  relogio.add(escalado(torno([[0, 0.5], [0.93, 0.5], [1, 0.2], [1.02, -0.5]], aco, 32), 0.27, 0.07, 0.27));
  relogio.add(por(mesh(new THREE.CircleGeometry(0.245, seg(32)), mostrador(945, '#8fbdea', '#07144e', LUZ)), 0, 0.037, 0, -PI / 2));
  relogio.add(por(anel(0.25, 0.017, aco), 0, 0.04, 0, PI / 2), por(mesh(esfera(0.024, 9, 6), azul), 0, 0.05, 0));
  tronco.add(por(relogio, 0, 0.2, -0.05, 0.16));
  const ponteiros = pivo('ponteiros', tronco, 0, 0.252, -0.042);
  ponteiros.add(por(ponteiro(0.22, 0.05, azul), 0, 0, 0, PI / 2, 0, 0.5), por(ponteiro(0.15, 0.06, azul), 0, 0.006, 0, PI / 2, 0, -1.9));
  // os olhos, as queixadas e os cacos que nasceram no lombo
  for (const l of LADOS) {
    for (const [x, y, z, t] of [[0.05, 0.095, 0.49, 0.02], [0.115, 0.08, 0.47, 0.016], [0.17, 0.055, 0.44, 0.012]] as const) tronco.add(por(mesh(esfera(t, 9, 7), luz), l * x, y, z));
    tronco.add(por(chifre(0.2, 0.034, 1.3, aco, 7), l * 0.075, -0.04, 0.48, 1.75, 0, l * -0.35));
    for (const [x, z, h] of [[0.27, 0.2, 0.17], [0.35, 0.02, 0.24], [0.35, -0.2, 0.21], [0.25, -0.38, 0.19]] as const) tronco.add(por(facetado(escalado(mesh(new THREE.OctahedronGeometry(1), claro), 0.045, h, 0.045)), l * x, 0.13, z, -0.35, 0, l * -0.8));
  }

  // as pinças: o braço de aço, a palma de vidro e os dois ponteiros curvos que se fecham como tesoura, erguidas na frente
  const bracos = LADOS.map((l) => {
    const braco = pivo(`braco${l > 0 ? 'd' : 'e'}`, tronco, l * 0.22, 0.02, 0.34);
    const cot = V(l * 0.27, 0.1, 0.06), pulso = V(l * 0.27, 0.12, 0.3);
    braco.add(vara(V(0, 0, 0), cot, 0.036, 0.03, aco, 7), vara(cot, pulso, 0.03, 0.045, aco, 7), por(mesh(esfera(0.045, 9, 7), azul), cot.x, cot.y, cot.z));
    const palma = pivo(`palma${l > 0 ? 'd' : 'e'}`, braco, pulso.x, pulso.y, pulso.z);
    palma.rotation.set(PI / 2 - 0.3, 0, l * 0.12);
    palma.add(por(facetado(escalado(torno([[0, -0.5], [0.6, -0.42], [1, -0.05], [0.9, 0.25], [0.55, 0.5], [0, 0.5]], vidro, 7), 0.115, 0.27, 0.09)), 0, 0.1, 0));
    palma.add(por(escalado(anel(0.075, 0.02, aco), 1, 0.75, 1), 0, -0.01, 0, PI / 2), por(chifre(0.4, 0.045, 1.0, aco, 9), l * 0.055, 0.2, 0, 0, l * -PI / 2, 0));
    const dedo = pivo(`dedo${l > 0 ? 'd' : 'e'}`, palma, l * -0.055, 0.2, 0);
    dedo.add(por(chifre(0.33, 0.035, 0.9, azul, 9), 0, 0, 0, 0, l * PI / 2, 0));
    return { braco, dedo, lado: l };
  });

  // a cauda: cinco gomos que sobem e se curvam por cima do corpo, e o ponteiro dos minutos na ponta
  const BASE = [-1.15, 0.5, 0.55, 0.6, 0.6, 0.62], BOTE = [0.95, 0.1, 0.05, 0, -0.2, -0.32];
  const cauda: THREE.Group[] = [];
  let pai: THREE.Object3D = tronco;
  for (let i = 0; i < 5; i++) {
    const g = pivo(`cauda${String(i)}`, pai, 0, i ? 0.2 - i * 0.008 : 0.04, i ? 0 : -0.52), w = 0.125 - i * 0.013;
    g.add(por(facetado(escalado(torno([[0, -0.5], [0.52, -0.42], [0.8, -0.1], [1, 0.22], [0.62, 0.42], [0, 0.5]], i % 2 ? claro : vidro, 6), w, 0.23, w)), 0, 0.1, 0));
    g.add(por(anel(w * 0.62, 0.02, aco), 0, 0.0, 0, PI / 2), por(chifre(0.13, 0.02, 0.6, aco, 5), 0, 0.14, -w * 0.8, -1.1));
    cauda.push(g);
    pai = g;
  }
  const ferrao = pivo('ferrao', pai, 0, 0.16, 0);
  gomo(ferrao, 0.08, 0.1, 0.08, 0, 0.07, 0, luz, 7);
  ferrao.add(por(ponteiro(0.7, 0.2, aco, 0.035), 0, 0.12, 0, 0, 0.9), por(anel(0.055, 0.018, aco), 0, 0.15, 0, PI / 2), por(mesh(esfera(0.02, 8, 6), luz), 0, 0.82, 0));
  cauda.push(ferrao);

  const patas: Pata[] = [];
  for (const [i, z] of [0.2, 0.04, -0.12, -0.28].entries()) for (const l of LADOS) {
    const abre = (1.5 - i) * 0.13, coxa = pivo(`pata${String(i)}${l > 0 ? 'd' : 'e'}`, tronco, l * 0.22, 0.0, z);
    const joelho = V(l * 0.27, 0.19, abre), d = V(l * 0.17, -0.55, abre * 0.6);
    coxa.add(vara(V(0, 0, 0), joelho, 0.024, 0.018, aco, 6), por(mesh(esfera(0.028, 8, 6), aco), joelho.x, joelho.y, joelho.z));
    coxa.add(aoLongo(ponteiro(d.length(), 0.13, aco, 0.028), joelho, joelho.clone().add(d), 0, V(l * 0.5, 0, 1)));
    patas.push({ coxa, lado: l, i });
  }

  fundirPorPivo(grupo);
  const animar = (estado: EstadoFera, f: number) => {
    const b = ehGolpe(estado) ? arco(f, 0.45) : 0, carga = ehGolpe(estado) ? Math.sin(Math.min(1, f / 0.3) * PI) * (f < 0.3 ? 1 : 0) : 0;
    const u = estado === 'conjurar' ? suave(f * 2.5) : 0, m = estado === 'morte' ? suave(f) : 0, anda = estado === 'andar' || estado === 'correr';
    raiz.position.set(0, ALTURA + (anda ? 0.015 * Math.abs(ciclo(f * 2)) : 0.008 * ciclo(f)) * (1 - m) - 0.2 * m, 0.14 * b);
    raiz.rotation.set(0, 0, 0);
    tronco.rotation.set(0.14 * b - 0.12 * u, 0, 0.16 * m);
    ponteiros.rotation.set(0.16, estado === 'parado' ? -0.06 * Math.round(3 * f) : -4 * (b + u), 0);
    for (const [i, g] of cauda.entries()) g.rotation.set((BASE[i] ?? 0) + (BOTE[i] ?? 0) * b - 0.14 * carga - (i ? 0.1 : 0) * u + 0.03 * ciclo(f, i * 0.5) * (1 - m) - (i ? 0.5 : 0.62) * m, 0, 0.05 * ciclo(f, i * 0.6) * (1 - m) + 0.42 * m);
    for (const { braco, dedo, lado } of bracos) {
      braco.rotation.set(-0.12 - 0.35 * u + 0.2 * m + 0.05 * ciclo(f, lado), lado * (0.05 - 0.3 * b), 0);
      dedo.rotation.set(0, 0, lado * (0.12 + 0.1 * ciclo(f, lado) + 0.4 * carga - 0.25 * b));
    }
    passos(patas, estado, f, 0.3);
    if (m) for (const p of patas) p.coxa.rotation.set(0.2 * m * (p.i - 1.5), 0, p.lado * 0.62 * m);
  };
  animar('parado', 0);
  return { grupo, animar };
}
