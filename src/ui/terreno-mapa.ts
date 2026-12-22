import { codigoDeTipo, type Fase } from '../world/fase';
import { OBSTACULO } from '../world/geografia';
import type { Ponto } from './referencias-mapa';
import type { cartografia } from './cartografia';

type Projecao = ReturnType<typeof cartografia>;

/** A matriz projeta os cantos. Os marcadores e o inverso dos cliques usam o centro da célula. */
export function janelaDoMapa(centro: Ponto, w: number, h: number, escala: number): Projecao {
  const e = w / 2 - (centro.x - centro.y) * escala;
  const f = h / 2 - (centro.x + centro.y + 1) * escala / 2;
  return {
    matriz: { a: escala, b: escala / 2, c: -escala, d: escala / 2, e, f },
    ponto: (x, y) => ({ x: e + (x - y) * escala, y: f + (x + y + 1) * escala / 2 }),
    celula: (x, y) => ({
      x: Math.floor((y - f + (x - e) / 2) / escala),
      y: Math.floor((y - f - (x - e) / 2) / escala),
    }),
  };
}

const VAZIO = codigoDeTipo('vazio'), MURO = codigoDeTipo('parede'), FACHADA = codigoDeTipo('fachada');
const AGUA = codigoDeTipo('agua'), ESTRADA = codigoDeTipo('estrada'), PISO = codigoDeTipo('piso');
const RES = 2; // Quatro amostras de luz por célula.
const LIMITE = 16;

function grao(x: number, y: number): number {
  const h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296;
}

/** Tinta por célula, com luz rasante de noroeste, vegetação e linha das margens.
 * As posições do ruído são globais, inclusive quando o fundo é repintado depois de caminhar. */
function pintar(c: HTMLCanvasElement, fase: Fase, x0: number, y0: number, n: number): void {
  const g = c.getContext('2d');
  if (!g) return;
  c.width = c.height = n * RES;
  const img = g.createImageData(n * RES, n * RES);
  const cel = fase.celulas, alt = fase.alturas, obs = fase.obstaculos, l = fase.largura;
  // Evita milhares de caminhos vetoriais sobrepostos nos bosques densos.
  const tintaEm = (p: number, tinta: number, valor: number) => {
    img.data[p] = (tinta >>> 16) + valor;
    img.data[p + 1] = ((tinta >>> 8) & 255) + valor;
    img.data[p + 2] = (tinta & 255) + valor;
    img.data[p + 3] = 255;
  };
  for (let j = 0; j < n; j++) {
    const y = y0 + j;
    if (y < 0 || y >= fase.altura) continue;
    for (let i = 0; i < n; i++) {
      const x = x0 + i;
      if (x < 0 || x >= l) continue;
      const k = y * l + x;
      const t = cel[k];
      if (t === VAZIO) continue;
      const o = obs?.[k], h = alt?.[k] ?? 0;
      const a = alt?.[k - l] ?? h, d = alt?.[k + l] ?? h;
      const esq = alt?.[k - 1] ?? h, dir = alt?.[k + 1] ?? h;
      const r = grao(x, y), u = grao(y, x + 13);
      const luz = Math.max(-50, Math.min(46, (d - a + (dir - esq) * .45) * 14));
      let tinta = 0x89905f;
      let valor = luz + (r - .5) * 12 + h * 2;
      let detalhe = 0;
      if (t === AGUA) {
        const margem = cel[k - 1] !== AGUA || cel[k + 1] !== AGUA || cel[k - l] !== AGUA || cel[k + l] !== AGUA;
        tinta = margem ? 0x7ca39a : 0x2b6173;
        valor = (r - .5) * 8;
        if (!margem && r < .06) detalhe = 24;
      } else if (t === ESTRADA) {
        tinta = 0xe0b77b;
        valor = luz * .45 + r * 12;
      } else if (t === MURO || t === FACHADA) {
        if (o === OBSTACULO.montanha || o === OBSTACULO.rochedo) {
          // Realça a crista da serra e a face iluminada de cada lasca.
          tinta = 0x4e4541;
          valor = luz * 1.3 + h * 3 + (r - .5) * 30;
          detalhe = 14 + u * 26;
        } else {
          tinta = t === FACHADA ? 0x715140 : 0x322b28;
          valor = r * 11;
        }
      } else if (o === OBSTACULO.arvore || o === OBSTACULO.arbusto) {
        tinta = 0x234638;
        detalhe = 12 + r * 25;
      } else if (t === PISO) tinta = fase.exterior ? 0x9c8b68 : 0xa68860;
      else if (obs) {
        // A sombra une as copas próximas, sem obscurecer estradas ou pontes.
        const copas = Number(obs[k - l] === OBSTACULO.arvore) + Number(obs[k - 1] === OBSTACULO.arvore)
          + Number(obs[k + 1] === OBSTACULO.arvore) + Number(obs[k + l] === OBSTACULO.arvore);
        if (copas) {
          tinta = copas > 1 ? 0x355841 : 0x597045;
          valor += (u - .5) * 24;
          detalhe = r * 16;
        }
      }
      const topo = t !== AGUA && (h - a >= 2 || h - esq >= 2) ? 38 : 0;
      const pe = t !== AGUA && (h - d >= 2 || h - dir >= 2) ? -46 : 0;
      const p = (j * n * RES + i) * RES * 4;
      const proxima = p + n * RES * 4;
      tintaEm(p, tinta, valor + topo + detalhe);
      tintaEm(p + 4, tinta, valor + (h > a ? topo : pe) * .7 + detalhe * .15);
      tintaEm(proxima, tinta, valor + (h > esq ? topo : pe) * .7 - detalhe * .24);
      tintaEm(proxima + 4, tinta, valor + pe - detalhe * .65);
    }
  }
  g.putImageData(img, 0, 0);
}

/** Só guarda a vizinhança visível mais uma folga. O carimbo troca ambientes e muta spawns no lugar. */
export function criarFundoDoMapa(fase: Fase) {
  const fundo = document.createElement('canvas');
  let x0 = 0, y0 = 0, anterior: Fase['ambientes'] | null = null;
  return (g: CanvasRenderingContext2D, mapa: Projecao, w: number, h: number) => {
    const m = mapa.matriz;
    const centro = mapa.celula(w / 2, h / 2);
    const raio = Math.ceil((w / 4 + h / 2) / m.a) + 2;
    const n = (raio + LIMITE) * 2;
    if (anterior !== fase.ambientes || fundo.width !== n * RES ||
        Math.abs(centro.x - x0 - n / 2) >= LIMITE || Math.abs(centro.y - y0 - n / 2) >= LIMITE) {
      x0 = centro.x - n / 2;
      y0 = centro.y - n / 2;
      pintar(fundo, fase, x0, y0, n);
      anterior = fase.ambientes;
    }
    g.fillStyle = '#211e1c';
    g.fillRect(0, 0, w, h);
    g.save();
    g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    g.imageSmoothingEnabled = true;
    g.drawImage(fundo, x0, y0, n, n);
    g.restore();
  };
}
