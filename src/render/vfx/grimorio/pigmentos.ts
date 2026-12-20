import { radial, sorteador, type C2D } from '../pintura-base';

// Pequenos volumes pré-iluminados. A tinta de cada face já está no atlas,
// incluindo preto opaco, reflexos brancos e o núcleo quente da chama.
export const PIGMENTOS = [
  'labareda', 'fagulha_alta', 'fagulha_baixa', 'espectro', 'sol', 'faceta', 'bolha',
  'basalto', 'dobra', 'soco', 'resina', 'estalagmite', 'blocos', 'coroa',
] as const;
const nomes = new Set<string>(PIGMENTOS);
export const pigmentado = (nome: string): boolean => nomes.has(nome);
export const ehChama = (n: string): boolean =>
  n === 'labareda' || n === 'fagulha_alta' || n === 'fagulha_baixa' || n.startsWith('chama');

function mancha(g: C2D, x: number, y: number, r: number, cor: string, meio: string): void {
  g.fillStyle = radial(g, x, y, r, [[0, cor], [0.48, meio], [1, meio.slice(0, 7) + '00']]);
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function face(g: C2D, cor: string, ...xy: number[]): void {
  g.fillStyle = cor;
  g.beginPath();
  for (let i = 0; i < xy.length; i += 2) g.lineTo(xy[i] ?? 0, xy[i + 1] ?? 0);
  g.closePath();
  g.fill();
}

function chama(g: C2D, fase: number): void {
  const rng = sorteador(155 + fase);
  mancha(g, 0, 7, 26, '#ffce8ba8', '#df784338');
  // Cada língua afina com a altura. A turbulência aumenta na ponta
  // e a base conserva a parte mais clara e densa.
  for (let i = 0; i < 13; i++) {
    const x = (rng() - 0.5) * 26;
    const h = (1 - Math.abs(x) / 25) * (34 + 15 * rng());
    const y = 21 - 5 * rng();
    const d = Math.sin(i * 2 + fase * 2) * 7;
    const w = 4 + rng() * 6;
    const tinta = g.createLinearGradient(0, y, 0, y - h);
    tinta.addColorStop(0, '#a5502c52');
    tinta.addColorStop(0.21, '#ffdf95bd');
    tinta.addColorStop(0.6, '#ea9047a6');
    tinta.addColorStop(1, '#a8432121');
    g.fillStyle = tinta;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - w * 1.6, y - h * 0.27, x - d, y - h * 0.56, x + d, y - h);
    g.bezierCurveTo(x + d * 0.2, y - h * 0.53, x + w * 1.65, y - h * 0.32, x, y);
    g.fill();
  }
  mancha(g, 0, 9, 14, '#fffbe4f2', '#ffdf9dbc');
  for (let i = 0; i < 9; i++) mancha(g, rng() * 37 - 18, -rng() * 27, 1.4, '#ffdfac', '#ffc27d94');
}

/** Fios translúcidos no atlas. O preto se concentra na base e o violeta
 * acompanha as dobras que se abrem e se desfazem no alto. */
function fumacaDeTrevas(g: C2D): void {
  const rng = sorteador(444);
  g.save();
  for (let i = 0; i < 13; i++) {
    const lado = (rng() - 0.5) * 2;
    const fase = rng() * Math.PI * 2;
    const altura = 33 + 14 * rng();
    const roxo = i % 3 === 1;
    for (let j = 0; j <= 24; j++) {
      const t = j / 24;
      const x = lado * (7 + 8 * t) + Math.sin(t * 11 + fase) * (2 + 5 * t) + 4 * Math.sin(8 * t);
      const y = 19 - altura * t + 2 * Math.cos(t * 12 + fase);
      const r = (roxo ? 6 : 9) * (1 - 0.58 * t) * (1 + 0.24 * Math.sin(fase + 15 * t));
      g.globalAlpha = Math.sin(Math.PI * t) ** 0.65;
      if (roxo) mancha(g, x, y, r, '#c88bffb0', '#8e32ff6b');
      else mancha(g, x, y, r, '#07030dc7', '#18082958');
    }
  }
  g.restore();
}

function cristal(g: C2D): void {
  face(g, '#4b758d', -23, 1, -14, -11, 11, -9, 30, 0, 11, 11, -14, 10);
  face(g, '#a6d3de', -23, 1, -14, -11, 11, -9, 15, -1, -9, -2);
  face(g, '#e5fbff', -14, -11, 11, -9, 30, 0, 9, -6);
  face(g, '#78a8bd', -9, -2, 15, -1, 11, 11, -14, 10);
  face(g, '#c8eff9', -9, -2, 15, -1, 30, 0, 10, 3);
  face(g, '#ffffffb0', -12, 10, 0, -10, 6, -9, -8, 9);
  face(g, '#ffffff80', -23, 1, -9, -2, -14, 10);
}

function pedra(g: C2D, agulha: boolean): void {
  const topo = agulha ? -29 : -18, x = agulha ? 7 : 17;
  face(g, '#493933', -20, 19, -22, -3, -8, topo, x, topo + 3, 23, 6, 16, 23, -6, 26);
  face(g, '#916f52', -20, 19, -22, -3, -8, topo, 2, -6, -1, 20);
  face(g, '#c2a078', -22, -3, -8, topo, x, topo + 3, 2, -6);
  face(g, '#705341', 2, -6, x, topo + 3, 23, 6, 11, 15, -1, 20);
  face(g, '#ac8f70', -20, 7, -2, 2, 19, 6, -1, 7);
  face(g, '#453832', -8, topo, -6, -9, -10, -3, -8, -9);
  face(g, '#382820', -20, 19, 0, 14, 16, 16, 0, 17);
}

function gota(g: C2D, longa: boolean): void {
  const cor = radial(g, 7, -7, 28, [[0, '#b5cf69'], [0.4, '#87aa50'], [0.75, '#48713b'], [1, '#98bf5a']]);
  g.fillStyle = cor;
  g.beginPath();
  g.moveTo(longa ? -31 : -17, 6);
  g.bezierCurveTo(-14, 4, -6, -23, 15, -15);
  g.bezierCurveTo(29, -10, 24, 18, 7, 17);
  g.bezierCurveTo(-7, 19, -6, 7, longa ? -31 : -17, 6);
  g.fill();
  mancha(g, 9, -9, 6, '#feffd9', '#efffb7ab');
  mancha(g, 16, -5, 3, '#ffffff', '#fafceebe');
  mancha(g, 3, 10, 7, '#bbd576cf', '#c2dc6933');
  for (const [x, y] of [[-21, -7], [-14, 15], [23, 14]] as const) {
    mancha(g, x, y, 4, '#d5e594', '#719942');
  }
}

export function pintarPigmento(g: C2D, nome: string): void {
  const volta = 2 * Math.PI;
  switch (nome) {
    case 'labareda': case 'fagulha_alta': case 'fagulha_baixa':
      chama(g, nome === 'labareda' ? 0 : nome === 'fagulha_alta' ? 1 : 2);
      break;
    case 'bolha': case 'resina': gota(g, nome === 'resina'); break;
    case 'basalto': case 'estalagmite': pedra(g, nome === 'estalagmite'); break;
    case 'faceta': cristal(g); break;
    case 'coroa': case 'blocos':
      for (const i of [4, 5, 3, 0, 2, 1]) {
        const ang = (i + 0.5) * volta / 6;
        g.save();
        g.translate(Math.cos(ang) * 21, 3 + Math.sin(ang) * 8);
        g.rotate(0.27 * Math.cos(ang));
        g.scale(0.43, 0.86 - 0.19 * Math.sin(ang));
        if (nome === 'coroa') { g.rotate(-Math.PI / 2); cristal(g); }
        else pedra(g, i % 2 === 1);
        g.restore();
      }
      break;
    case 'espectro': fumacaDeTrevas(g); break;
    case 'sol':
      mancha(g, 0, 0, 32, '#fffdfa', '#fff1c287');
      for (let i = 0; i < 12; i++) {
        g.rotate(volta / 12);
        face(g, '#fff4d8b8', -2, 1, 0, i % 3 ? 16 : 32, 2, 0);
      }
      mancha(g, 0, 0, 13, '#ffffff', '#fffdf5');
      break;
    case 'soco':
      for (let i = 0; i < 13; i++) {
        g.rotate(2.4);
        face(g, i % 3 ? '#e7cda5be' : '#ffefd5', -2, 4, 0, 14 + 15 * Math.sin(i * 4) ** 2, 2, 4);
      }
      mancha(g, 0, 0, 17, '#fff4e6', '#cbb4928c');
      break;
    case 'dobra':
      for (const s of [1, -1]) {
        g.rotate(Math.PI);
        g.beginPath();
        g.arc(0, 0, 22 + s, -0.7, 1.8);
        g.strokeStyle = s > 0 ? '#e6cbe9af' : '#a395c490';
        g.lineWidth = 2.4;
        g.stroke();
      }
      break;
  }
}
