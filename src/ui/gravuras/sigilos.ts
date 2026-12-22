import type { Familia } from '../../combat/fusao/fenomenos';
import type { Elemento } from '../../combat/elementos';
import { BRASOES, ornamento } from './brasoes';
import { Buril, gradiente, LUZ, type Luz } from './buril';
import type { Sigilo } from './plano';
import { RAIZES } from './raizes';
import { RELIQUIAS } from './reliquias';

// Lapidação, traço gravado e reflexo da joia. A segunda runa repete a sua própria lapidação.
const JOIAS: Record<Elemento, readonly [string, string, string]> = {
  fogo: [
    'M-2-14Q1-6-7-3L-9-7C-17 14 11 16 10-1L7-5L6-1Q5-9-2-14Z',
    'M-2 6Q-7 2 0-6Q-1-2 3-1Q7 4 2 6Z', 'M-9 1L-5 7L-6 0L-3-4Z',
  ],
  gelo: [
    'M0-14L9-7L9 7L0 14L-9 7L-9-7Z',
    'M0-9V9M-7-4L7 4M-7 4L7-4M-3-7L0-5L3-7M-3 7L0 5L3 7', 'M-8-6L0-12L-5-4L-7 6Z',
  ],
  raio: [
    'M-1-12L10-13L5-3L12-3L-6 15L-3 4L-11 4Z',
    'M4-9L-4 1L4-1L-3 9', 'M0-11L8-12L-3-6L-9 2Z',
  ],
  veneno: [
    'M0-14Q3-6 8-3A10 10 0 1 1-8-3Q-2-10 0-14Z',
    'M-6 1L-2 3L-2 7M6 1L2 3L2 7M0-6V-2', 'M-5-4L0-12L-6 1L-6 5L-9 1Z',
  ],
  psiquico: [
    'M-15 0C-5-15 5-15 15 0C5 15-5 15-15 0Z',
    'M0-7Q-7 0 0 7Q7 0 0-7ZM-10 0L-6-2M10 0L6 2', 'M-13 0L-6-7L1-9L-6-5Z',
  ],
  terra: [
    'M-8-10L6-11L12-4L9 9L-4 12L-11 4Z',
    'M-7 4L0-6L7 4ZM-7 0H7', 'M-7-9L5-10L-4-6L-10 4Z',
  ],
  trevas: [
    'M2-13C-17-6-14 8 0 13C14 7 9-7 8-7L3-2Q-2-3 2-13Z',
    'M-3-6Q-7 6 5 3Q-4 12-3-6Z', 'M-1-10L-8-2L-8 4L-5-1Z',
  ],
  sagrado: [
    'M0-15L4-5L12 0L4 5L0 15L-4 5L-12 0L-4-5Z',
    'M0-9V9M-7 0H7M0-5L4 0L0 5L-4 0Z', 'M0-13L-4-3L-10 0L-2-2Z',
  ],
  vento: [
    'M12-12C10-2 11 8-4 10L-10 14L-6 6C-15-4-2-10 12-12Z',
    'M7-7L-5 7M-3-5L-2 3L7 0', 'M10-11L-3-6L-7 0L-6 4L-2-4Z',
  ],
};

function joia(b: Buril, runa: Elemento, luz: Luz, x: number, y: number, tamanho: number) {
  const c = b.c;
  const [lapidacao, traco, reflexo] = JOIAS[runa];
  c.save();
  c.translate(x, y);
  c.scale(tamanho, tamanho);
  b.luzEm(0, 0, 22, luz.chama, .66);
  b.linha(lapidacao, 6, '#0d0909');
  b.linha(lapidacao, 3, gradiente(c.createLinearGradient(-8, -9, 6, 12), '#fffbd4', '#86583a', '#e2a951', '#4d3829'));
  const lapis = gradiente(c.createRadialGradient(-2, -2, 0, 0, 0, 14), luz.chama, luz.fundo, '#180c19', luz.chama);
  b.tinta(lapidacao, lapis);
  b.tinta(reflexo, luz.claro + 'bb');
  b.linha(traco, 3.4, luz.fundo);
  b.linha(traco, 1.65, luz.claro);
  b.luzEm(0, 0, 10, luz.chama, .54);
  b.luzEm(-4, -6, 4, luz.claro);
  c.restore();
}

const ECOS: Record<Familia, string> = {
  passo: 'M4 2Q7 13 23 9L17 13L22 14L15 18L18 20Q4 19 4 2Z',
  dardo: 'M4 3L21 10L14 12L23 23L12 15L10 21Z',
  onda: 'M4 22Q3 0 26 6Q10 8 9 16L20 13L7 23Z',
  fio: 'M4 1Q25 6 12 14L8 19L21 21Q-3 22 10 11Q14 7 4 1Z',
  selo: 'M3 3L21 8L19 19L8 21Z M9 9L11 17L16 16L17 11Z',
  terreno: 'M4 1L19 17L18 7L27 18L20 19L19 25L6 15L14 16Z',
  guarda: 'M4 4L21 8L18 18L8 21Z M8 8L11 16L16 11Z',
  espirito: 'M20 21Q1 18 4 1L11 10L14 4L18 10L15 16Z',
};

function fundo(b: Buril, s: Sigilo) {
  const c = b.c;
  const luz = b.luz;
  c.fillStyle = gradiente(c.createRadialGradient(47, 45, 3, 50, 50, 62), luz.fundo, '#20191b', '#100e13', '#050507');
  c.fillRect(0, 0, 100, 100);
  b.luzEm(50, 43, 44, luz.chama, .22);
  // Os aros incompletos e os dentes da gravação seguem a semente da fórmula.
  c.save();
  c.translate(50, 50);
  c.rotate(b.sorte() * 6);
  c.globalAlpha = .46;
  for (const raio of [34, 36, 44]) {
    c.strokeStyle = raio === 36 ? luz.chama : '#d5a465';
    c.lineWidth = raio === 34 ? 1 : .6;
    c.rotate(2);
    c.beginPath();
    c.arc(0, 0, raio, 0, Math.PI * (1.25 + b.sorte() * .65));
    c.stroke();
  }
  const n = 32 + Math.floor(b.sorte() * 7) * 4;
  c.fillStyle = '#f1cc89';
  for (let i = 0; i < n; i++) {
    c.rotate(Math.PI * 2 / n);
    c.fillRect(0, -43, i % 4 ? .7 : 1.4, i % 4 ? 2 : 5);
  }
  c.restore();
  for (let i = 0; i < 42; i++) {
    const x = b.sorte() * 100, y = b.sorte() * 100;
    c.fillStyle = i % 3 ? luz.chama + '97' : '#fce6b8cc';
    c.fillRect(x, y, .5 + b.sorte(), .7 + b.sorte());
    if (i % 6 === 0) b.luzEm(x, y, 5, luz.chama, .39);
  }
  ornamento(b, s.doacao);
}

const sangue: Luz = { chama: '#ff2233', claro: '#ffc7a2', fundo: '#77031c' };

export function pintarSigilo(c: CanvasRenderingContext2D, s: Sigilo) {
  c.save();
  const b = new Buril(c, s.extraordinaria === 'pacto' ? sangue : LUZ[s.runa], s.semente);
  fundo(b, s);
  const brasao = s.extraordinaria ? RELIQUIAS[s.extraordinaria] : s.raiz ? RAIZES[s.runa] : BRASOES[s.familia];
  const angulo = s.extraordinaria || s.raiz ? 0 : (b.sorte() - .5) * 13;
  b.girar(angulo, () => {
    const [x, y, escala] = brasao(b);
    joia(b, s.runa, b.luz, x, y, escala);
  });
  const eco = s.eco;
  if (eco) b.ambos(() => { b.metal(ECOS[eco], b.ouro, .8); });
  if (s.secundaria) {
    const luz = LUZ[s.secundaria];
    b.ambos(() => {
      b.linha('M10 57Q9 71 28 80', 3, '#130f14');
      b.linha('M10 57Q9 71 28 80', 1.6, luz.chama);
    });
    joia(b, s.secundaria, luz, 80, 74, .65);
  }
  b.patina();
  c.restore();
}
