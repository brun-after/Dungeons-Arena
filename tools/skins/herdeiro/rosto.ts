// O rosto do Herdeiro Carmesim (28/12/2026, D-260): crânio, face, orelhas e pescoço numa malha só (escultor.ts), com a
// expressão da arte (a pintura é de src/render/vivos/herdeiro/pintura.ts): o queixo baixo, a sobrancelha descida para o nariz, o olho azul semicerrado e a boca fechada, séria.
// As medidas são em meias alturas da cabeça, com a origem no centro dela: o queixo em y = -1, o alto do crânio em y = 1,
// x para a esquerda dele, z para a frente. A forma vem dos volumes; a pele, os olhos e a boca, da pintura.

import * as THREE from 'three';
import { BOCA, OLHO, QUADRO } from '../../../src/render/vivos/herdeiro/pintura';
import { Barro, capsula, elipsoide, esculpir, ler, sino, type P3, type Tabela, type Volume } from './escultor';

/** Em cada altura: a meia largura, a frente, as costas e o meio (onde a face é mais larga). */
const FACE: Tabela = [
  [-1.0, 0.13, 0.7, 0.42, 0.57], [-0.95, 0.205, 0.765, 0.26, 0.5], [-0.86, 0.3, 0.785, 0.08, 0.4], [-0.74, 0.385, 0.782, -0.08, 0.28], [-0.6, 0.462, 0.785, -0.24, 0.16],
  [-0.42, 0.53, 0.795, -0.44, 0.05], [-0.2, 0.585, 0.8, -0.6, -0.01], [0, 0.62, 0.785, -0.72, -0.04], [0.2, 0.635, 0.795, -0.78, -0.05], [0.5, 0.56, 0.64, -0.68, -0.06],
];
const DOIS = [1, -1] as const;

function face(): Volume {
  return {
    k: 0.06, c: [0, 0, 0], r: 1.35,
    d: (x, y, z) => {
      const alto = Math.max(-1, Math.min(0.5, y)), w = ler(FACE, alto, 1), meio = ler(FACE, alto, 4), f = z > meio ? ler(FACE, alto, 2) - meio : meio - ler(FACE, alto, 3);
      // o plano da face: cheio na testa, em quilha no queixo
      const n = 2.1;
      const q = Math.pow(Math.pow(Math.abs(x) / w, n) + Math.pow(Math.abs(z - meio) / f, n), 1 / n), plano = (q - 1) * Math.min(w, f) * 0.86;
      const fora = y < -1 ? -1 - y : y > 0.5 ? y - 0.5 : 0;
      return fora > 0 ? Math.hypot(Math.max(0, plano), fora) : plano;
    },
  };
}

/** A orelha: a concha com a borda enrolada, o lóbulo e a cova, inclinada para trás. */
function orelha(s: number): Volume[] {
  const p = (x: number, y: number, z: number): P3 => [s * x, y, z];
  const curva = new THREE.CatmullRomCurve3([p(0.668, -0.03, 0.0), p(0.69, 0.05, -0.02), p(0.722, 0.09, -0.08), p(0.75, 0.065, -0.155), p(0.762, -0.02, -0.2), p(0.745, -0.13, -0.2), p(0.71, -0.25, -0.14), p(0.678, -0.33, -0.085)].map((q) => new THREE.Vector3(...q)));
  const borda = curva.getPoints(16).map((q): P3 => [q.x, q.y, q.z]);
  return [
    elipsoide(p(0.685, -0.13, -0.1), [0.05, 0.215, 0.13], 0.05, [-0.18, s * 0.42, s * -0.14]),
    { ...elipsoide(p(0.748, -0.1, -0.075), [0.05, 0.13, 0.07], 0.03, [-0.18, s * 0.42, s * -0.14]), tira: true },
    ...borda.slice(1).map((b, i) => capsula(borda[i] ?? b, b, 0.023, 0.023, 0.03)),
    capsula(p(0.692, -0.13, -0.13), p(0.71, -0.03, -0.135), 0.016, 0.016, 0.03), capsula(p(0.71, -0.03, -0.135), p(0.712, 0.04, -0.1), 0.016, 0.012, 0.03),
    elipsoide(p(0.672, -0.32, -0.085), [0.036, 0.055, 0.042], 0.03),
  ];
}

/** O barro da cabeça; `base` é onde o pescoço entra na gola. */
export function barroDoRosto(base: P3): Barro {
  const v: Volume[] = [face(), elipsoide([0, 0.22, -0.08], [0.665, 0.76, 0.84], 0.34)];
  const [bx, by, bz] = base;
  v.push(capsula([0, -0.62, -0.22], [bx, by, bz], 0.29, 0.35, 0.3));
  // a bochecha cheia de quem é novo: sem ela, a sombra entre a maçã e a mandíbula parecia barba
  for (const s of [1, -1]) v.push(elipsoide([s * 0.34, -0.42, 0.42], [0.165, 0.2, 0.205], 0.3));
  for (const s of DOIS) {
    // o arco da sobrancelha, a cova e o globo do olho, a maçã
    v.push(capsula([s * 0.12, 0.05, 0.775], [s * 0.42, 0.15, 0.6], 0.045, 0.02, 0.2));
    v.push({ ...elipsoide([s * 0.255, -0.085, 0.93], [0.17, 0.085, 0.18], 0.22), tira: true });
    v.push(elipsoide([s * 0.262, -0.09, 0.585], [0.155, 0.12, 0.135], 0.12));
    v.push(elipsoide([s * 0.36, -0.23, 0.47], [0.13, 0.08, 0.17], 0.32));
    // o músculo do pescoço, da orelha à clavícula
    v.push(capsula([s * 0.3, -0.75, -0.18], [bx + s * 0.09, by, bz + 0.31], 0.08, 0.07, 0.26));
    v.push(...orelha(s));
  }
  // o nariz: a ponte reta, que nasce da testa, a ponta e as abas
  v.push(capsula([0, 0.05, 0.75], [0, -0.3, 0.865], 0.036, 0.046, 0.15), elipsoide([0, -0.33, 0.885], [0.05, 0.046, 0.066], 0.05));
  for (const s of DOIS) v.push(elipsoide([s * 0.056, -0.365, 0.83], [0.032, 0.032, 0.066], 0.032));
  // os lábios, que acompanham a volta dos dentes, o queixo e o pomo do pescoço
  v.push(elipsoide([0, BOCA + 0.026, 0.74], [0.125, 0.032, 0.076], 0.05), elipsoide([0, BOCA - 0.046, 0.735], [0.1, 0.036, 0.078], 0.05));
  v.push(elipsoide([0, -0.875, 0.68], [0.11, 0.075, 0.11], 0.16), elipsoide([bx * 0.5, -1.3, bz * 0.4 + 0.2], [0.05, 0.09, 0.06], 0.2));
  return new Barro(v, (x, y, z) => {
    if (z < 0.4) return 0;
    const m = Math.abs(x);
    let d = 0.02 * sino(y - BOCA + 0.006 + 0.25 * x * x, 0.016) * sino(x, 0.13);
    d += 0.012 * sino(x, 0.028) * sino(y + 0.49, 0.05);
    // o vinco entre as sobrancelhas
    d += 0.008 * sino(m - 0.035, 0.012) * sino(y - 0.1, 0.05);
    d += 0.01 * sino(y + 0.735, 0.03) * sino(x, 0.1);
    return d;
  }, 0.03);
}


export function rosto(base: P3, celula: number): { barro: Barro; geometria: THREE.BufferGeometry } {
  const barro = barroDoRosto(base);
  const geometria = esculpir(barro, { min: [-0.86, base[1] - 0.1, Math.min(-0.98, base[2] - 0.5)], max: [0.86, 1.04, 1.06], celula });
  const P = geometria.getAttribute('position'), uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    // para trás, a pintura escorrega até a pele lisa da beira: a nuca e o pescoço não repetem a face
    const x = P.getX(i), m = Math.min(0.785, Math.abs(x) + Math.max(0, 0.36 - P.getZ(i)) * 0.6);
    uv.set([0.5 + (Math.sign(x) || 1) * m / QUADRO.x / 2, Math.max(0.004, (P.getY(i) - QUADRO.y0) / (QUADRO.y1 - QUADRO.y0))], i * 2);
  }
  geometria.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { barro, geometria };
}
