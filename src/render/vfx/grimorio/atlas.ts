// Matrizes do palco do Grimório. Os traços claros recebem a cor da matéria
// no Pixi. São pintados uma vez no atlas, nunca num canvas novo por quadro.
import { branco, type C2D } from '../pintura-base';

export const ESTAMPAS = [
  'lobo_lunar', 'urso_lunar', 'tatu_lunar', 'falcao_lunar', 'cervo_lunar', 'sapo_lunar',
  'disco', 'shuriken', 'bumerangue', 'machado',
  'bolha', 'teia', 'voltaico', 'labareda', 'rajada_de_ar', 'sol', 'espectro', 'blocos',
  'grilhoes', 'atordoado', 'mandibula', 'cipo', 'orbital', 'tufao',
  'glifo', 'orla', 'faceta', 'dardo', 'estrela', 'iris', 'prisma', 'arco_luz',
  'coroa', 'anteparo', 'cauda', 'vertice', 'glifo_interno', 'fenda', 'dente',
] as const;
const volta = 2 * Math.PI;

export function estampar(g: C2D, nome: string): void {
  g.save();
  g.translate(32, 32);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const linha = (p: number[], largura: number, alfa: number, fundo = 0): void => {
    g.beginPath();
    for (let i = 0; i + 1 < p.length; i += 2) g.lineTo(p[i] ?? 0, p[i + 1] ?? 0);
    if (fundo) {
      g.closePath();
      g.fillStyle = branco(fundo);
      g.fill();
    }
    g.lineWidth = largura;
    g.strokeStyle = branco(alfa);
    g.stroke();
  };
  const poligono = (r: number, n: number, ang: number, a: number): void => {
    const pontos: number[] = [];
    for (let j = 0; j <= n; j++) {
      const b = ang + j * volta / n;
      pontos.push(Math.cos(b) * r, Math.sin(b) * r);
    }
    linha(pontos, 1.1, a);
  };
  const arco = (r: number, inicio: number, comprimento: number, largura: number, a: number): void => {
    g.beginPath();
    g.arc(0, 0, r, inicio, inicio + comprimento);
    g.strokeStyle = branco(a);
    g.lineWidth = largura;
    g.stroke();
  };
  switch (nome) {
    case 'lobo_lunar':
    case 'urso_lunar':
    case 'cervo_lunar': {
      const urso = nome === 'urso_lunar', cervo = nome === 'cervo_lunar';
      const m = cervo ? -11 : urso ? -8 : 0;
      const h = urso ? -5 : 2;
      for (const l of [-1, 1]) for (const j of [-1, 1]) {
        const x = 11 * l + 4 * j;
        linha([x, h, x + 4, h, x + 5 * l + 3, 21, x + 5 * l, 21], 1, 1, 0.3);
      }
      linha([-15, h - 3, -30, h - 13, -24, h, -14, h + 6], 1.2, 1, 0.42);
      linha([-21, h, -10, h - 9, 8, h - 7, 12, m - 3, 19, m - 5, 18, m + 6, 8, h + 6, -9, h + 8], 1, 1, 0.33);
      linha([9, m + 1, 6, m - 9, 13, m - 5, 16, m - 7, 20, m - 1, 28, m, 24, m + 4, 15, m + 5], 1.3, 1, 0.45);
      linha([17, m - 1, 19, m - 2], 2, 1);
      if (urso) { g.save(); g.translate(10, m - 7); arco(4, 0, volta, 1.5, 1); g.restore(); }
      if (cervo) for (const l of [-1, 1]) {
        linha([14, -15, 14 + 7 * l, -20, 14 + 10 * l, -25, 14 + 8 * l, -31], 1.4, 1);
        linha([14 + 7 * l, -21, 14 + 13 * l, -23, 14 + 15 * l, -28], 1.2, 1);
      }
      break;
    }
    case 'sapo_lunar':
      for (const l of [-1, 1]) {
        g.save(); g.translate(l * 16, 11); arco(10, 0, volta, 2, 0.9); g.restore();
        g.save(); g.translate(l * 10, -12); arco(6, 0, volta, 3, 1); g.restore();
      }
      g.beginPath(); g.ellipse(0, 4, 23, 15, 0, 0, volta); g.strokeStyle = branco(1); g.lineWidth = 2; g.stroke();
      linha([-14, 3, 2, 7, 15, 3], 2, 1);
      break;
    case 'tatu_lunar':
      for (let i = 0; i < 9; i++) { g.rotate(volta / 9); linha([-9, -21, 0, -29, 9, -21, 0, 0], 1.5, 1, 0.3); }
      break;
    case 'falcao_lunar':
      for (const l of [-1, 1]) linha([0, -5, 30 * l, -20, 23 * l, -6, 16 * l, -3, 20 * l, 0, 9 * l, 7, 0, 4], 1.5, 1, 0.43);
      linha([-4, 3, -3, -9, 1, -13, 7, -10, 10, -6, 5, -6, 0, 11, 5, 18, -6, 18], 1.5, 1, 0.72);
      break;
    case 'disco':
      arco(23, 0, volta, 8, 0.88);
      arco(28, 0, volta, 1.5, 1);
      for (let i = 0; i < 6; i++) { g.rotate(volta / 6); linha([1, 20, 13, 28, 6, 19], 1, 1, 0.75); }
      break;
    case 'shuriken':
      for (let i = 0; i < 4; i++) { g.rotate(volta / 4); linha([0, 6, 10, 6, 0, 30, -7, 7, -4, 1], 1, 1, 0.88); }
      break;
    case 'machado':
      linha([-26, 12, 24, -11], 5, 0.95);
      linha([6, -15, 1, -23, 20, -22, 29, -7, 27, 8, 6, 11, 12, -3], 1.6, 1, 0.65);
      break;
    case 'bumerangue':
      linha([-29, -19, -18, -20, 13, 0, -18, 20, -29, 19, -4, 0], 2, 1, 0.64);
      break;
    case 'bolha':
      arco(22, 0, volta, 3.8, 1);
      arco(15, -2.7, 1, 6, 0.95);
      arco(11, 0, volta, 20, 0.34);
      break;
    case 'teia':
      for (let i = 0; i < 8; i++) {
        linha([0, 0, 31, 0], 1.6, 1);
        g.rotate(volta / 8);
      }
      for (const r of [9, 17, 26]) poligono(r, 8, 0, 0.9);
      break;
    case 'voltaico': {
      const raio = [-32, 0, -22, 3, -17, -6, -10, -4, -4, -12, -7, 4, 2, 0, 10, 10, 14, -2, 21, 3, 32, 0];
      linha(raio, 11, 0.13);
      linha(raio, 5, 0.43);
      linha(raio, 2.6, 1);
      linha([-10, -4, -12, -17, -20, -14, -23, -25], 1.8, 0.93);
      linha([10, 10, 14, 16, 23, 15, 25, 27], 1.8, 0.98);
      linha([14, 16, 10, 24], 1.1, 0.9);
      break;
    }
    case 'labareda':
      linha([-4, 29, -17, 22, -22, 7, -16, -9, -12, 1, -5, -12, -8, -29, 6, -15, 9, 0, 18, -12, 20, 10, 14, 23], 2, 1, 0.84);
      linha([-6, 24, -11, 11, 1, -6, 8, 8, 4, 23], 1, 1, 1);
      break;
    case 'rajada_de_ar':
      for (const i of [-1, 0, 1]) {
        g.save(); g.translate(-5 * Math.abs(i), i * 13); g.scale(1, 0.45);
        arco(23, -1.24, 2.6, 4, 1); g.restore();
      }
      break;
    case 'sol':
      arco(12, 0, volta, 2.5, 1);
      for (let j = 0; j < 8; j++) {
        g.rotate(volta / 8);
        linha([-3, 15, 0, j % 2 ? 31 : 22, 3, 15], 1, 1, 0.9);
      }
      break;
    case 'espectro':
      linha([-28, 11, -17, -8, 0, -18, 15, -15, 26, -5, 21, 13, 7, 19, 12, 8, -14, 21, -5, 7], 1.8, 1, 0.76);
      linha([8, -7, 18, -1, 9, 1], 2, 1, 1);
      break;
    case 'blocos':
      for (const l of [-1, 1]) {
        g.save(); g.scale(l, 1);
        linha([8, 28, 5, 15, 14, 4, 13, -8, 19, -20, 28, -13, 30, 19, 23, 28], 2, 1, 0.74);
        linha([8, 15, 23, 18, 28, 8], 2, 1);
        linha([13, -8, 24, -3, 29, -6], 2, 1); g.restore();
      }
      break;
    case 'grilhoes':
      for (const l of [-1, 1]) {
        g.save(); g.rotate(l * 0.6);
        for (let j = -3; j <= 3; j++) {
          g.beginPath(); g.ellipse(j * 9, 0, 6, j % 2 ? 2 : 4, 0, 0, volta);
          g.strokeStyle = branco(1); g.lineWidth = 2.5; g.stroke();
        }
        g.restore();
      }
      break;
    case 'atordoado':
      g.save(); g.scale(1, 0.55); arco(25, 0, volta, 1.6, 0.83); g.restore();
      for (const [x, y] of [[-22, 6], [1, -14], [22, 6]] as const) {
        g.save(); g.translate(x, y); linha([0, -11, 3, -3, 9, 0, 3, 3, 0, 11, -3, 3, -9, 0, -3, -3], 1, 1, 1); g.restore();
      }
      break;
    case 'mandibula':
      for (const l of [-1, 1]) {
        g.save(); g.scale(1, l);
        arco(25, 0.18, 2.79, 5, 1);
        for (const x of [-13, 0, 13]) linha([x - 5, 20, x, 7, x + 5, 20], 1, 1, 0.83);
        g.restore();
      }
      break;
    case 'cipo':
      for (const l of [-1, 1]) {
        g.save(); g.scale(l, 1);
        linha([16, 29, 19, 15, -13, 4, -21, -9, -19, -24], 4, 1);
        linha([-17, 1, -29, -5, -25, -15], 1, 1, 0.88);
        linha([13, 16, 28, 5, 27, 15], 1, 1, 0.9); g.restore();
      }
      break;
    case 'orbital':
    case 'tufao':
      for (let i = 0; i < 3; i++) {
        g.save();
        if (nome === 'orbital') g.rotate(i * volta / 3);
        else g.translate(0, (i - 1) * 14);
        g.scale(1, 0.37);
        arco(30 - (nome === 'tufao' ? 6 * i : 0), i * 2, 5.67, 4, 1); g.restore();
      }
      break;
    case 'glifo':
      // Três órbitas, dois triângulos opostos e trinta entalhes, como em runes().
      for (const r of [29, 26.4, 19.4]) arco(r, 0, volta, r === 29 ? 1.6 : 1, 0.87);
      for (const b of [0, Math.PI]) poligono(25.8, 3, b, 0.86);
      for (let i = 0; i < 30; i++) {
        g.rotate(volta / 30);
        if (i % 5 === 0) linha([-1.6, 26, 0, 23, 1.6, 26, 0, 29], 0.6, 1, 1);
        else if (i % 3 === 0) linha([-1.4, 23, 0, 20, 1.4, 23, -0.6, 24], 0.8, 1);
        else linha([0, 22, 0, 24], 1, 0.9);
      }
      break;
    case 'glifo_interno':
      poligono(25, 6, 0, 1);
      arco(22, 0, volta, 1, 0.85);
      break;
    case 'orla':
      arco(28, 0, volta, 5, 0.18);
      arco(28, 0, volta, 1.3, 1);
      arco(25.6, 0, volta, 0.8, 0.64);
      break;
    case 'faceta':
      linha([-17, 0, -9, -10, 30, 0, -9, 10], 1.6, 1, 0.72);
      linha([-9, -10, 30, 0, -4, 0], 0.6, 1, 1);
      linha([-9, 10, 30, 0, -4, 0], 0.6, 0.6, 0.14);
      break;
    case 'dardo':
      linha([-27, 0, 28, 0], 2.6, 1);
      linha([6, -8, 30, 0, 6, 8, 11, 0], 1.1, 1, 0.91);
      for (const l of [-1, 1]) linha([-28, 0, -31, 6 * l, -17, 6 * l, -12, 0], 1, 1, 0.8);
      break;
    case 'prisma':
      poligono(29, 4, 0, 1);
      poligono(20, 4, Math.PI / 4, 0.9);
      linha([-14, 0, 0, -23, 14, 0, 0, 23], 1, 1, 0.66);
      break;
    case 'estrela':
      linha([-29, 0, -4, -4, 0, -30, 4, -4, 29, 0, 4, 4, 0, 30, -4, 4], 1.1, 1, 0.98);
      break;
    case 'vertice':
      linha([-15, 0, 0, -27, 15, 0, 0, 27], 1.4, 1, 0.95);
      break;
    case 'iris':
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        arco(24, 0.16, 1.2, 1.6, 1);
        linha([0, 19, 0, 30], 2, 1);
      }
      linha([-20, 0, -9, -9, 0, -11, 10, -8, 20, 0, 10, 8, 0, 11, -9, 9], 1.8, 1, 0.25);
      arco(6, 0, volta, 4, 0.95);
      break;
    case 'arco_luz': {
      const pontos: number[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40 - 1) * 1.75;
        pontos.push(28 * Math.cos(a), 28 * Math.sin(a));
      }
      linha(pontos, 6, 0.22);
      linha(pontos, 2, 0.98);
      for (let i = 40; i >= 0; i--) {
        const a = (i / 40 - 1) * 1.75;
        const r = 28 - 4 * Math.sin(Math.PI * i / 40);
        pontos.push(r * Math.cos(a), r * Math.sin(a));
      }
      linha(pontos, 0.5, 1, 0.61);
      break;
    }
    case 'anteparo':
      for (let i = 0; i < 8; i++) {
        const a = i * volta / 8;
        arco(26, a, 0.65, 2, 0.9);
        arco(29, a + 0.18, 0.28, 1, 1);
      }
      break;
    case 'coroa':
      for (let i = 0; i < 6; i++) {
        const a = i * volta / 6;
        const x = 23 * Math.cos(a), y = 7 * Math.sin(a) + 18;
        linha([x - 7, y, x * 0.76, y - 43, x + 7, y], 1, 1, 0.55);
        linha([x * 0.76, y - 43, x + 5, y, x, y - 4], 1.6, 1, 0.78);
      }
      break;
    case 'dente':
      linha([-18, 25, -18, -19, 4, -30, 18, -17, 18, 25, 0, 30], 1.4, 1, 0.52);
      linha([-18, -19, 0, -15, 18, -17, 4, -30], 1, 1, 0.87);
      linha([0, -15, 0, 30], 1.2, 1);
      break;
    case 'cauda':
      for (const [espessura, a] of [[18, 0.12], [9, 0.38], [3, 0.9]] as const) {
        const gr = g.createLinearGradient(-32, 0, 32, 0);
        gr.addColorStop(0, branco(0));
        gr.addColorStop(1, branco(a));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-32, 0); g.lineTo(32, -espessura); g.lineTo(32, espessura);
        g.fill();
      }
      break;
    case 'fenda':
      for (const w of [6, 2, 1]) linha([-30, 0, -14, 5, -8, -8, 13, 7, 16, -4, 30, 0], w, w > 2 ? 0.22 : 1);
      break;
  }
  g.restore();
}
