import { CanvasSource, Texture } from 'pixi.js';
import { sorteador } from './vfx/pintura-base';

export type MateriaDoCampo = 'pantano' | 'nevoa' | 'brasas' | 'geada' | 'sombra' | 'consagrado';

// Pintura feita uma vez por material. A transparência deixa as juntas e pedras do piso visíveis.
const LADO = 192;
const limitar = (v: number) => Math.max(0, Math.min(1, v));
const paleta: Record<MateriaDoCampo, readonly [number, number, number]> = {
  pantano: [0x182c25, 0x4a6a38, 0xb5bf60],
  nevoa: [0x273e36, 0x627f57, 0xaab893],
  brasas: [0x342627, 0x9d4632, 0xffb454],
  geada: [0x687e95, 0xaecad4, 0xe5f4ef],
  sombra: [0x1b192d, 0x42334e, 0x8d739a],
  consagrado: [0x6b573c, 0xaf884e, 0xffdd8c],
};

function ruidoDePigmento() {
  const proximo = sorteador(509), lado = 64;
  const ruido = Float32Array.from({ length: lado * lado }, proximo);
  const amostra = (x: number, y: number) => ruido[(x & 63) + lado * (y & 63)] ?? 0;
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const dx = x - ix, dy = y - iy;
    const sx = dx * dx * (3 - 2 * dx), sy = dy * dy * (3 - 2 * dy);
    return (amostra(ix, iy) * (1 - sx) + amostra(ix + 1, iy) * sx) * (1 - sy)
      + (amostra(ix, iy + 1) * (1 - sx) + amostra(ix + 1, iy + 1) * sx) * sy;
  };
}

/** Veios rachados que se ramificam entre placas; a mesma fratura pode conter brasa ou gelo. */
function placas(g: CanvasRenderingContext2D, fogo: boolean): void {
  const r = sorteador(fogo ? 41 : 52);
  const traco = (pontos: number[][], largura: number, cor: string) => {
    g.beginPath();
    pontos.forEach(([x = 0, y = 0], i) => {
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.lineWidth = largura; g.strokeStyle = cor; g.stroke();
  };
  for (let i = 0; i < 11; i++) {
    let x = 28 + r() * 136, y = 28 + r() * 136;
    const angulo = r() * Math.PI * 2;
    const linha = [[x, y]];
    for (let j = 0; j < 5; j++) {
      const a = angulo + (r() - 0.5) * 1.5, d = 6 + r() * 11;
      x += Math.cos(a) * d; y += Math.sin(a) * d;
      linha.push([x, y]);
      if (j % 2 === 0) traco([[x, y], [x + Math.cos(a + 1.1) * d, y + Math.sin(a + 1.1) * d]], 1, fogo ? '#d06332' : '#dcebfa');
    }
    traco(linha, fogo ? 4 : 2.3, fogo ? '#733b29' : '#5b869b');
    traco(linha, fogo ? 1.6 : 1, fogo ? '#ffc66c' : '#e0eff3');
  }
}

function gravarSelo(g: CanvasRenderingContext2D): void {
  const c = LADO / 2, volta = Math.PI * 2;
  g.translate(c, c);
  for (let i = 0; i < 8; i++) {
    g.rotate(volta / 8);
    g.beginPath(); g.arc(0, 0, 65, 0.07, volta / 8 - 0.07);
    g.strokeStyle = '#ebc57a'; g.lineWidth = 1.7; g.stroke();
    g.beginPath(); g.moveTo(0, -63); g.lineTo(-3, -72); g.lineTo(0, -81); g.lineTo(3, -72); g.closePath(); g.fillStyle = '#ffdfa0'; g.fill();
    g.beginPath(); g.moveTo(0, -47); g.quadraticCurveTo(11, -32, 0, -15); g.quadraticCurveTo(-9, -30, 0, -47); g.stroke();
  }
}

/** A luz se quebra em estrias na água parada entre as ilhas de lodo. */
function reflexosNoLodo(g: CanvasRenderingContext2D): void {
  const r = sorteador(74);
  g.lineCap = 'round';
  for (let i = 0; i < 25; i++) {
    const x = 11 + r()*152, y = 15 + r()*159, d = 4 + r()*13, curva = r()*3;
    g.beginPath(); g.moveTo(x,y);
    g.bezierCurveTo(x+d*0.35,y-curva,x+d*0.65,y+curva,x+d,y-1);
    g.strokeStyle = i % 4 ? 'rgba(167,183,120,0.54)' : 'rgba(211,211,151,0.74)';
    g.lineWidth = 0.85 + r()*0.7; g.stroke();
  }
}

export function texturaDoCampo(materia: MateriaDoCampo): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LADO;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Contexto da pintura do campo indisponível');
  const imagem = g.createImageData(LADO, LADO);
  const ruido = ruidoDePigmento();
  const [fundo, meio, luz] = paleta[materia];
  const liquido = materia === 'pantano' || materia === 'sombra';
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const u = (x + 0.5) / (LADO / 2) - 1, v = (y + 0.5) / (LADO / 2) - 1;
    // Cantos arredondados passam por todas as células atingidas pela distância de Chebyshev.
    const margem = Math.pow(u ** 6 + v ** 6, 1 / 6);
    const base = ruido(x / 36, y / 32), redemoinho = ruido(x / 17 + 2 * base, y / 13 - 2 * base);
    const grao = ruido(x / 3.7, y / 3.7);
    const mancha = base * 0.54 + redemoinho * 0.37 + grao * 0.09;
    const margemViva = margem + 0.12 * (mancha - 0.48) + 0.027 * Math.sin(v * 13 + u * 10);
    const borda = limitar((0.99 - margemViva) / 0.13);
    // Bancos de lodo e reflexo estreito do menisco; porosidade fosca de cinza, gelo e terra.
    const reflexo = liquido ? Math.exp(-((mancha - 0.57) ** 2) / 0.00038) * (0.19 + 0.2 * grao) : 0;
    const pigmento = limitar((mancha - 0.25) * 1.85 + reflexo);
    const a = pigmento < 0.58 ? fundo : meio;
    const b = pigmento < 0.58 ? meio : luz;
    const t = pigmento < 0.58 ? pigmento / 0.58 : (pigmento - 0.58) / 0.42;
    const i = (y * LADO + x) * 4;
    imagem.data[i] = (a >> 16) * (1-t) + (b >> 16) * t;
    imagem.data[i+1] = ((a >> 8) & 255) * (1-t) + ((b >> 8) & 255) * t;
    imagem.data[i+2] = (a & 255) * (1-t) + (b & 255) * t;
    const opacidade = materia === 'consagrado' ? 0.27 : materia === 'nevoa' ? 0.32 : materia === 'geada' ? 0.58 : 0.82;
    imagem.data[i + 3] = 255 * borda * opacidade * (0.6 + 0.4 * redemoinho);
  }
  g.putImageData(imagem, 0, 0);
  // Os detalhes decorativos também terminam na margem pintada.
  g.save();
  if (materia === 'pantano') {
    g.globalCompositeOperation = 'source-atop';
    reflexosNoLodo(g);
  } else if (materia === 'brasas' || materia === 'geada') {
    g.globalCompositeOperation = 'source-atop';
    placas(g, materia === 'brasas');
  }
  else if (materia === 'consagrado') gravarSelo(g);
  g.restore();
  return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }) });
}
