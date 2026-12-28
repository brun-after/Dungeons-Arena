// A pintura do rosto do Herdeiro Carmesim (28/12/2026, D-260), sobre a malha esculpida em tools/skins/herdeiro/rosto.ts. As
// medidas são as dela: meias alturas da cabeça, com a origem no centro, x para a esquerda dele e y para cima.

import * as THREE from 'three';

/** Onde ficam os olhos e a boca (a malha tem o relevo deles no mesmo lugar) e o retângulo da pintura, visto de frente. */
export const OLHO = { x: 0.262, y: -0.075 } as const;
export const BOCA = -0.615;
export const QUADRO = { x: 0.8, y0: -1.15, y1: 0.85 } as const;
const DOIS = [1, -1] as const;

type Ponto = readonly [number, number];
let pintura: THREE.CanvasTexture | undefined;
/** A pele clara, a sombra das covas, os olhos, as sobrancelhas e a boca, numa pintura só. */
export function rostoPintado(LADO = 2048): THREE.CanvasTexture {
  if (pintura) return pintura;
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  const X = (x: number) => (0.5 + x / QUADRO.x / 2) * LADO, Y = (y: number) => (1 - (y - QUADRO.y0) / (QUADRO.y1 - QUADRO.y0)) * LADO;
  const ex = LADO / (2 * QUADRO.x), ey = LADO / (QUADRO.y1 - QUADRO.y0);
  const mancha = (cor: string, forca: number, x: number, y: number, rx: number, ry: number, cheia = 0.15, giro = 0) => {
    g.save();
    g.translate(X(x), Y(y));
    g.rotate(giro);
    g.scale(rx * ex, ry * ey);
    const d = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    d.addColorStop(0, `rgba(${cor},${String(forca)})`);
    d.addColorStop(cheia, `rgba(${cor},${String(forca)})`);
    d.addColorStop((1 + cheia) / 2, `rgba(${cor},${String(forca * 0.42)})`);
    d.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = d;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  /** Um traço que nasce com `comeco` da largura, engrossa e afina na ponta. */
  const traco = (cor: string, forca: number, largura: number, [a, b, d]: readonly [Ponto, Ponto, Ponto], comeco = 0.15, cauda = 2.4) => {
    const N = 40, topo: Ponto[] = [], fundo: Ponto[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, k = 1 - t, w = largura / 2 * (comeco + (1 - comeco) * Math.min(1, t * 2.2)) * Math.min(1, (1 - t) * cauda);
      const x = k * k * a[0] + 2 * k * t * b[0] + t * t * d[0], y = k * k * a[1] + 2 * k * t * b[1] + t * t * d[1];
      topo.push([X(x), Y(y + w)]);
      fundo.unshift([X(x), Y(y - w)]);
    }
    g.fillStyle = `rgba(${cor},${String(forca)})`;
    g.beginPath();
    for (const [x, y] of [...topo, ...fundo]) g.lineTo(x, y);
    g.fill();
  };

  // A pele: clara e um pouco rosada, mais quente nas bordas, no nariz e nas maçãs, mais fria na mandíbula.
  g.fillStyle = '#cf9d86';
  g.fillRect(0, 0, LADO, LADO);
  mancha('226,184,162', 0.75, 0, 0.3, 0.5, 0.4, 0.3);
  mancha('224,181,159', 0.7, 0, -0.35, 0.42, 0.55, 0.3);
  mancha('158,104,90', 0.55, 0, -1.04, 0.7, 0.2);
  for (const s of DOIS) {
    mancha('172,112,94', 0.55, s * 0.66, -0.3, 0.24, 0.8);
    mancha('196,108,96', 0.28, s * 0.36, -0.28, 0.2, 0.12);
    mancha('244,208,190', 0.45, s * 0.36, -0.2, 0.13, 0.04, 0.2, s * -0.3);
    mancha('176,146,146', 0.22, s * 0.34, -0.74, 0.22, 0.17);
    mancha('186,92,86', 0.4, s * 0.7, -0.12, 0.09, 0.2);
  }
  // O sombreado da pele, bem fino.
  let semente = 7;
  const r = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(150,84,70,0.035)' : 'rgba(255,238,226,0.05)';
    const t = 1 + r() * 3 * (LADO / 2048);
    g.fillRect(r() * LADO, r() * LADO, t, t);
  }

  for (const s of DOIS) {
    const p = (x: number, y: number): Ponto => [s * x, y];
    // A cova: funda junto ao nariz e sob a sobrancelha, com um tom frio embaixo do olho.
    mancha('132,78,74', 0.46, s * 0.2, 0.01, 0.17, 0.075, 0.1, s * -0.15);
    mancha('122,66,64', 0.5, s * 0.115, -0.03, 0.06, 0.1);
    mancha('142,92,96', 0.3, s * 0.27, -0.165, 0.16, 0.045);
    // O olho: estreito e baixo, com a pálpebra pesada e o canto de fora mais alto.
    const de = p(0.13, -0.137), ate = p(0.412, -0.066);
    g.save();
    g.beginPath();
    g.moveTo(X(de[0]), Y(de[1]));
    g.bezierCurveTo(X(s * 0.175), Y(-0.074), X(s * 0.3), Y(-0.034), X(ate[0]), Y(ate[1]));
    g.bezierCurveTo(X(s * 0.35), Y(-0.138), X(s * 0.215), Y(-0.158), X(de[0]), Y(de[1]));
    g.clip();
    g.fillStyle = '#b4aeb8';
    g.fillRect(0, 0, LADO, LADO);
    const ix = s * (OLHO.x + 0.004), iy = OLHO.y - 0.022;
    mancha('10,26,62', 1, ix, iy, 0.076, 0.08, 0.9);
    mancha('20,58,118', 1, ix, iy, 0.064, 0.067, 0.8);
    mancha('70,142,204', 0.85, ix, iy - 0.028, 0.044, 0.03, 0.25);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, r0 = 0.026, r1 = 0.058;
      g.strokeStyle = i % 2 ? 'rgba(160,220,255,0.35)' : 'rgba(8,30,80,0.35)';
      g.lineWidth = LADO / 900;
      g.beginPath(); g.moveTo(X(ix + Math.cos(a) * r0), Y(iy + Math.sin(a) * r0)); g.lineTo(X(ix + Math.cos(a) * r1), Y(iy + Math.sin(a) * r1)); g.stroke();
    }
    mancha('4,8,20', 1, ix, iy, 0.027, 0.03, 0.8);
    // a sombra da pálpebra de cima e o reflexo
    mancha('20,14,26', 0.92, s * 0.27, -0.05, 0.2, 0.055, 0.4, s * -0.2);
    mancha('255,255,255', 0.95, ix + 0.02, iy + 0.006, 0.011, 0.012, 0.55);
    mancha('196,128,124', 0.7, s * 0.137, -0.122, 0.024, 0.02);
    g.restore();
    // Os cílios: a linha de cima, pesada, com a ponta para fora; a de baixo, fina; e a dobra.
    traco('26,18,26', 0.97, 0.036, [p(0.122, -0.14), p(0.255, 0.012), p(0.45, -0.05)], 0.4, 2.6);
    traco('26,18,26', 0.9, 0.018, [p(0.37, -0.05), p(0.425, -0.05), p(0.48, -0.012)], 0.8, 1.6);
    traco('74,42,44', 0.75, 0.011, [p(0.17, -0.147), p(0.3, -0.163), p(0.415, -0.062)]);
    traco('120,68,62', 0.75, 0.011, [p(0.15, -0.085), p(0.27, 0.018), p(0.44, -0.022)]);
    // A sobrancelha: descida para o nariz, cheia, fio a fio, no cinza azulado do cabelo.
    traco('74,80,102', 0.62, 0.052, [p(0.092, 0.045), p(0.27, 0.15), p(0.475, 0.135)], 0.75, 2);
    for (let i = 0; i < 90; i++) {
      const t = i / 90, x = 0.092 + 0.375 * t, base = 0.045 + 0.21 * t - 0.12 * t * t, alto = 0.05 * (1 - 0.72 * t) * (0.65 + r() * 0.6), inclina = 0.012 + 0.045 * t;
      traco(r() < 0.6 ? '52,56,76' : '150,158,180', 0.75, 0.0075, [p(x, base - alto * 0.42), p(x + inclina * 0.4, base + alto * 0.1), p(x + inclina, base + alto * 0.5)], 0.9, 1.4);
    }
    // O nariz: a sombra do lado da ponte, a aba e a narina.
    traco('160,100,86', 0.4, 0.042, [p(0.085, -0.02), p(0.052, -0.18), p(0.088, -0.35)]);
    traco('128,72,64', 0.3, 0.014, [p(0.082, -0.315), p(0.11, -0.362), p(0.068, -0.39)]);
    mancha('66,28,28', 0.92, s * 0.033, -0.395, 0.021, 0.011, 0.4);
  }
  mancha('246,212,194', 0.7, 0, -0.14, 0.024, 0.19);
  mancha('248,214,198', 0.7, 0, -0.315, 0.032, 0.028);
  mancha('214,132,118', 0.3, 0, -0.37, 0.085, 0.05);
  mancha('140,84,76', 0.5, 0, -0.43, 0.075, 0.026);

  // A boca: fechada e reta, com os cantos um pouco caídos.
  mancha('146,92,84', 0.42, 0, BOCA - 0.115, 0.12, 0.028);
  mancha('238,198,180', 0.35, 0, -0.86, 0.11, 0.07);
  const labio = (cor: string, desenho: () => void) => { g.fillStyle = cor; g.beginPath(); desenho(); g.fill(); };
  const canto = BOCA - 0.012;
  labio('rgba(184,104,98,0.85)', () => {
    g.moveTo(X(-0.165), Y(canto));
    g.bezierCurveTo(X(-0.1), Y(BOCA + 0.028), X(-0.045), Y(BOCA + 0.054), X(0), Y(BOCA + 0.036));
    g.bezierCurveTo(X(0.045), Y(BOCA + 0.054), X(0.1), Y(BOCA + 0.028), X(0.165), Y(canto));
    g.quadraticCurveTo(X(0), Y(BOCA + 0.004), X(-0.165), Y(canto));
  });
  labio('rgba(204,130,120,0.8)', () => {
    g.moveTo(X(-0.14), Y(canto));
    g.quadraticCurveTo(X(0), Y(BOCA + 0.004), X(0.14), Y(canto));
    g.bezierCurveTo(X(0.075), Y(BOCA - 0.088), X(-0.075), Y(BOCA - 0.088), X(-0.14), Y(canto));
  });
  mancha('240,186,176', 0.55, 0, BOCA - 0.045, 0.06, 0.016);
  for (const s of DOIS) {
    traco('84,34,38', 0.95, 0.015, [[0, BOCA - 0.002], [s * 0.09, BOCA + 0.004], [s * 0.185, canto - 0.012]], 1);
    mancha('130,72,68', 0.45, s * 0.19, canto - 0.012, 0.03, 0.03);
  }

  pintura = new THREE.CanvasTexture(c);
  pintura.name = 'herdeiro:rosto';
  pintura.colorSpace = THREE.SRGBColorSpace;
  pintura.anisotropy = 8;
  return pintura;
}
