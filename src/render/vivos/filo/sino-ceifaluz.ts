// 25/12/2026 (D-245): o Ceifa-luz, a criatura comum de O Último Sino que tem corpo de gente: o coveiro de manto carmesim
// que escolta o cortejo com uma lanterna roubada, no estilo dos guardiões (sino-a.ts e sino-b.ts).

import * as THREE from 'three';
import { mao } from '../skin-ceifador';
import { aceso, anel, caixa, chifre, esfera, liso, metal, pano, seg, torno, V } from '../sombrio-base';
import { Corpo, noOsso, type Ossos, type PecaSombria } from './humanos-base';
import { mesh } from './sino-feras-base';
import { cinta, corrente, escalado, flamula, haste, LADOS, manga, metaisDoSino, por, sinal, tomado, tunica, vara, type Extras } from './sino-pecas';

const { PI } = Math;

/** A lâmina da foice, no plano xy: sai do cabo para -x, larga na raiz, e a ponta cai. `fio` é só a beira de corte. */
function laminaDaFoice(compr: number, largura: number, grosso: number, m: THREE.Material, fio = false): THREE.Mesh {
  const s = new THREE.Shape(), k = fio ? 0.8 : 0;
  s.moveTo(0.04, 0.5 - k * 0.62);
  s.quadraticCurveTo(-0.55, 0.72 - k * 0.92, -1, -1.15);
  s.quadraticCurveTo(-0.6, -0.12, 0.02, -0.5);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: seg(16, 7) });
  geo.translate(0, 0, -0.5);
  geo.scale(compr, largura, grosso);
  return mesh(geo, m);
}

/** A lanterna roubada (a origem na argola): o chapéu e o fundo de ouro, as quatro barras e o sol pequeno preso dentro. */
function lanterna(t: number, ouro: THREE.Material, luz: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(por(anel(0.026, 0.007, ouro), 0, -0.02, 0));
  g.add(por(escalado(torno([[0, 0.5], [0.24, 0.4], [0.34, 0.12], [1, -0.32], [0.96, -0.5]], ouro, 8), 0.092, 0.095, 0.092), 0, -0.085, 0));
  g.add(por(escalado(torno([[0.8, 0.5], [1, 0.2], [0.9, -0.2], [0.4, -0.5], [0, -0.5]], ouro, 8), 0.085, 0.045, 0.085), 0, -0.3, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    g.add(vara(V(Math.sin(a) * 0.074, -0.28, Math.cos(a) * 0.074), V(Math.sin(a) * 0.08, -0.12, Math.cos(a) * 0.08), 0.007, 0.007, ouro, 5));
  }
  g.add(por(mesh(esfera(0.052, 12, 9), luz), 0, -0.2, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    g.add(por(escalado(mesh(new THREE.OctahedronGeometry(1), luz), 0.01, 0.024, 0.01), Math.sin(a) * 0.066, -0.2 + Math.cos(a) * 0.066, 0, 0, 0, -a));
  }
  g.scale.setScalar(t);
  return g;
}

/** O Ceifa-luz: o capuz fundo sem rosto, o manto carmesim comido pela sombra, a foice de fio aceso, o cajado de coveiro que
 * nasce das costas e carrega a lanterna roubada na frente e, na cintura, as que ele já apagou. */
export function ceifaLuz(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), s = metaisDoSino(), extras: Extras = [];
  const luz = aceso(0xffa01e, 1.4), ouro = metal('#c08a26', 961, 0.95, 0.4), vazio = liso(0x070308, 1), osso = metal('#d9d2c4', 962, 0.02, 0.7);
  const manto = tomado(pano('#8a0b28', 963, { rasgo: 0.8 }), [20, 3, 16], 0.62, 964), capa = tomado(pano('#5a0620', 965, { rasgo: 0.7 }), [12, 2, 12], 0.7, 966);

  extras.push(tunica(c, manto, { roda: 0.72, dobras: 10, dobra: 0.09, solto: 0.7 }));
  extras.push(tunica(c, capa, { topo: 1, barra: 0.1, roda: 0.95, folga: 0.035, arco: [PI / 2 + 0.72, PI * 2 - 1.44], dobras: 12, dobra: 0.1, solto: 1 }));
  extras.push(tunica(c, capa, { topo: 0.64, barra: 0.2, roda: 0.8, folga: 0.02, arco: [PI / 2 - 0.26, 0.52], dobra: 0.02, colunas: 10, solto: 0.6 }));
  extras.push(cinta(c, s.negro, 0.665, 0.06, 0.022), cinta(c, s.ouro, 0.665, 0.014, 0.03));
  for (const l of LADOS) {
    extras.push(manga(c, l, manto, 0.15, 0.6));
    mao(c, l, { osso }, extras, 1.4, 1.06);
  }

  // a murça: a capa curta e rasgada por cima dos ombros, em duas camadas
  noOsso(c, 'spine_03', extras, (g) => {
    g.add(por(escalado(torno([[0.262, -0.5], [0.27, -0.3], [0.245, 0.05], [0.17, 0.36], [0.1, 0.5]], capa, 36), 1.08, 0.46, 0.92), 0, 0.0, 0.0));
    g.add(por(escalado(torno([[0.235, -0.5], [0.24, -0.25], [0.21, 0.1], [0.15, 0.4], [0.1, 0.5]], manto, 36), 1.12, 0.3, 0.96), 0, 0.09, 0.0));
    g.add(por(escalado(torno([[0, 0.5], [0.8, 0.3], [1, 0], [0.8, -0.3], [0, -0.5]], ouro, 14), 0.036, 0.022, 0.036), 0, 0.1, 0.2, 1.2));
  });

  // o capuz: a casca funda, a beira grossa, a ponta caída para trás e o escuro com os dois olhos
  noOsso(c, 'Head', extras, (g) => {
    const abre = PI * 1.44;
    const casca = torno([[0, 0.5], [0.075, 0.47], [0.126, 0.36], [0.15, 0.16], [0.156, -0.06], [0.16, -0.24], [0.2, -0.42], [0.255, -0.5]], manto, 34, abre, PI - abre / 2);
    const p = casca.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      // a beira avança por cima do rosto e o alto cai para trás
      const y = p.getY(i), z = p.getZ(i), alto = Math.max(0, y - 0.1);
      p.setZ(i, z * (z > 0 ? 1.5 : 1.08) + (z > -0.02 ? 0.05 : 0) - alto * alto * 0.35);
    }
    casca.geometry.computeVertexNormals();
    g.add(por(escalado(casca, 1, 0.47, 1.02), 0, 0.075, 0.005, 0.1));
    g.add(por(chifre(0.24, 0.075, 1.1, manto, 7), 0, 0.235, -0.07, -1.0));
    g.add(por(escalado(mesh(esfera(0.118, 16, 12), vazio), 1, 1.2, 1), 0, 0.085, 0.01));
    for (const lado of [-1, 1]) g.add(por(escalado(mesh(esfera(0.017, 10, 7), luz), 1.5, 0.65, 0.6), lado * 0.043, 0.105, 0.122, 0, 0, lado * 0.32));
    // a queixada de osso que aparece embaixo do escuro
    g.add(por(escalado(mesh(esfera(0.052, 12, 8), osso), 1.05, 0.62, 0.85), 0, -0.015, 0.095), por(caixa(0.06, 0.006, 0.01, vazio), 0, 0.0, 0.137));
  });
  // as ombreiras de tampa de lampião, com a pingadeira de ouro
  for (const l of LADOS) noOsso(c, `upperarm_${l}`, extras, (g) => {
    const sx = sinal(l);
    g.add(por(escalado(torno([[0, 0.5], [0.3, 0.42], [0.42, 0.16], [0.95, -0.28], [1, -0.5], [0.9, -0.46]], s.negro, 8), 0.155, 0.13, 0.155), sx * 0.02, 0.06, 0, 0, 0, -sx * 0.42));
    g.add(por(escalado(anel(1, 0.06, ouro), 0.152, 0.152, 0.152), sx * -0.005, 0.005, 0, PI / 2, -sx * 0.42));
  });

  // o cajado de coveiro: sai das costas, passa por cima do ombro esquerdo e segura a lanterna acesa na frente
  noOsso(c, 'spine_03', extras, (g) => {
    const cam = new THREE.CatmullRomCurve3([V(0.02, -0.34, -0.17), V(0.09, 0.05, -0.215), V(0.16, 0.42, -0.2), V(0.22, 0.66, -0.06), V(0.25, 0.68, 0.14), V(0.26, 0.55, 0.27), V(0.26, 0.5, 0.24)]);
    g.add(mesh(new THREE.TubeGeometry(cam, seg(30, 12), 0.0145, seg(7, 5), false), s.negro));
    for (const t of [0.12, 0.34, 0.6]) { const p = cam.getPointAt(t), q = cam.getPointAt(t + 0.03); g.add(vara(p, q, 0.022, 0.022, ouro, 8)); }
    const fim = V(0.26, 0.545, 0.268);
    corrente(g, [fim, V(0.26, 0.49, 0.27), V(0.26, 0.43, 0.27)], 0.034, ouro);
    g.add(por(lanterna(1.35, ouro, luz), 0.26, 0.42, 0.27));
  });
  // as lanternas que ele já apagou, penduradas na cintura
  noOsso(c, 'pelvis', extras, (g) => {
    for (const [x, z, t, y] of [[-0.19, 0.06, 0.62, 0.02], [-0.16, -0.13, 0.7, -0.03], [0.19, -0.07, 0.6, 0]] as const) {
      corrente(g, [V(x, 0.07 + y, z), V(x * 1.08, y, z * 1.05)], 0.026, s.negro);
      g.add(por(lanterna(t, s.negro, vazio), x * 1.08, y, z * 1.05, 0, x * 3));
    }
    g.add(por(flamula(0.09, 0.5, capa, { solto: 0.9, semente: 4 }), 0.1, 0.05, 0.17));
  });

  // a foice: o cabo torto de ferro negro, a lâmina de aço com o dorso de ouro e o fio que ainda queima
  haste(c, 'r', extras, (g) => {
    const f = new THREE.Group();
    const cam = new THREE.CatmullRomCurve3([V(0.01, -0.76, 0), V(-0.012, -0.3, 0), V(0, 0, 0), V(0.02, 0.45, 0), V(-0.005, 0.86, 0), V(-0.03, 1.02, 0)]);
    f.add(mesh(new THREE.TubeGeometry(cam, seg(26, 10), 0.0155, seg(8, 5), false), s.negro));
    for (const [x, y] of [[0.01, -0.74], [-0.004, -0.13], [0.004, 0.12], [0.004, 0.76]] as const) f.add(por(escalado(torno([[0.7, 0.5], [1, 0], [0.7, -0.5]], ouro, 9), 0.026, 0.05, 0.026), x, y, 0));
    const aco = metal('#7c839a', 968, 0.95, 0.32);
    f.add(por(laminaDaFoice(0.78, 0.23, 0.02, aco), 0, 0.93, 0), por(laminaDaFoice(0.79, 0.232, 0.012, luz, true), 0, 0.915, 0));
    f.add(por(escalado(torno([[0, 0.5], [0.8, 0.3], [1, -0.1], [0.8, -0.5]], ouro, 8), 0.045, 0.2, 0.035), -0.02, 0.94, 0), por(chifre(0.2, 0.024, 0.8, ouro, 7), 0.02, 0.96, 0, 0, PI / 2, -0.9));
    f.rotation.y = -0.5;
    g.add(f);
  });
  return { extras, tecido: s.couro, esconder: 'Hair|Hood|Pauldron|Belt|Body|Legs|Feet|Eyes|Superhero|Regular' };
}
