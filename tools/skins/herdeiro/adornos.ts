// Os adornos do Herdeiro Carmesim (28/12/2026, D-260): os galões e o brasão da túnica, os cintos com as fivelas e as bolsas, os
// braçais, as joelheiras facetadas com a lâmina da canela, as correias da perna e as placas do tornozelo. Medidas em metros,
// no repouso do esqueleto (corpo.ts); o que é fita se assenta na escultura de baixo (escultor.ts `cordao`).

import * as THREE from 'three';
import { Barro, bloco, cordao, COURO, elipsoide, entre, juntar, passo, tubo, V, type OpcoesDoCordao, type P3 } from './escultor';
import { braco, caminho, doTronco, frenteDaPerna, MANGA, p3, perna, vo, type Lado } from './corpo';

const noTorso = (g: number, y: number, raio = 0.2) => doTronco(g, y, raio);
type Trilho = readonly (readonly [angulo: number, y: number])[];
/** A beira do painel da frente (a direita dele), a do painel da esquerda e a do da direita: a cor da túnica muda nelas. */
export const BEIRA: Trilho = [[-0.19, 1.404], [-0.17, 1.36], [-0.15, 1.24], [-0.21, 1.15], [-0.38, 1.07], [-0.58, 0.992]];
export const LADO_ESQUERDO: Trilho = [[1.42, 1.335], [1.3, 1.26], [1.08, 1.17], [0.99, 1.11], [0.95, 1.05], [0.95, 0.982]];
export const LADO_DIREITO: Trilho = [[-1.3, 1.345], [-1.02, 1.26], [-0.86, 1.17], [-0.84, 1.1], [-0.88, 0.995]];
export function anguloEm(t: Trilho, y: number): number {
  for (let i = 1; i < t.length; i++) {
    const [g0, y0] = t[i - 1] ?? [0, 0], [g1, y1] = t[i] ?? [0, 0];
    if (y >= y1) return entre(g0, g1, passo(y0, y1, Math.min(y, y0)));
  }
  return t[t.length - 1]?.[0] ?? 0;
}

const anelNoTorso = (y: (g: number) => number, n = 20): THREE.Vector3[] => Array.from({ length: n }, (_, i) => { const g = (i / n) * Math.PI * 2; return noTorso(g, y(g)); });

/** Um traçado plano assentado numa escultura: `u` para o lado, `v` para cima, em metros, a partir de `centro`. */
function desenho(b: Barro, centro: THREE.Vector3, lado: THREE.Vector3, cima: THREE.Vector3, tracos: readonly (readonly (readonly [number, number])[])[], o: OpcoesDoCordao, fechado = false): THREE.BufferGeometry[] {
  return tracos.map((t) => cordao(b, t.map(([u, v]) => centro.clone().addScaledVector(lado, u).addScaledVector(cima, v)), { ...o, fechado }));
}

export function galoesDaTunica(tunica: Barro, barra: (g: number) => number): THREE.BufferGeometry {
  const o: OpcoesDoCordao = { largura: 0.0175, altura: 0.0038 }, reto = { ...o, tensao: 0.35 }, l: THREE.BufferGeometry[] = [];
  const pts = (t: Trilho) => t.map(([g, y]) => noTorso(g, y));
  l.push(cordao(tunica, pts(BEIRA), reto), cordao(tunica, pts(LADO_DIREITO), reto));
  // o da esquerda desce da axila, quebra na cintura e vira na barra até as costas
  l.push(cordao(tunica, pts(LADO_ESQUERDO), reto));
  l.push(cordao(tunica, Array.from({ length: 24 }, (_, i) => { const g = entre(0.92, Math.PI * 2 - 0.88, i / 23); return noTorso(g, barra(g) + 0.0115); }), { ...o, passos: 150 }));
  l.push(cordao(tunica, [[1.06, 1.158], [1.35, 1.142], [1.7, 1.132]].map(([g, y]) => noTorso(g ?? 0, y ?? 1)), { ...o, largura: 0.013 }));
  // a gola em bico
  l.push(cordao(tunica, [[-1.9, 1.462], [-1.1, 1.456], [-0.55, 1.442], [0.0, 1.392], [0.55, 1.442], [1.1, 1.456], [1.9, 1.462]].map(([g, y]) => noTorso(g ?? 0, y ?? 1, 0.12)), { largura: 0.024, altura: 0.0055, tensao: 0.12 }));
  for (const q of ['l', 'r'] as const) {
    const { ombro, cotovelo } = braco(q), c = caminho(ombro, cotovelo, MANGA.ate - 0.055), eixo = cotovelo.clone().sub(ombro).normalize(), u = V(0, 0, 1).addScaledVector(eixo, -eixo.z).normalize(), v = eixo.clone().cross(u);
    l.push(cordao(tunica, Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return c.clone().addScaledVector(u, Math.cos(a) * 0.08).addScaledVector(v, Math.sin(a) * 0.08); }), { largura: 0.019, altura: 0.0036, fechado: true, passos: 90 }));
  }
  return juntar(l);
}

/** O brasão do peito: a chama em coroa, com as asas de folha e o elo embaixo. */
export function brasao(tunica: Barro): THREE.BufferGeometry {
  const c = tunica.assentar(noTorso(0.72, 1.352)), fora = tunica.normal(c), lado = V(0, 1, 0).cross(fora).normalize(), cima = fora.clone().cross(lado), k = 0.0265;
  const e = (l: readonly (readonly [number, number])[]) => [l.map(([u, v]) => [u * k, v * k] as const), l.map(([u, v]) => [-u * k, v * k] as const)];
  const tracos = [
    ...e([[0.05, -0.1], [0.24, 0.2], [0.1, 0.55], [0.0, 1.15]]), ...e([[0.28, -0.12], [0.52, 0.12], [0.5, 0.45], [0.64, 0.8]]), ...e([[0.42, -0.32], [0.82, -0.12], [0.88, 0.2], [1.1, 0.5]]),
    ...e([[0.02, -0.92], [0.5, -0.78], [0.62, -0.42], [0.3, -0.2]]), ...e([[0.0, -0.28], [0.22, -0.46], [0.0, -0.66]]), ...e([[0.12, 0.1], [0.0, 0.32], [-0.06, 0.58]]),
  ];
  return juntar(desenho(tunica, c, lado, cima, tracos, { largura: 0.0056, altura: 0.0026, passos: 22, afina: (t) => 0.4 + 0.75 * Math.sin(Math.PI * Math.min(0.92, t + 0.06)) }));
}

// ---------- os cintos ----------
/** Uma peça chata com furo e chanfro (a fivela), de pé em `em`, olhando para `fora`. */
export function moldura(em: THREE.Vector3, fora: THREE.Vector3, largura: number, alto: number, grossa: number, giro = 0, pino = true): THREE.BufferGeometry {
  const retangulo = (q: THREE.Path, w: number, h: number, r: number) => {
    q.moveTo(-w + r, -h); q.lineTo(w - r, -h); q.quadraticCurveTo(w, -h, w, -h + r); q.lineTo(w, h - r); q.quadraticCurveTo(w, h, w - r, h); q.lineTo(-w + r, h); q.quadraticCurveTo(-w, h, -w, h - r); q.lineTo(-w, -h + r); q.quadraticCurveTo(-w, -h, -w + r, -h);
  };
  const forma = new THREE.Shape(), furo = new THREE.Path(), b = grossa * 0.28;
  retangulo(forma, largura / 2 - b, alto / 2 - b, grossa * 0.6);
  retangulo(furo, largura / 2 - grossa - b, alto / 2 - grossa - b, grossa * 0.35);
  forma.holes.push(furo);
  const opcoes = { depth: grossa * 0.35, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 }, l: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(forma, opcoes)];
  if (pino) { const p = new THREE.Shape(); retangulo(p, largura * 0.44, grossa * 0.24, grossa * 0.1); const g = new THREE.ExtrudeGeometry(p, opcoes); g.translate(largura * 0.04, 0, grossa * 0.42); l.push(g); }
  const g = juntar(l), z = fora.clone().normalize(), y = V(0, 1, 0).addScaledVector(z, -z.y).normalize(), x = y.clone().cross(z);
  g.rotateZ(giro);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(em));
  const s = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) s.setAttribute(n, g.getAttribute(n));
  s.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return s;
}
const alturaDoCinto = (g: number): number => 0.957 + 0.004 * Math.sin(g + 1);
const alturaDoCaido = (g: number): number => 0.922 - 0.03 * Math.sin(g - 0.25);

export function cintos(vestida: Barro): { couro: THREE.BufferGeometry; cobre: THREE.BufferGeometry; bolsas: Barro; fechos: THREE.BufferGeometry } {
  // o couro é reto: assenta na calça sem as pregas, um pouco acima delas
  const calca = new Barro([...vestida.volumes.map((v) => ({ ...v, d: (x: number, y: number, z: number) => v.d(x, y, z) - 0.005 }))]);
  const couro = [
    cordao(calca, anelNoTorso(alturaDoCinto), { largura: 0.044, altura: 0.0075, perfil: COURO, fechado: true, passos: 170 }),
    cordao(calca, anelNoTorso(alturaDoCaido), { largura: 0.031, altura: 0.006, perfil: COURO, fechado: true, passos: 170, sobre: 0.0065 }),
  ];
  const cobre: THREE.BufferGeometry[] = [], por = (g: number, y: number, sobe: number) => { const p = calca.assentar(noTorso(g, y)); const n = calca.normal(p); return { p: p.addScaledVector(n, sobe), n }; };
  const f1 = por(-0.12, alturaDoCinto(-0.12), 0.0085), f2 = por(0.62, alturaDoCaido(0.62), 0.0135);
  cobre.push(moldura(f1.p, f1.n, 0.05, 0.056, 0.0085), moldura(f2.p, f2.n, 0.038, 0.041, 0.0065, -0.12));
  // as pontas de couro que sobram, e as tiras de pé nos quadris, com a fivela comprida de ouro na esquerda
  couro.push(cordao(calca, [[0.12, 0.955], [0.3, 0.93], [0.36, 0.875], [0.37, 0.83]].map(([g, y]) => noTorso(g ?? 0, y ?? 1)), { largura: 0.024, altura: 0.0055, perfil: COURO, sobre: 0.011 }));
  for (const g of [1.02, -0.95]) couro.push(cordao(calca, [0.985, 0.94, 0.9, 0.86, 0.825].map((y) => noTorso(g, y)), { largura: 0.028, altura: 0.0055, perfil: COURO, sobre: 0.0125 }));
  const fechos: THREE.BufferGeometry[] = [], f3 = por(1.02, 0.925, 0.0185), f4 = por(-0.95, 0.925, 0.0185);
  fechos.push(moldura(f3.p, f3.n, 0.034, 0.072, 0.0068, 0, false), moldura(f4.p, f4.n, 0.034, 0.05, 0.0068, 0, false));
  const bolsa = (g: number, y: number, w: number, h: number) => {
    const p = calca.assentar(noTorso(g, y)), n = calca.normal(p).setY(0).normalize(), lado = V(0, 1, 0).cross(n), eixos = new THREE.Matrix4().makeBasis(lado, V(0, 1, 0), n), c = (u: number, v: number, z: number): P3 => p3(p.clone().addScaledVector(lado, u).add(V(0, v, 0)).addScaledVector(n, z));
    return [bloco(c(0, 0, 0.024), [w, h, 0.026], 0.012, 0.004, eixos), bloco(c(0, h * 0.42, 0.03), [w * 1.05, h * 0.62, 0.0255], 0.01, 0.002, eixos), bloco(c(0, h * 0.1, 0.036), [0.0075, h * 0.98, 0.0235], 0.003, 0.002, eixos), elipsoide(c(0, -h * 0.12, 0.061), [0.0075, 0.0075, 0.005], 0.001)];
  };
  return { couro: juntar(couro), cobre: juntar(cobre), bolsas: new Barro([...bolsa(1.72, 0.872, 0.043, 0.052), ...bolsa(-1.62, 0.875, 0.04, 0.05), ...bolsa(2.5, 0.88, 0.034, 0.04), ...bolsa(-2.35, 0.88, 0.036, 0.042)]), fechos: juntar(fechos) };
}

// ---------- os braçais ----------
export interface Bracal { placa: Barro; ouro: THREE.BufferGeometry }
export function bracal(l: Lado): Bracal {
  const { cotovelo, pulso } = braco(l), em = (t: number) => caminho(cotovelo, pulso, t), eixo = pulso.clone().sub(cotovelo), comprimento = eixo.length();
  eixo.normalize();
  const fora = V(l === 'l' ? 0.72 : -0.95, 0, l === 'l' ? 0.7 : 0.3), u = fora.addScaledVector(eixo, -fora.dot(eixo)).normalize(), v = eixo.clone().cross(u);
  /** A boca de cima: um bico para o cotovelo, por fora, e dois menores dos lados. */
  const boca = (a: number) => 0.52 - 0.13 * Math.pow(Math.max(0, Math.cos(a)), 3) - 0.05 * Math.pow(Math.max(0, Math.cos(a - Math.PI)), 3);
  const cano = tubo(p3(em(0.36)), p3(em(0.985)), 0.0605, 0.0435, 0.004);
  const placa = new Barro([{ ...cano, d: (x, y, z) => {
    const p = V(x, y, z).sub(cotovelo), t = p.dot(eixo) / comprimento, a = Math.atan2(p.dot(v), p.dot(u));
    return Math.max(cano.d(x, y, z), (boca(a) - t) * comprimento * 0.75);
  } }], (x, y, z) => {
    // duas caneluras de cada lado da crista de fora
    const p = V(x, y, z).sub(cotovelo), a = Math.atan2(p.dot(v), p.dot(u));
    return -0.004 * Math.exp(-((a / 0.2) ** 2)) + 0.0022 * (Math.exp(-(((Math.abs(a) - 0.62) / 0.08) ** 2)) + Math.exp(-(((Math.abs(a) - 1.5) / 0.1) ** 2)));
  }, 0.006);
  const anel = (t: (a: number) => number, n = 36) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI; return em(t(a)).addScaledVector(u, Math.cos(a) * 0.056).addScaledVector(v, Math.sin(a) * 0.056); });
  const reta = (a: number, t0: number, t1: number) => [t0, (t0 + t1) / 2, t1].map((t) => em(t).addScaledVector(u, Math.cos(a) * 0.056).addScaledVector(v, Math.sin(a) * 0.056));
  const ouro = [
    cordao(placa, anel((a) => boca(a) + 0.03), { largura: 0.0125, altura: 0.0042, fechado: true, passos: 130, tensao: 0.3 }), cordao(placa, anel(() => 0.945, 16), { largura: 0.0165, altura: 0.0052, fechado: true, passos: 80 }),
    cordao(placa, anel(() => 0.862, 16), { largura: 0.0055, altura: 0.003, fechado: true, passos: 70 }),
    ...[-0.62, 0.62].map((a) => cordao(placa, reta(a, boca(a) + 0.04, 0.85), { largura: 0.0065, altura: 0.003 })),
    cordao(placa, [em(0.5).addScaledVector(u, 0.056), ...reta(0.36, 0.6, 0.7).slice(0, 1), em(0.7).addScaledVector(u, 0.056), ...reta(-0.36, 0.6, 0.7).slice(0, 1)], { largura: 0.005, altura: 0.003, fechado: true, tensao: 0.1, passos: 50 }),
  ];
  return { placa, ouro: juntar(ouro) };
}

// ---------- as placas facetadas ----------
type Vert = readonly [lado: number, sobe: number, sai: number];
interface Placa { verts: readonly Vert[]; faces: readonly (readonly number[])[]; beira: readonly number[] }
/** A joelheira: dois bicos em cima, a crista no meio e a ponta embaixo, em facetas. */
const JOELHEIRA: Placa = {
  verts: [
    [0, 0.046, 0.022], [-0.03, 0.062, 0.018], [-0.064, 0.092, 0.012], [-0.074, 0.045, 0.004], [-0.082, 0.0, 0.0], [-0.068, -0.045, 0.003], [-0.036, -0.082, 0.01], [0, -0.115, 0.016], [0.036, -0.082, 0.01], [0.068, -0.045, 0.003], [0.082, 0.0, 0.0], [0.074, 0.045, 0.004], [0.064, 0.092, 0.012], [0.03, 0.062, 0.018],
    [0, 0.004, 0.05], [-0.038, 0.022, 0.036], [0.038, 0.022, 0.036], [-0.034, -0.034, 0.033], [0.034, -0.034, 0.033], [0, -0.058, 0.04],
  ],
  faces: [[0, 1, 15], [1, 2, 15], [2, 3, 15], [3, 4, 15], [4, 17, 15], [4, 5, 17], [5, 6, 17], [6, 19, 17], [6, 7, 19], [14, 0, 15], [14, 15, 17], [14, 17, 19], [0, 16, 13], [13, 16, 12], [12, 16, 11], [11, 16, 10], [10, 16, 18], [10, 18, 9], [9, 18, 8], [8, 18, 19], [8, 19, 7], [14, 16, 0], [14, 18, 16], [14, 19, 18]],
  beira: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
};
/** A lâmina da canela: sai de baixo da joelheira e desce em ponta, com as farpas dos lados. */
const CANELEIRA: Placa = {
  verts: [
    [0, -0.062, 0.012], [-0.046, -0.05, 0.004], [-0.074, -0.058, -0.002], [-0.07, -0.105, 0.0], [-0.076, -0.15, 0.002], [-0.042, -0.158, 0.006], [-0.03, -0.198, 0.009], [0, -0.262, 0.014], [0.03, -0.198, 0.009], [0.042, -0.158, 0.006], [0.076, -0.15, 0.002], [0.07, -0.105, 0.0], [0.074, -0.058, -0.002], [0.046, -0.05, 0.004],
    [0, -0.125, 0.03], [-0.036, -0.108, 0.018], [0.036, -0.108, 0.018], [0, -0.19, 0.024],
  ],
  faces: [[0, 1, 15], [1, 2, 15], [2, 3, 15], [3, 4, 15], [4, 5, 15], [5, 14, 15], [5, 6, 14], [6, 17, 14], [6, 7, 17], [0, 15, 14], [0, 16, 13], [13, 16, 12], [12, 16, 11], [11, 16, 10], [10, 16, 9], [9, 16, 14], [9, 14, 8], [8, 14, 17], [8, 17, 7], [0, 14, 16]],
  beira: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
};
const TORNOZELEIRA: Placa = {
  verts: [[0, 0.062, 0.006], [-0.03, 0.036, 0.004], [-0.062, 0.03, 0.0], [-0.056, 0.0, 0.0], [-0.03, -0.012, 0.004], [0, -0.034, 0.01], [0.03, -0.012, 0.004], [0.056, 0.0, 0.0], [0.062, 0.03, 0.0], [0.03, 0.036, 0.004], [0, 0.036, 0.017], [0, -0.006, 0.019]],
  faces: [[0, 1, 10], [1, 2, 10], [2, 11, 10], [2, 3, 11], [3, 4, 11], [4, 5, 11], [5, 6, 11], [6, 7, 11], [7, 8, 11], [8, 10, 11], [8, 9, 10], [9, 0, 10]],
  beira: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
};

/** A placa enrolada na perna: `raio` em cada altura, medida a partir de `centro`. As facetas são retas, com quina viva. */
function vestirPlaca(q: Placa, onde: (lado: number, sobe: number, sai: number) => THREE.Vector3, vivo: number): { placa: THREE.BufferGeometry; beira: THREE.BufferGeometry } {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], P = q.verts.map((v) => onde(...v)), meio = onde(0, q.verts[0]?.[1] ?? 0, -0.08);
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), vira = n.dot(a.clone().sub(meio)) < 0;
    if (vira) n.negate();
    for (const p of vira ? [a, c, b] : [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(p.x * 6 + p.z * 5, p.y * 6); }
  };
  // a quina é viva, mas não de papel: cada canto puxa um pouco da média das facetas em volta
  const macia = P.map(() => V());
  for (const f of q.faces) {
    const [a, b, c] = f.map((i) => P[i] ?? V());
    if (!a || !b || !c) continue;
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.dot(a.clone().sub(meio)) < 0) n.negate();
    for (const i of f) macia[i]?.add(n);
  }
  for (const f of q.faces) {
    const [a, b, c] = f.map((i) => P[i] ?? V()), antes = nor.length;
    if (!a || !b || !c) continue;
    face(a, b, c);
    for (let k = 0; k < 3; k++) {
      const i = f.find((j) => (P[j]?.x ?? 0) === pos[antes + k * 3] && (P[j]?.y ?? 0) === pos[antes + k * 3 + 1]), n = V(nor[antes + k * 3], nor[antes + k * 3 + 1], nor[antes + k * 3 + 2]);
      n.lerp((macia[i ?? 0] ?? n).clone().normalize(), 0.4).normalize().toArray(nor, antes + k * 3);
    }
  }
  // a grossura: a beira volta para dentro
  q.beira.forEach((i, k) => {
    const j = q.beira[(k + 1) % q.beira.length] ?? 0, a = P[i] ?? V(), b = P[j] ?? V(), [la, sa, ea] = q.verts[i] ?? [0, 0, 0], [lb, sb, eb] = q.verts[j] ?? [0, 0, 0], a2 = onde(la * 0.97, sa * 0.99, ea - 0.012), b2 = onde(lb * 0.97, sb * 0.99, eb - 0.012);
    face(a, b, b2);
    face(a, b2, a2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
  const linha = new THREE.CurvePath<THREE.Vector3>();
  q.beira.forEach((i, k) => linha.add(new THREE.LineCurve3(P[i] ?? V(), P[q.beira[(k + 1) % q.beira.length] ?? 0] ?? V())));
  return { placa: g, beira: new THREE.TubeGeometry(linha as unknown as THREE.Curve<THREE.Vector3>, q.beira.length * 12, vivo, 7, true) };
}

export interface Armadura { aco: THREE.BufferGeometry; bronze: THREE.BufferGeometry; couro: THREE.BufferGeometry; costura: THREE.BufferGeometry; pes: { aco: THREE.BufferGeometry; bronze: THREE.BufferGeometry; couro: THREE.BufferGeometry } }
export function armaduraDaPerna(l: Lado, calca: Barro, cano: Barro, sapato: Barro): Armadura {
  const { quadril, joelho, tornozelo } = perna(l), f = frenteDaPerna(l), lado = V(f.z, 0, -f.x), eixo = (y: number): THREE.Vector3 => {
    if (y > joelho.y) return caminho(quadril, joelho, (quadril.y - y) / (quadril.y - joelho.y));
    return caminho(joelho, tornozelo, (joelho.y - y) / (joelho.y - tornozelo.y));
  };
  const centro = joelho.y + 0.028, naPerna = (y0: number, raio: (s: number) => number) => (x: number, s: number, sai: number) => {
    const r = raio(s), a = x / 0.078, y = y0 + s;
    return eixo(y).setY(y).addScaledVector(f, Math.cos(a) * (r + sai)).addScaledVector(lado, Math.sin(a) * (r + sai));
  };
  /** A joelheira é larga e barriguda: as facetas do meio saltam mais. */
  const naJoelheira = (y0: number, raio: (s: number) => number) => { const f2 = naPerna(y0, raio); return (x: number, s: number, sai: number) => f2(x * 1.12, s, sai * 1.35); };
  const joelheira = vestirPlaca(JOELHEIRA, naJoelheira(centro, (s) => 0.083 + 0.02 * Math.max(0, s / 0.09) ** 2), 0.0078), canela = vestirPlaca(CANELEIRA, naPerna(centro, (s) => entre(0.082, 0.071, passo(-0.05, -0.24, s))), 0.0055);
  const anel = (b: Barro, y: number, torto = 0, raio = 0.1) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return eixo(y).setY(y + torto * Math.sin(a + 0.6)).addScaledVector(f, Math.cos(a) * raio).addScaledVector(lado, Math.sin(a) * raio); });
  const cinta = (b: Barro, y: number, largura: number, torto = 0): THREE.BufferGeometry => cordao(b, anel(b, y, torto), { largura, altura: 0.0052, perfil: COURO, fechado: true, passos: 80 });
  const couro = [cinta(calca, centro + 0.052, 0.03, 0.004), cinta(cano, joelho.y - 0.075, 0.02, 0.008), cinta(cano, joelho.y - 0.118, 0.018, -0.008), cinta(cano, joelho.y - 0.158, 0.018, 0.007)];
  // o X de ouro na canela, a lateral de fora, e o botão da correia do joelho
  const fora = l === 'l' ? 1 : -1, ponto = naPerna(centro, () => 0.095), bronze = [joelheira.beira, canela.beira];
  for (const [a, b] of [[[0.012, -0.075], [0.085, -0.15]], [[0.085, -0.078], [0.02, -0.142]]] as const) {
    const pts = [0, 0.33, 0.66, 1].map((t) => ponto(fora * entre(a[0], b[0], t), entre(a[1], b[1], t), 0));
    bronze.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0042, 7, false));
  }
  for (const s of [-1, 1]) {
    const p = calca.assentar(eixo(centro + 0.05).setY(centro + 0.05).addScaledVector(lado, s * 0.1).addScaledVector(f, 0.02)), n = calca.normal(p), g = new THREE.SphereGeometry(0.0135, 18, 12);
    g.scale(1, 1, 0.55);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n));
    g.translate(p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006);
    bronze.push(g);
  }
  // as costuras do cano, de pé, e as tiras do sapato com a fivela
  const costura = [0.42, -0.42, 1.5, -1.5, 2.7, -2.7].map((a) => cordao(cano, [0.24, 0.36, 0.5, 0.64, 0.78].map((t) => caminho(joelho, tornozelo, t).addScaledVector(f, Math.cos(a) * 0.09).addScaledVector(lado, Math.sin(a) * 0.09)), { largura: 0.0062, altura: 0.0022, passos: 40 }));
  const fPe = vo(`ball_${l}`).sub(tornozelo).setY(0).normalize(), ladoPe = V(fPe.z, 0, -fPe.x), noPe = (x: number, y: number, z: number) => V(tornozelo.x, y, tornozelo.z).addScaledVector(ladoPe, x).addScaledVector(fPe, z);
  const tira = (z: number, sobe: number, largura: number) => cordao(sapato, [[-0.062, 0.032], [-0.045, sobe * 0.72], [0, sobe], [0.045, sobe * 0.72], [0.062, 0.032]].map(([x, y]) => noPe(x ?? 0, y ?? 0, z)), { largura, altura: 0.0046, perfil: COURO, passos: 48 });
  const doPe = (x: number, s: number, sai: number) => { const a = x / 0.055, t = noPe(0, 0.135 + s, 0.004 + Math.max(0, 0.02 - s) * 0.32); return t.addScaledVector(fPe, Math.cos(a) * (0.061 + sai)).addScaledVector(ladoPe, Math.sin(a) * (0.063 + sai)); };
  const tornozeleira = vestirPlaca(TORNOZELEIRA, doPe, 0.0036), fivela = sapato.assentar(noPe(fora * 0.038, 0.07, 0.085)), nf = sapato.normal(fivela);
  return {
    aco: juntar([joelheira.placa, canela.placa]), bronze: juntar(bronze), couro: juntar(couro), costura: juntar(costura),
    pes: { aco: tornozeleira.placa, bronze: juntar([tornozeleira.beira, moldura(fivela.addScaledVector(nf, 0.005), nf, 0.022, 0.024, 0.0042)]), couro: juntar([tira(0.075, 0.108, 0.022), tira(0.11, 0.09, 0.02), tira(0.145, 0.075, 0.017)]) },
  };
}

/** O friso claro da lateral de fora da coxa, com a costura dupla. */
export function frisoDaCalca(l: Lado, calca: Barro): THREE.BufferGeometry {
  const { quadril, joelho } = perna(l), f = frenteDaPerna(l), lado = V(f.z, 0, -f.x).multiplyScalar(l === 'l' ? 1 : -1), dir = lado.clone().multiplyScalar(0.9).addScaledVector(f, 0.42).normalize();
  const em = (abre: number) => [0.28, 0.4, 0.52, 0.64, 0.74].map((t) => caminho(quadril, joelho, t).addScaledVector(dir, 0.13).addScaledVector(f, abre));
  return juntar([cordao(calca, em(0), { largura: 0.0135, altura: 0.003 }), cordao(calca, em(-0.02), { largura: 0.004, altura: 0.0018 })]);
}

/** O selo arcano nas costas da mão esquerda: o elo de três voltas, em azul. */
export function selo(mao: Barro): THREE.BufferGeometry {
  const pulso = vo('hand_l'), meio = vo('middle_01_l'), rumo = meio.clone().sub(pulso).normalize(), dedos = vo('index_01_l').sub(vo('pinky_01_l')).normalize(), fora = dedos.clone().cross(rumo).normalize();
  if (fora.x < 0) fora.negate();
  const c = mao.naPele(caminho(pulso, meio, 0.56), fora, 0.06), n = mao.normal(c), cima = rumo.clone().negate().addScaledVector(n, rumo.dot(n)).normalize(), lado = cima.clone().cross(n), k = 0.029;
  const volta = (g0: number, r: number, cx: number, cy: number, n2 = 12) => Array.from({ length: n2 }, (_, i) => { const a = g0 + (i / n2) * Math.PI * 2; return [(cx + Math.cos(a) * r) * k, (cy + Math.sin(a) * r) * k] as const; });
  const fechados = [0, 1, 2].map((i) => { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; return volta(a, 0.4, Math.cos(a) * 0.42, Math.sin(a) * 0.42); });
  const riscos = [0, 1, 2].map((i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; return [0.25, 0.6, 1.02].map((r) => [Math.cos(a) * r * k, Math.sin(a) * r * k] as const); });
  const o: OpcoesDoCordao = { largura: 0.0062, altura: 0.0007, passos: 40 };
  return juntar([...desenho(mao, c, lado, cima, fechados, o, true), ...desenho(mao, c, lado, cima, riscos, { ...o, afina: (t) => 1.2 - 0.9 * t })]);
}
