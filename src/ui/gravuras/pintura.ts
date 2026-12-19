import { MATRIZES, MATERIAIS, type Matriz } from './matrizes';
import type { Plano } from './plano';

const cores: Record<string, string> = {
  gelo: '#84cbff', raio: '#ffd438', fogo: '#fc4d19', veneno: '#92d63c', trevas: '#ac75ec',
  vento: '#86ead1', sagrado: '#ffed97', terra: '#bf793e', psiquico: '#ed7fcf', fisico: '#dcdade',
};

// Uma impressão por composição. Não há leitura de pixels, filtros CSS animados ou texturas por quadro.
export function pintarGravura(atlas: HTMLImageElement, p: Plano, circular: boolean): HTMLCanvasElement {
  const n = atlas.naturalWidth / 11;
  const tela = document.createElement('canvas');
  tela.width = tela.height = n;
  const c = tela.getContext('2d');
  if (!c) throw new Error('Canvas 2D indisponível');
  c.scale(n / 100, n / 100);
  c.fillStyle = '#0c0907';
  c.fillRect(0, 0, 100, 100);
  const camada = (arte: Matriz, x = 50, y = 50, w = 100, h = w, angulo = 0, opacidade = 1) => {
    const i = MATRIZES[arte];
    c.save();
    c.translate(x, y);
    c.rotate(angulo * Math.PI / 180);
    c.globalAlpha = opacidade;
    c.globalCompositeOperation = 'screen';
    // A margem de meio pixel impede que a interpolação amostre a gravura vizinha.
    c.drawImage(atlas, (i % 11) * n + .5, Math.floor(i / 11) * n + .5, n - 1, n - 1, -w / 2, -h / 2, w, h);
    c.restore();
  };
  const sombra = (x: number, y: number, w: number, h: number) => {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0, '#080605');
    g.addColorStop(.62, '#080605ef');
    g.addColorStop(1, '#08060500');
    c.fillStyle = g;
    c.fillRect(-1,-1,2,2);
    c.restore();
  };
  const tingir = (tom: string, x = 0, y = 0, lado = 100) => {
    const cor = cores[tom];
    if (!cor) return;
    c.save();
    c.globalCompositeOperation = 'color';
    c.globalAlpha = .78;
    c.fillStyle = cor;
    c.fillRect(x, y, lado, lado);
    c.restore();
  };
  const moldura = p.eco === 'selo' || p.eco === 'guarda';
  const rastro = p.rastro ?? p.base;
  switch (p.gesto) {
    case 'dardo':
      camada(rastro, moldura ? 57 : 63, moldura ? 31 : 35, moldura ? 65 : 79);
      tingir(p.tinta);
      sombra(moldura ? 44 : 32, moldura ? 51 : 67, 28, 26);
      camada(p.base, moldura ? 46 : 35, moldura ? 49 : 65, moldura ? 58 : 75);
      break;
    case 'espirito':
      camada(rastro, 60,33,80,70,8);
      tingir(p.tinta);
      sombra(45,44,35,33);
      camada(p.base, moldura ? 46 : 42, moldura ? 43 : 56, moldura ? 63 : 78, moldura ? 66 : 81,-10);
      if (p.tinta === 'raio') camada('raio',68,28,55,54,-3);
      break;
    case 'guarda':
      camada(rastro,50,45,102,96,0,.83);
      camada(rastro,50,45,102,96,90,.8);
      tingir(p.tinta);
      sombra(50,51,39,46);
      camada(p.base,50,50,77,88);
      break;
    case 'terreno':
      camada(rastro,52,26,50,61,-35);
      tingir(p.tinta);
      sombra(50,50,37,23);
      camada(p.base,50,45,70);
      break;
    case 'coroa':
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        camada('gelo',50 + Math.sin(a) * 27,50 - Math.cos(a) * 27,30,53,i * 60 - 38);
      }
      sombra(50,50,22,22);
      break;
    case 'reacao':
      camada(rastro,50,48,98,98,0,.83);
      sombra(50,50,43,42);
      camada(p.base,50,moldura ? 40 : 50,moldura ? 56 : 74);
      tingir(p.tinta);
      break;
    case 'simples':
      camada(p.base);
      tingir(p.tinta);
      break;
  }

  // O terceiro ingrediente modifica o contorno, o rastro ou o centro livre.
  switch (p.eco) {
    case 'selo': case 'guarda':
      sombra(50,79,40,11);
      if (p.eco === 'selo') camada('raizes',50,57,99,87);
      else camada('asas',50,62,99,76);
      break;
    case 'espirito': {
      const lateral = p.gesto === 'dardo' || p.gesto === 'espirito';
      const x = lateral ? 67 : 50, y = lateral ? 61 : 48;
      sombra(x,y,21,25);
      camada('sangue',x,y,42);
      break;
    }
    case 'passo': camada('pena',24,41,40,70,-36); break;
    case 'dardo': camada('arpao',23,76,44); break;
    case 'onda': camada('onda',50,55,100,82,0,.7); break;
    case 'fio': camada('feixe',46,55,86,71,0,.7); break;
    case 'terreno': camada('fenda',50,79,78,34); break;
  }
  const material = p.material && MATERIAIS[p.material];
  if (material) {
    const [forma, tom] = material;
    // No toque, recue a insígnia para dentro do círculo.
    if (circular) c.translate(9, -9);
    c.fillStyle = '#0c0907';
    c.strokeStyle = '#ac9365';
    c.lineWidth = 1.6;
    c.beginPath();
    c.roundRect(1,67,32,32,5);
    c.fill();
    c.stroke();
    camada(forma,17,83,29);
    if (tom) tingir(tom,3,69,28);
  }
  return tela;
}
