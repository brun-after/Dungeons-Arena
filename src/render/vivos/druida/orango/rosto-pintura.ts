// A pintura do rosto do Orango (26/12/2026, D-248), numa textura só: a pele cinza, a sombra escura em volta dos olhos, o
// focinho claro, as rugas finas, os olhos castanhos e foscos e a pintura de guerra branca. As medidas são as de rosto.ts.

import * as THREE from 'three';
import { linhaDaBoca, OLHO, QUADRO_DO_ROSTO } from './rosto';
import { acaso } from './tecido';

const LADO = 512, LADOS = [-1, 1] as const;
let textura: THREE.CanvasTexture | undefined;

export function rostoPintado(): THREE.CanvasTexture {
  if (textura) return textura;
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  const q = QUADRO_DO_ROSTO, X = (x: number) => (x / q.x * 0.5 + 0.5) * LADO, Y = (y: number) => (1 - (y - q.y0) / (q.y1 - q.y0)) * LADO;
  const ex = LADO / (2 * q.x), ey = LADO / (q.y1 - q.y0);
  let sorte = 0;
  const r = () => acaso(++sorte);
  /** Uma mancha macia, em metros. */
  const mancha = (cor: string, forca: number, x: number, y: number, rx: number, ry: number, cheia = 0.25) => {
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
  /** Um traço por pontos em metros, que afina nas duas pontas. */
  const traco = (cor: string, forca: number, largura: number, pontos: readonly (readonly [number, number])[]) => {
    const [a, b, d] = pontos;
    if (!a || !b || !d) return;
    const N = 18;
    g.lineCap = 'round';
    g.strokeStyle = `rgba(${cor},${String(forca)})`;
    let antes = [X(a[0]), Y(a[1])] as const;
    for (let i = 1; i <= N; i++) {
      const t = i / N, k = 1 - t;
      const p = [X(k * k * a[0] + 2 * k * t * b[0] + t * t * d[0]), Y(k * k * a[1] + 2 * k * t * b[1] + t * t * d[1])] as const;
      g.lineWidth = Math.max(0.6, largura * ex * Math.sin(Math.PI * Math.min(0.96, Math.max(0.06, t - 0.03))));
      g.beginPath();
      g.moveTo(antes[0], antes[1]);
      g.lineTo(p[0], p[1]);
      g.stroke();
      antes = p;
    }
  };

  // A pele: a testa parda, os lados mais escuros, o focinho claro.
  g.fillStyle = '#6b625e';
  g.fillRect(0, 0, LADO, LADO);
  for (const s of LADOS) mancha('48,41,38', 0.85, s * 0.1, 0.115, 0.055, 0.075);
  mancha('66,57,53', 0.7, 0, 0.12, 0.085, 0.035);
  mancha('158,145,137', 0.95, 0, 0.064, 0.094, 0.052, 0.5);
  mancha('134,122,115', 0.85, 0, 0.008, 0.08, 0.036, 0.45);
  // A sombra dos olhos: o que dá o peso ao olhar é ela, não o volume da sobrancelha.
  mancha('22,17,16', 0.8, 0, 0.15, 0.042, 0.016);
  for (const s of LADOS) {
    mancha('20,15,14', 0.92, s * 0.046, 0.152, 0.05, 0.0215, 0.35);
    // A faixa mais escura desce para o nariz: é ela que franze o olhar.
    for (let i = 0; i < 6; i++) mancha('12,8,8', 0.7, s * (0.016 + i * 0.012), 0.1485 + i * 0.0036, 0.016, 0.0085, 0.3);
    mancha('30,24,22', 0.7, s * 0.07, 0.147, 0.036, 0.022);
    mancha('40,33,31', 0.75, s * 0.044, 0.127, 0.036, 0.02);
    mancha('146,131,121', 0.45, s * 0.04, 0.195, 0.036, 0.016);
  }
  // O grão da pele: riscos curtos que seguem o rosto para baixo e para fora.
  g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = (r() - 0.5) * 2 * q.x, y = q.y0 + r() * (q.y1 - q.y0), l = 0.003 + r() * 0.007, claro = r() > 0.5;
    g.strokeStyle = claro ? `rgba(196,178,164,${String(0.05 + r() * 0.08)})` : `rgba(20,14,12,${String(0.06 + r() * 0.12)})`;
    g.lineWidth = 0.8 + r() * 1.1;
    g.beginPath();
    g.moveTo(X(x), Y(y));
    g.lineTo(X(x + x * 0.05 + (r() - 0.5) * 0.004), Y(y - l));
    g.stroke();
  }
  const RUGA = '26,19,17';
  // As rugas da testa e as duas dobras entre as sobrancelhas.
  for (const s of LADOS) {
    traco(RUGA, 0.75, 0.0032, [[s * 0.0075, 0.212], [s * 0.013, 0.188], [s * 0.006, 0.166]]);
    traco(RUGA, 0.5, 0.0024, [[s * 0.018, 0.205], [s * 0.026, 0.196], [s * 0.022, 0.178]]);
    for (let i = 0; i < 3; i++) traco(RUGA, 0.34 - i * 0.06, 0.002, [[s * 0.006, 0.222 + i * 0.013], [s * 0.034, 0.232 + i * 0.012], [s * (0.07 - i * 0.008), 0.216 + i * 0.012]]);
    // As bolsas: arcos finos embaixo do olho.
    for (let i = 0; i < 4; i++) traco(i % 2 ? '132,118,108' : RUGA, i % 2 ? 0.3 : 0.7, 0.0018, [[s * (0.021 - i * 0.001), 0.137 - i * 0.004], [s * 0.046, 0.111 - i * 0.0065], [s * (0.072 + i * 0.004), 0.139 - i * 0.005]]);
    // As dobras que descem do nariz para a bochecha.
    for (let i = 0; i < 3; i++) traco(RUGA, 0.6 - i * 0.14, 0.0026, [[s * (0.036 + i * 0.012), 0.114 + i * 0.002], [s * (0.06 + i * 0.01), 0.104 + i * 0.002], [s * (0.074 + i * 0.008), 0.072 + i * 0.008]]);
    // Os vincos do lábio de cima.
    for (let i = 0; i < 9; i++) traco(RUGA, 0.26, 0.0014, [[s * (0.006 + i * 0.0062), 0.082 - i * 0.0012], [s * (0.008 + i * 0.0072), 0.07 - i * 0.002], [s * (0.009 + i * 0.0076), linhaDaBoca(0.009 + i * 0.0076) + 0.004]]);
  }
  traco(RUGA, 0.5, 0.0018, [[0, 0.092], [0.0006, 0.074], [0, 0.052]]);
  // O nariz: a almofada clara, o contorno das abas e as narinas.
  mancha('146,132,123', 0.75, 0, 0.108, 0.034, 0.013, 0.4);
  for (const s of LADOS) {
    traco(RUGA, 0.75, 0.0026, [[s * 0.018, 0.12], [s * 0.043, 0.114], [s * 0.03, 0.09]]);
    mancha('8,5,5', 1, s * 0.0138, 0.0985, 0.0105, 0.0075, 0.6);
  }
  // Os olhos: pálpebra escura, globo castanho fosco e a pupila. Sem ponto de luz.
  for (const s of LADOS) {
    mancha('10,7,7', 1, s * OLHO.x, OLHO.y, 0.0165, 0.0115, 0.6);
    g.save();
    g.beginPath();
    // A pálpebra de cima corta o olho numa reta que desce para o nariz: é o que fecha o olhar.
    g.moveTo(X(s * (OLHO.x - 0.0135)), Y(OLHO.y - 0.0035));
    g.quadraticCurveTo(X(s * OLHO.x), Y(OLHO.y + 0.0025), X(s * (OLHO.x + 0.013)), Y(OLHO.y + 0.004));
    g.quadraticCurveTo(X(s * (OLHO.x + 0.003)), Y(OLHO.y - 0.0105), X(s * (OLHO.x - 0.0135)), Y(OLHO.y - 0.0035));
    g.clip();
    g.fillStyle = '#3a2e27';
    g.fillRect(0, 0, LADO, LADO);
    mancha('90,57,34', 1, s * OLHO.x, OLHO.y - 0.0008, 0.0068, 0.0068, 0.72);
    mancha('10,6,5', 1, s * OLHO.x, OLHO.y - 0.0008, 0.0033, 0.0033, 0.6);
    g.restore();
  }
  // A boca: a linha escura entre os lábios.
  g.strokeStyle = 'rgba(14,9,9,.95)';
  for (const [largura, forca] of [[0.0085, 0.35], [0.0045, 0.95]] as const) {
    g.lineWidth = largura * ey;
    g.globalAlpha = forca;
    g.beginPath();
    for (let i = -20; i <= 20; i++) {
      const x = i / 20 * 0.076;
      if (i === -20) g.moveTo(X(x), Y(linhaDaBoca(x)));
      else g.lineTo(X(x), Y(linhaDaBoca(x)));
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // A pintura de guerra, passada com os dedos: gasta, com o grão da pele aparecendo.
  const dedo = (de: readonly [number, number], meio: readonly [number, number], ate: readonly [number, number], largura: number) => {
    for (let i = 0; i < 26; i++) {
      const d = (i / 25 - 0.5) * largura, e = (r() - 0.5) * 0.006;
      traco('226,220,205', 0.3 + r() * 0.5, 0.0022, [[de[0] + d * 0.8, de[1] + e], [meio[0] + d, meio[1] + e], [ate[0] + d * 0.8, ate[1] + e]]);
    }
  };
  for (const s of LADOS) {
    dedo([s * 0.034, 0.24], [s * 0.028, 0.218], [s * 0.04, 0.194], 0.013);
    dedo([s * 0.071, 0.122], [s * 0.077, 0.111], [s * 0.074, 0.094], 0.01);
    dedo([s * 0.084, 0.116], [s * 0.088, 0.105], [s * 0.084, 0.091], 0.007);
  }
  dedo([0, 0.25], [0, 0.235], [0, 0.216], 0.005);
  // A primeira linha é o escuro de dentro da boca (a dobra dos lábios lê dela).
  g.fillStyle = '#120b0a';
  g.fillRect(0, LADO - 6, LADO, 6);
  textura = new THREE.CanvasTexture(c);
  textura.name = 'orango:rosto';
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}
