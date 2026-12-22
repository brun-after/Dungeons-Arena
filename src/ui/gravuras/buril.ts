// Ferramentas da gravação. Todas as medidas ficam no quadrado de 100 unidades da gravura.
import { aleatorio, criarRng, escolher, type EstadoRng } from '../../core/rng';
import type { Elemento } from '../../combat/elementos';

export type Tinta = string | CanvasGradient;
type Tela = CanvasRenderingContext2D;
export interface Luz { chama: string; claro: string; fundo: string }

export const LUZ: Record<Elemento, Luz> = {
  fogo:     { chama: '#ff5916', claro: '#ffd477', fundo: '#7b0b01' },
  gelo:     { chama: '#56cdff', claro: '#e5fcff', fundo: '#123c97' },
  raio:     { chama: '#ffbd14', claro: '#fffaaa', fundo: '#8d3304' },
  veneno:   { chama: '#a3e53c', claro: '#f7ffad', fundo: '#235402' },
  psiquico: { chama: '#ff65c2', claro: '#ffcefa', fundo: '#891349' },
  terra:    { chama: '#ea9146', claro: '#ffe3af', fundo: '#652810' },
  trevas:   { chama: '#aa66ff', claro: '#f7ccff', fundo: '#37096e' },
  sagrado:  { chama: '#ffda7a', claro: '#fffdd6', fundo: '#b46314' },
  vento:    { chama: '#4cfcce', claro: '#cafffb', fundo: '#025c54' },
};

export function gradiente(g: CanvasGradient, ...cores: string[]): CanvasGradient {
  cores.forEach((cor, i) => { g.addColorStop(i / (cores.length - 1), cor); });
  return g;
}

// Uma folha de granulação por resolução, compartilhada por todo o grimório.
const graos = new Map<number, HTMLCanvasElement>();
function granulado(n: number): HTMLCanvasElement {
  const existente = graos.get(n);
  if (existente) return existente;
  const folha = document.createElement('canvas');
  folha.width = folha.height = n;
  const c = folha.getContext('2d');
  if (!c) throw new Error('Canvas 2D indisponível');
  const imagem = c.createImageData(n, n);
  const sorte = criarRng(2312);
  for (let i = 0; i < imagem.data.length; i += 4) {
    const t = aleatorio(sorte) * 255;
    imagem.data[i] = imagem.data[i + 1] = imagem.data[i + 2] = t;
    imagem.data[i + 3] = 255;
  }
  c.putImageData(imagem, 0, 0);
  graos.set(n, folha);
  return folha;
}

const ligas = [
  ['#693c1f', '#e6af5f', '#ffefbb', '#9a642f', '#48362d', '#c9a372', '#fff4c9', '#826039', '#41231a'],
  ['#6d4733', '#e0b181', '#fff7d6', '#9c6741', '#45312c', '#ca8858', '#fbdba6', '#835040', '#4b2420'],
  ['#6e604c', '#d7ca9c', '#fff9d9', '#938a77', '#39373b', '#b1a18d', '#fff4cf', '#6f6157', '#29242c'],
];

export class Buril {
  readonly rng: EstadoRng;
  readonly ouro: CanvasGradient;
  readonly aco: CanvasGradient;
  readonly borda: CanvasGradient;
  readonly esmalte: CanvasGradient;

  constructor(readonly c: Tela, readonly luz: Luz, semente: number) {
    this.rng = criarRng(semente);
    this.ouro = gradiente(c.createLinearGradient(12, 14, 73 + this.sorte() * 21, 81), ...escolher(this.rng, ligas));
    this.aco = gradiente(c.createLinearGradient(10, 23, 85, 80), '#22222c', '#817369', '#39313a', '#12121c', '#5a4941', '#221d24', '#09080a');
    this.borda = gradiente(c.createLinearGradient(22, 7, 73, 94), '#ffe4ad', '#fff8db', '#b38954', '#f7d491', '#866442', '#ffeeca');
    this.esmalte = gradiente(c.createLinearGradient(30, 16, 64, 75), luz.claro, luz.chama, luz.fundo, '#120e18', luz.fundo);
    c.lineJoin = 'round';
  }

  sorte(): number { return aleatorio(this.rng); }

  ambos(desenhar: () => void) {
    desenhar();
    this.c.save();
    this.c.translate(100, 0);
    this.c.scale(-1, 1);
    desenhar();
    this.c.restore();
  }

  girar(graus: number, desenhar: () => void) {
    const c = this.c;
    c.save();
    c.translate(50, 50);
    c.rotate(graus * Math.PI / 180);
    c.translate(-50, -50);
    desenhar();
    c.restore();
  }

  tinta(d: string, tinta: Tinta) {
    this.c.fillStyle = tinta;
    this.c.fill(new Path2D(d));
  }

  linha(d: string, largura = 1.2, tinta: Tinta = this.borda) {
    const c = this.c;
    c.strokeStyle = tinta;
    c.lineWidth = largura;
    c.stroke(new Path2D(d));
  }

  // O filete de luz é deslocado em relação ao verso escuro para simular o bisel do metal.
  metal(d: string, tinta: Tinta = this.ouro, espessura = 1) {
    const c = this.c;
    const forma = new Path2D(d);
    c.strokeStyle = '#090608';
    c.lineWidth = 4 * espessura;
    c.stroke(forma);
    c.save();
    c.translate(-.34 * espessura, -.67 * espessura);
    c.strokeStyle = this.borda;
    c.lineWidth = 1.9 * espessura;
    c.stroke(forma);
    c.restore();
    c.fillStyle = tinta;
    c.fill(forma);
  }

  sulco(d: string, largura = 1) {
    this.linha(d, largura * 2.6, '#160c0bd9');
    this.linha(d, largura, this.borda);
  }

  luzEm(x: number, y: number, raio: number, cor: string, intensidade = 1) {
    const c = this.c;
    c.save();
    c.globalAlpha *= intensidade;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = gradiente(c.createRadialGradient(x, y, 0, x, y, raio), cor, cor + '57', cor + '12', cor + '00');
    c.fillRect(x - raio, y - raio, raio * 2, raio * 2);
    c.restore();
  }

  patina() {
    const c = this.c;
    c.save();
    c.globalAlpha = c.canvas.width > 100 ? .42 : .25;
    c.globalCompositeOperation = 'overlay';
    c.drawImage(granulado(c.canvas.width), 0, 0, 100, 100);
    for (let i = 0; i < 75; i++) {
      const x = this.sorte() * 100, y = this.sorte() * 100;
      c.fillStyle = this.sorte() < .55 ? '#ffefd6' : '#140a09';
      c.fillRect(x, y, this.sorte() * 2 + .4, .65);
    }
    c.restore();
  }
}
