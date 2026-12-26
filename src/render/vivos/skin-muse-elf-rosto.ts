// O rosto da Muse Elf (26/12/2026, D-250): uma superfície só, da testa ao pescoço, no lugar da esfera com olhos de bolinha e
// uma caixa de boca. A forma sai de duas tabelas (a largura e a frente em cada altura) e de `relevo`, uma soma de ondas
// suaves: a cova dos olhos, o nariz fino, a maçã, os lábios, o queixo. Os olhos, as sobrancelhas, os lábios e a cor da pele
// são da pintura. As medidas são em raios da cabeça, com a origem no centro dela: x para o lado, y para cima, z para a
// frente. É o mesmo processo do rosto do Orango (D-248).

import * as THREE from 'three';
import { mix, suave } from './skin-ceifador';
import { seg } from './sombrio-base';

/** O retângulo da pintura. */
const QUADRO = { x: 0.7, y0: -1, y1: 0.9 } as const;
const OLHO = { x: 0.268, y: -0.1 } as const;
const BOCA_Y = -0.585;
const LADOS = [-1, 1] as const;

type Tabela = readonly (readonly [number, number])[];
/** A meia largura e a frente do rosto em cada altura: a testa alta, a maçã larga e o queixo fino. */
const LARGURA: Tabela = [[-0.95, 0.1], [-0.88, 0.2], [-0.76, 0.32], [-0.58, 0.45], [-0.36, 0.55], [-0.1, 0.61], [0.15, 0.63], [0.4, 0.62], [0.65, 0.55], [0.85, 0.42]];
const FRENTE: Tabela = [[-0.95, 0.72], [-0.87, 0.835], [-0.74, 0.85], [-0.62, 0.845], [-0.45, 0.875], [-0.2, 0.9], [0, 0.905], [0.15, 0.93], [0.4, 0.92], [0.65, 0.81], [0.85, 0.62]];
/** Do queixo para trás, por baixo, até entrar no pescoço: a altura, a meia largura e a frente. */
const SOB_O_QUEIXO = [[-0.945, 0.2, 0.52], [-0.9, 0.31, 0.32], [-0.84, 0.34, 0.12]] as const;
/** Onde o rosto acaba dos lados (a linha das orelhas, sob o cabelo). */
const FUNDO = 0.1;

const sino = (d: number, largura: number): number => Math.exp(-((d / largura) ** 2));
/** Lê a tabela por uma curva que passa nos pontos sem parar neles (parando, o rosto saía em degraus). */
function ler(tabela: Tabela, y: number): number {
  const n = tabela.length, em = (i: number) => tabela[Math.min(n - 1, Math.max(0, i))] ?? [0, 0];
  let i = 0;
  while (i < n - 2 && y > em(i + 1)[0]) i++;
  const [y0, v0] = em(i), [y1, v1] = em(i + 1), [ya, va] = em(i - 1), [yb, vb] = em(i + 2), passo = y1 - y0;
  const t = Math.min(1, Math.max(0, (y - y0) / passo)), sai = (v1 - va) / (y1 - ya) * passo, entra = (vb - v0) / (yb - y0) * passo;
  return ((2 * t - 3) * t * t + 1) * v0 + ((t - 2) * t + 1) * t * sai + (3 - 2 * t) * t * t * v1 + (t - 1) * t * t * entra;
}

/** O que sai e o que entra na superfície lisa, em cada ponto. */
function relevo(x: number, y: number): number {
  const m = Math.abs(x);
  // o nariz: nasce entre os olhos, afina na ponte e acaba numa ponta pequena, com as abas dos lados
  const ponte = suave(0.06, -0.33, y) * (1 - suave(-0.345, -0.42, y));
  let z = 0.17 * ponte * sino(x, 0.05 + 0.03 * ponte);
  z += 0.04 * sino(Math.hypot(x, (y + 0.33) * 1.1), 0.06);
  z += 0.035 * sino(m - 0.066, 0.034) * sino(y + 0.355, 0.04);
  // a cova dos olhos, o globo dentro dela e o arco da sobrancelha
  z -= 0.06 * sino(m - 0.25, 0.14) * sino(y + 0.07, 0.1);
  z += 0.035 * sino(Math.hypot(m - OLHO.x, (y - OLHO.y) * 1.6), 0.12);
  z += 0.025 * sino(m - 0.25, 0.2) * sino(y - 0.12, 0.07);
  z += 0.04 * sino(m - 0.36, 0.15) * sino(y + 0.24, 0.15);
  // os lábios, com o vinco da boca entre eles, e o queixo
  z += 0.045 * sino(x, 0.15) * sino(y - BOCA_Y - 0.04, 0.035) + 0.05 * sino(x, 0.12) * sino(y - BOCA_Y + 0.05, 0.045);
  z -= 0.03 * sino(x, 0.15) * sino(y - BOCA_Y, 0.014);
  return z + 0.035 * sino(x, 0.12) * sino(y + 0.84, 0.08);
}

/** A malha do rosto, na medida da cabeça (`raio`); a origem é o centro dela. */
export function rostoDaMuseElf(raio: number): THREE.Mesh {
  const colunas = seg(38, 16), linhas = seg(42, 18), total = linhas + SOB_O_QUEIXO.length, cols = colunas + 1;
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i <= total; i++) {
    const baixo = SOB_O_QUEIXO[i - linhas - 1];
    const y = baixo?.[0] ?? mix(0.85, -0.95, i / linhas), largo = baixo?.[1] ?? ler(LARGURA, y), frente = baixo?.[2] ?? ler(FRENTE, y);
    for (let j = 0; j < cols; j++) {
      // mais colunas no meio, onde estão o nariz e os olhos
      const k = (j / colunas) * 2 - 1, a = k * (0.74 + 0.26 * k * k) * 1.85;
      const x = largo * Math.sign(k) * Math.pow(Math.abs(Math.sin(a)), 0.94), c = Math.cos(a);
      const z = FUNDO + (frente - FUNDO) * Math.sign(c) * Math.pow(Math.abs(c), 0.85) + (baixo ? 0 : relevo(x, y) * Math.max(0, c));
      pos.push(x * raio, y * raio, z * raio);
      uv.push(0.5 + x / QUADRO.x / 2, baixo ? 0.012 : (y - QUADRO.y0) / (QUADRO.y1 - QUADRO.y0));
      if (i === total || j === colunas) continue;
      const q = i * cols + j;
      indices.push(q, q + cols, q + 1, q + 1, q + cols, q + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rostoPintado(), roughness: 0.6 }));
}

const LADO = 512;
let pintura: THREE.CanvasTexture | undefined;

/** A pele, os olhos azuis, as sobrancelhas e os lábios, numa pintura só. */
function rostoPintado(): THREE.CanvasTexture {
  if (pintura) return pintura;
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  const X = (x: number) => (0.5 + x / QUADRO.x / 2) * LADO, Y = (y: number) => (1 - (y - QUADRO.y0) / (QUADRO.y1 - QUADRO.y0)) * LADO;
  const ex = LADO / (2 * QUADRO.x), ey = LADO / (QUADRO.y1 - QUADRO.y0);
  /** Uma mancha macia; `cheia` é até onde ela não enfraquece. */
  const mancha = (cor: string, forca: number, x: number, y: number, rx: number, ry: number, cheia = 0.2) => {
    g.save();
    g.translate(X(x), Y(y));
    g.scale(rx * ex, ry * ey);
    const d = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    d.addColorStop(0, `rgba(${cor},${String(forca)})`);
    d.addColorStop(cheia, `rgba(${cor},${String(forca)})`);
    d.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = d;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  type Ponto = readonly [number, number];
  /** Um traço curvo (de, meio, até) que engrossa até `largura` e afina na ponta; `comeco` é a grossura de partida. */
  const traco = (cor: string, forca: number, largura: number, [a, b, d]: readonly [Ponto, Ponto, Ponto], comeco = 0.15) => {
    const N = 26, topo: Ponto[] = [], fundo: Ponto[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, k = 1 - t, w = largura / 2 * Math.max(0, mix(comeco, 1, Math.min(1, t * 2.2)) * Math.min(1, (1 - t) * 2.4));
      const x = k * k * a[0] + 2 * k * t * b[0] + t * t * d[0], y = k * k * a[1] + 2 * k * t * b[1] + t * t * d[1];
      topo.push([X(x), Y(y + w)]);
      fundo.unshift([X(x), Y(y - w)]);
    }
    g.fillStyle = `rgba(${cor},${String(forca)})`;
    g.beginPath();
    for (const [x, y] of [...topo, ...fundo]) g.lineTo(x, y);
    g.fill();
  };

  // A pele: a testa e o meio claros, os lados e a volta do queixo mais quentes, a maçã corada.
  g.fillStyle = '#e9b89a';
  g.fillRect(0, 0, LADO, LADO);
  mancha('249,214,190', 0.75, 0, 0.35, 0.42, 0.34, 0.3);
  mancha('246,206,180', 0.6, 0, -0.35, 0.36, 0.5, 0.3);
  for (const s of LADOS) {
    mancha('176,112,84', 0.5, s * 0.66, -0.3, 0.24, 0.75);
    mancha('224,118,104', 0.3, s * 0.37, -0.27, 0.2, 0.13);
    mancha('255,226,206', 0.5, s * 0.33, -0.2, 0.14, 0.05);
  }
  mancha('168,104,80', 0.55, 0, -1, 0.5, 0.1);

  for (const s of LADOS) {
    // A sombra da cova, mais funda no canto do nariz, e a pálpebra.
    mancha('168,98,76', 0.42, s * 0.25, -0.02, 0.2, 0.1);
    mancha('150,84,66', 0.4, s * 0.125, -0.05, 0.07, 0.09);
    mancha('176,108,86', 0.32, s * 0.27, -0.2, 0.17, 0.05);
    // O olho amendoado, com o canto de fora mais alto.
    const dentro: Ponto = [s * 0.128, -0.128], fora: Ponto = [s * 0.42, -0.07];
    g.save();
    g.beginPath();
    g.moveTo(X(dentro[0]), Y(dentro[1]));
    g.bezierCurveTo(X(s * 0.18), Y(0.005), X(s * 0.33), Y(0.03), X(fora[0]), Y(fora[1]));
    g.bezierCurveTo(X(s * 0.36), Y(-0.19), X(s * 0.2), Y(-0.205), X(dentro[0]), Y(dentro[1]));
    g.clip();
    g.fillStyle = '#efe9e8';
    g.fillRect(0, 0, LADO, LADO);
    const iris = [OLHO.x, OLHO.y + 0.004] as const;
    mancha('16,38,84', 1, s * iris[0], iris[1], 0.088, 0.1, 0.86);
    mancha('52,122,204', 1, s * iris[0], iris[1], 0.073, 0.085, 0.7);
    mancha('142,200,244', 0.85, s * iris[0], iris[1] - 0.035, 0.05, 0.045);
    mancha('8,12,24', 1, s * iris[0], iris[1], 0.032, 0.04, 0.75);
    // A sombra da pálpebra sobre o olho, e um reflexo pequeno, do mesmo lado nos dois.
    mancha('48,34,48', 0.7, s * 0.27, 0.0, 0.2, 0.055, 0.3);
    mancha('255,255,255', 0.9, s * iris[0] + 0.024, iris[1] + 0.026, 0.014, 0.016, 0.5);
    g.restore();
    // Os cílios: a linha de cima cheia, com a ponta para fora, a de baixo fina, e a dobra da pálpebra.
    traco('44,24,20', 0.95, 0.044, [dentro, [s * 0.25, 0.085], [s * 0.47, -0.035]], 0.3);
    traco('96,54,42', 0.7, 0.014, [[s * 0.16, -0.165], [s * 0.3, -0.215], [s * 0.42, -0.085]]);
    traco('140,80,58', 0.7, 0.014, [[s * 0.15, -0.02], [s * 0.27, 0.1], [s * 0.44, 0.02]]);
    // A sobrancelha: fina, alta, arqueada, no louro escuro do cabelo.
    traco('132,86,36', 0.9, 0.038, [[s * 0.115, 0.1], [s * 0.3, 0.235], [s * 0.49, 0.105]], 0.6);
    // O nariz: a sombra dos lados da ponte, a aba e a narina.
    traco('186,118,90', 0.35, 0.045, [[s * 0.075, 0.03], [s * 0.05, -0.15], [s * 0.085, -0.34]]);
    traco('150,84,66', 0.55, 0.014, [[s * 0.088, -0.315], [s * 0.118, -0.365], [s * 0.076, -0.392]]);
    mancha('92,42,36', 0.9, s * 0.042, -0.39, 0.026, 0.014, 0.4);
  }
  // O brilho da ponte e da ponta do nariz, e a sombra embaixo dele.
  mancha('255,232,214', 0.7, 0, -0.12, 0.028, 0.2);
  mancha('255,226,210', 0.7, 0, -0.315, 0.04, 0.035);
  mancha('172,104,82', 0.4, 0, -0.435, 0.085, 0.035);
  mancha('172,104,82', 0.45, 0, BOCA_Y - 0.13, 0.12, 0.032);
  mancha('252,216,194', 0.5, 0, -0.82, 0.12, 0.07);

  // Os lábios: o de cima com o arco no meio, o de baixo mais claro e cheio, e o vinco com os cantos de leve para cima.
  const labio = (cor: string, desenho: () => void) => {
    g.fillStyle = cor;
    g.beginPath();
    desenho();
    g.fill();
  };
  const canto = BOCA_Y + 0.012;
  labio('#bf5560', () => {
    g.moveTo(X(-0.18), Y(canto));
    g.bezierCurveTo(X(-0.1), Y(BOCA_Y + 0.05), X(-0.05), Y(BOCA_Y + 0.078), X(0), Y(BOCA_Y + 0.05));
    g.bezierCurveTo(X(0.05), Y(BOCA_Y + 0.078), X(0.1), Y(BOCA_Y + 0.05), X(0.18), Y(canto));
    g.quadraticCurveTo(X(0), Y(BOCA_Y - 0.02), X(-0.18), Y(canto));
  });
  labio('#d2717a', () => {
    g.moveTo(X(-0.165), Y(canto - 0.004));
    g.quadraticCurveTo(X(0), Y(BOCA_Y - 0.018), X(0.165), Y(canto - 0.004));
    g.bezierCurveTo(X(0.09), Y(BOCA_Y - 0.115), X(-0.09), Y(BOCA_Y - 0.115), X(-0.165), Y(canto - 0.004));
  });
  mancha('246,176,176', 0.6, 0, BOCA_Y - 0.045, 0.07, 0.02);
  for (const s of LADOS) traco('104,34,44', 0.9, 0.018, [[0, BOCA_Y - 0.002], [s * 0.1, BOCA_Y - 0.006], [s * 0.195, canto + 0.004]], 1);

  pintura = new THREE.CanvasTexture(c);
  pintura.name = 'muse-elf:rosto';
  pintura.colorSpace = THREE.SRGBColorSpace;
  pintura.anisotropy = 4;
  return pintura;
}
