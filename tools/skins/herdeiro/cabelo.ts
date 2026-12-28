// O cabelo do Herdeiro Carmesim (28/12/2026, D-260): uma peça só, esculpida (escultor.ts). A calota segue o crânio e cada
// mecha se funde nela, com os sulcos dos fios na própria malha. Como na arte: branco prateado por cima, repartido um pouco à
// esquerda do meio; a franja abre para os dois lados e uma mecha comprida cruza a testa até a orelha; atrás, as pontas
// viradas para fora; e, por baixo, na nuca, nas têmporas e nas pontas da frente, o azul.
// As medidas são as do rosto (rosto.ts): meias alturas da cabeça, com a origem no centro dela.

import * as THREE from 'three';
import { Barro, elipsoide, em01, entre, esculpir, passo, V, type P3, type Volume } from './escultor';

/** Uma mecha: os pontos por onde passa, a meia largura e a grossura na barriga dela, e quanto dela é azul (0 a 1, da ponta). */
interface Mecha { por: readonly P3[]; larga: number; grossa: number; azul?: number; raiz?: number; olha?: P3 }

/** O centro do crânio: as mechas ficam deitadas sobre ele. */
const CRANIO = V(0, 0.2, -0.08);
const N = 14;

interface Tira { p: Float32Array; lado: Float32Array; fora: Float32Array; w: Float32Array; h: Float32Array; c: P3; r: number }

function tira(m: Mecha): Tira {
  const curva = new THREE.CatmullRomCurve3(m.por.map((q) => V(...q)), false, 'centripetal');
  const p = new Float32Array(N * 3 + 3), lado = p.slice(), fora = p.slice(), w = new Float32Array(N + 1), h = w.slice(), caixa = new THREE.Box3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = curva.getPoint(t), rumo = curva.getTangent(t), f = (m.olha ? V(...m.olha) : c.clone().sub(CRANIO)).normalize();
    f.addScaledVector(rumo, -f.dot(rumo)).normalize();
    c.toArray(p, i * 3);
    f.toArray(fora, i * 3);
    rumo.clone().cross(f).normalize().toArray(lado, i * 3);
    // nasce estreita, engorda no primeiro terço e afina até a ponta, como um pincel
    const forma = entre(m.raiz ?? 0.55, 1, passo(0, 0.32, t)) * Math.pow(1 - passo(0.36, 1.06, t), 0.8);
    w[i] = m.larga * forma + 0.007;
    h[i] = m.grossa * (0.35 + 0.65 * forma) * (1 - 0.72 * t * t) + 0.004;
    caixa.expandByPoint(c);
  }
  const c = caixa.getCenter(V());
  return { p, lado, fora, w, h, c: [c.x, c.y, c.z], r: caixa.getSize(V()).length() / 2 + m.larga };
}

/** Onde o ponto está na mecha: a distância à pele dela, `t` da raiz à ponta e `u` de lado a lado. */
function lugar(m: Tira, x: number, y: number, z: number): readonly [d: number, t: number, u: number] {
  let melhor = 1e9, qual = 0, frac = 0;
  for (let i = 0; i < N; i++) {
    const a = i * 3, ax = m.p[a] ?? 0, ay = m.p[a + 1] ?? 0, az = m.p[a + 2] ?? 0, bx = (m.p[a + 3] ?? 0) - ax, by = (m.p[a + 4] ?? 0) - ay, bz = (m.p[a + 5] ?? 0) - az;
    const px = x - ax, py = y - ay, pz = z - az, t = em01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < melhor) { melhor = d2; qual = i; frac = t; }
  }
  const a = qual * 3, no = (l: Float32Array, k: number) => entre(l[a + k] ?? 0, l[a + k + 3] ?? 0, frac);
  const dx = x - no(m.p, 0), dy = y - no(m.p, 1), dz = z - no(m.p, 2);
  const u = dx * no(m.lado, 0) + dy * no(m.lado, 1) + dz * no(m.lado, 2), v = dx * no(m.fora, 0) + dy * no(m.fora, 1) + dz * no(m.fora, 2);
  const w = entre(m.w[qual] ?? 0, m.w[qual + 1] ?? 0, frac), h = entre(m.h[qual] ?? 0, m.h[qual + 1] ?? 0, frac), resto2 = Math.max(0, melhor - u * u - v * v);
  // a seção: uma lente com a crista no meio, por fora
  const vv = v + 0.35 * h * (Math.abs(u) / w);
  const k0 = Math.sqrt((u * u) / (w * w) + (vv * vv) / (h * h) + resto2 / (h * h)), k1 = Math.sqrt((u * u) / (w ** 4) + (vv * vv) / (h ** 4) + resto2 / (h ** 4));
  return [k1 < 1e-6 ? -h : (k0 * (k0 - 1)) / k1, (qual + frac) / N, u / w];
}

/** Um ponto deitado no crânio: `lon` (graus; 0 = a frente, 90 = a esquerda dele), `lat` (90 = o alto) e quanto se ergue dele. */
const no = (lon: number, lat: number, ergue = 0): P3 => {
  const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180, k = 1 + ergue;
  return [Math.sin(a) * Math.cos(b) * 0.7 * k, 0.2 + Math.sin(b) * 0.82 * k, -0.08 + Math.cos(a) * Math.cos(b) * 0.88 * k];
};

/** A risca: um pouco à esquerda do meio, perto do alto. De lá sai quase tudo. */
function mechas(): Mecha[] {
  const l: Mecha[] = [];
  // ---- a franja da direita dele: abre em leque a partir da risca, com as pontas para fora
  l.push(
    { por: [no(-2, 70, 0.15), [-0.13, 0.86, 0.78], [-0.3, 0.5, 0.95], [-0.42, 0.17, 0.92], [-0.47, -0.1, 0.84]], larga: 0.115, grossa: 0.085 },
    { por: [no(-5, 74, 0.18), [-0.26, 0.92, 0.66], [-0.54, 0.54, 0.8], [-0.68, 0.18, 0.77], [-0.76, -0.12, 0.72]], larga: 0.135, grossa: 0.1 },
    { por: [no(-14, 78, 0.2), [-0.38, 0.95, 0.46], [-0.7, 0.56, 0.58], [-0.86, 0.2, 0.56], [-1.0, -0.03, 0.55]], larga: 0.15, grossa: 0.1 },
    { por: [no(-34, 80, 0.2), [-0.5, 0.9, 0.24], [-0.82, 0.48, 0.32], [-0.94, 0.14, 0.3], [-1.05, -0.04, 0.3]], larga: 0.16, grossa: 0.1 },
    { por: [no(0, 66, 0.13), [-0.06, 0.74, 0.88], [-0.17, 0.45, 1.0], [-0.24, 0.24, 1.0], [-0.27, 0.06, 0.95]], larga: 0.055, grossa: 0.045 },
    { raiz: 0.15, por: [[-0.27, 0.62, 0.72], [-0.5, 0.22, 0.84], [-0.58, -0.08, 0.74], [-0.6, -0.3, 0.66]], larga: 0.07, grossa: 0.05, azul: 0.3 },
    // por baixo, as compridas e azuis que descem ao lado do rosto
    { raiz: 0.12, por: [[-0.42, 0.54, 0.6], [-0.65, 0.16, 0.66], [-0.69, -0.24, 0.6], [-0.64, -0.6, 0.54], [-0.53, -0.88, 0.57]], larga: 0.11, grossa: 0.075, azul: 0.85 },
    { raiz: 0.12, por: [[-0.52, 0.48, 0.45], [-0.73, 0.05, 0.48], [-0.76, -0.35, 0.42], [-0.72, -0.64, 0.38], [-0.66, -0.78, 0.4]], larga: 0.12, grossa: 0.07, azul: 0.9 },
  );
  // ---- a franja da esquerda dele: a mecha grande que cruza a testa até a orelha, e as finas à frente dela
  l.push(
    { por: [no(4, 73, 0.2), [0.2, 0.92, 0.76], [0.42, 0.56, 0.95], [0.58, 0.18, 0.85], [0.68, -0.14, 0.66]], larga: 0.15, grossa: 0.11 },
    { por: [no(3, 69, 0.15), [0.13, 0.8, 0.85], [0.28, 0.46, 1.0], [0.42, 0.18, 0.95], [0.51, -0.06, 0.85]], larga: 0.095, grossa: 0.07, raiz: 0.12 },
    { por: [no(2, 65, 0.13), [0.07, 0.72, 0.9], [0.14, 0.44, 1.02], [0.21, 0.22, 1.01], [0.28, 0.05, 0.96]], larga: 0.05, grossa: 0.045 },
    { por: [no(14, 77, 0.21), [0.38, 0.96, 0.52], [0.66, 0.58, 0.64], [0.8, 0.22, 0.5], [0.87, -0.04, 0.33]], larga: 0.16, grossa: 0.11 },
    { por: [no(34, 80, 0.21), [0.52, 0.9, 0.26], [0.82, 0.54, 0.32], [0.9, 0.24, 0.14], [1.02, 0.06, -0.02]], larga: 0.17, grossa: 0.1 },
    { raiz: 0.15, por: [[0.5, 0.52, 0.62], [0.68, 0.12, 0.64], [0.72, -0.16, 0.48], [0.74, -0.38, 0.4]], larga: 0.06, grossa: 0.045, azul: 0.35 },
    { raiz: 0.12, por: [[0.52, 0.56, 0.4], [0.7, 0.24, 0.36], [0.72, -0.02, 0.27], [0.69, -0.28, 0.23]], larga: 0.12, grossa: 0.055, azul: 0.9 },
    { raiz: 0.12, por: [[0.56, 0.54, 0.18], [0.74, 0.26, 0.08], [0.8, 0.06, -0.08], [0.88, -0.12, -0.24]], larga: 0.14, grossa: 0.06, azul: 0.9 },
  );
  // ---- o alto: as placas grandes que saem da risca e acompanham o crânio, umas por cima das outras
  const alto: readonly (readonly [number, number, number, number, number])[] = [
    [52, 80, 92, 24, 0.05], [82, 80, 102, 14, 0], [112, 79, 126, 20, 0.07], [146, 80, 152, 10, 0.01], [180, 78, 182, 16, 0.07], [214, 80, 208, 10, 0.01], [246, 79, 236, 20, 0.07], [276, 80, 258, 12, 0], [308, 80, 284, 22, 0.05],
  ];
  alto.forEach(([lon, lat, lonFim, latFim, sobe], i) => {
    const torto = i % 2 ? 9 : -8;
    l.push({ por: [no(lon, lat, 0.18 + sobe * 0.5), no(entre(lon, lonFim, 0.35) + torto * 0.5, 62, 0.21 + sobe), no(entre(lon, lonFim, 0.7), 40, 0.19 + sobe), no(lonFim, latFim, 0.18 + sobe), no(lonFim + torto, latFim - 14, 0.4 + sobe)], larga: 0.215, grossa: 0.11 });
  });
  // as segundas, mais curtas, que abrem a silhueta com as pontas erguidas
  for (let i = 1; i < 10; i++) {
    const lon = 62 + i * 24, torto = (i % 2 ? 13 : -11), lat = 50 - (i % 3) * 9;
    l.push({ por: [no(lon, lat + 24, 0.06), no(lon + torto * 0.3, lat, 0.24), no(lon + torto, lat - 15, 0.32), no(lon + torto * 1.9, lat - 24 + (i % 4) * 3, 0.52)], larga: 0.095, grossa: 0.07 });
  }
  // ---- as pontas viradas para fora, em duas voltas, da orelha à outra pelas costas
  for (let i = 0; i < 9; i++) {
    const lon = 92 + i * 22, torto = i % 2 ? 9 : -7;
    l.push({ por: [no(lon, 34, 0.09), no(lon + torto * 0.4, 14, 0.13), no(lon + torto * 0.8, -5, 0.16), no(lon + torto * 1.6, -22, 0.34 + (i % 3) * 0.05)], raiz: 0.15, larga: 0.15, grossa: 0.08, azul: 0.22 });
  }
  for (let i = 0; i < 8; i++) {
    const lon = 100 + i * 23, torto = i % 2 ? -10 : 8, fundo = -0.62 - (i % 3) * 0.07, a = (lon * Math.PI) / 180, b = ((lon + torto) * Math.PI) / 180;
    l.push({ por: [no(lon, 10, 0.07), no(lon + torto * 0.4, -14, 0.09), [Math.sin(a) * 0.6, -0.36, -0.12 + Math.cos(a) * 0.68], [Math.sin(b) * 0.66, fundo, -0.12 + Math.cos(b) * 0.78]], raiz: 0.15, larga: 0.145, grossa: 0.075, azul: 1 });
  }
  // a nuca, comprida e azul, que desce até a gola
  for (let i = 0; i < 6; i++) {
    const lon = 118 + i * 25, a = (lon * Math.PI) / 180, f = i % 2 ? 0.05 : -0.04;
    l.push({ por: [no(lon, -8, 0.03), [Math.sin(a) * 0.54, -0.34, -0.14 + Math.cos(a) * 0.58], [Math.sin(a) * 0.44, -0.64, -0.2 + Math.cos(a) * 0.46], [Math.sin(a) * 0.52 + f, -0.96 - (i % 3) * 0.06, -0.24 + Math.cos(a) * 0.52]], larga: 0.12, grossa: 0.065, azul: 1 });
  }
  // ---- os fios soltos: finos, no alto e atrás
  const soltos: readonly (readonly [number, number, number, number, number])[] = [[8, 72, -6, 84, 0.34], [70, 60, 92, 58, 0.42], [128, 40, 142, 36, 0.46], [250, 52, 266, 52, 0.42], [180, 66, 174, 68, 0.38]];
  for (const [lon, lat, lon2, lat2, e] of soltos) l.push({ por: [no(lon, lat, 0.12), no((lon + lon2) / 2, (lat + lat2) / 2 + 2, 0.27), no(lon2, lat2, e)], larga: 0.045, grossa: 0.035, raiz: 0.15 });
  return l;
}

/** Quantos sulcos cabem na largura de uma mecha. */
const SULCOS = 3;

export interface CabeloPronto { geometria: THREE.BufferGeometry; barro: Barro }
export function cabelo(celula: number): CabeloPronto {
  const lista = mechas(), tiras = lista.map(tira);
  const volumes: Volume[] = [
    // a calota, por baixo de tudo, aberta na testa e nas orelhas
    elipsoide([0, 0.27, -0.115], [0.755, 0.93, 0.89], 0.02),
    { ...elipsoide([0, -0.02, 0.93], [0.5, 0.62, 0.52], 0.06), tira: true },
    { ...elipsoide([0, -1.02, 0.12], [1.2, 0.98, 0.7], 0.06), tira: true },
    ...tiras.map((q): Volume => ({ c: q.c, r: q.r, k: 0.013, d: (x, y, z) => lugar(q, x, y, z)[0] })),
  ];
  const liso = new Barro(volumes);
  /** A mecha a que o ponto pertence: a mais de fora ali. */
  const dona = (x: number, y: number, z: number): readonly [number, number, number, number] => {
    let melhor = 0.04, qual = -1, t = 0, u = 0;
    tiras.forEach((q, i) => {
      if (Math.hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.r > melhor) return;
      const [d, a, b] = lugar(q, x, y, z);
      if (d < melhor) { melhor = d; qual = i; t = a; u = b; }
    });
    return [qual, t, u, melhor];
  };
  const geometria = esculpir(liso, { min: [-1.4, -1.3, -1.6], max: [1.4, 1.55, 1.2], celula });
  const P = geometria.getAttribute('position'), Nn = geometria.getAttribute('normal'), n = P.count;
  const cor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ponta = new Float32Array(n), c = new THREE.Color(), tom = new THREE.Color();
  const CLARO = new THREE.Color('#e2dddd'), SOMBRA = new THREE.Color('#66637a'), AZUL = new THREE.Color('#466a90'), FUNDO = new THREE.Color('#18294a'), p = V(), f = V();
  for (let i = 0; i < n; i++) {
    p.set(P.getX(i), P.getY(i), P.getZ(i));
    f.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i));
    const [qual, t, u] = dona(p.x, p.y, p.z), m = lista[qual], q = tiras[qual], fase = qual * 1.7;
    // o sulco dos fios: a pele afunda entre um feixe e outro, e a normal vira junto
    let fundo = 0;
    if (q && m) {
      const s = u * SULCOS + Math.sin(t * 5 + fase) * 0.35, onda = Math.cos(s * Math.PI), some = passo(0, 0.12, t) * (1 - passo(0.86, 1, t));
      fundo = (1 - onda) * 0.5 * some;
      const k = Math.min(N - 1, Math.floor(t * N)), fr = t * N - k, L = (e: number) => entre(q.lado[k * 3 + e] ?? 0, q.lado[k * 3 + 3 + e] ?? 0, fr), lado = V(L(0), L(1), L(2));
      p.addScaledVector(f, -0.07 * m.grossa * fundo);
      f.addScaledVector(lado, 0.22 * Math.sin(s * Math.PI) * some * -1 + 0.12 * Math.sin(s * Math.PI * 3.1 + fase) * some).normalize();
      P.setXYZ(i, p.x, p.y, p.z);
      Nn.setXYZ(i, f.x, f.y, f.z);
    }
    // o azul: o que a mecha tem na ponta, e tudo o que fica embaixo e por dentro
    const daPonta = m?.azul ? passo(1 - m.azul * 1.15, 1 - m.azul * 0.45, t) : 0;
    const embaixo = passo(0.02, -0.42, p.y) * passo(0.35, -0.1, p.z);
    const azul = em01(Math.max(daPonta, embaixo));
    // a sombra entre as mechas: o quanto há de cabelo logo acima deste ponto
    let ao = 0;
    for (const [passoAo, peso] of [[0.045, 0.45], [0.11, 0.35], [0.22, 0.2]] as const) ao += peso * em01(liso.d(p.x + f.x * passoAo, p.y + f.y * passoAo, p.z + f.z * passoAo) / passoAo);
    ao = entre(0.3, 1, passo(0.05, 0.95, ao));
    c.copy(CLARO).lerp(SOMBRA, em01(0.3 * fundo + 0.28 * passo(0.25, 0, t) + 0.55 * (1 - ao)));
    c.lerp(tom.copy(FUNDO).lerp(AZUL, em01(1.15 * ao - 0.45 * fundo)), azul);
    c.multiplyScalar(entre(0.42, 1, ao) * (1 - 0.34 * passo(0.62, 1, Math.abs(u))));
    c.toArray(cor, i * 3);
    ponta[i] = passo(0.25, 1, t) * 0.32;
    uv[i * 2] = u * 0.5 + fase;
    uv[i * 2 + 1] = t * 1.3;
  }
  geometria.setAttribute('ponta', new THREE.BufferAttribute(ponta, 1));
  geometria.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geometria.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geometria, barro: liso };
}
