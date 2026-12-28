// Personagens pré-renderizados de modelos 3D CC0 (marco 32, 31/10/2026, D-131). Cada modelo é um atlas
// (tools/sprites/: Quaternius e KayKit, licenças em src/assets/personagens/LICENCAS.md) com 8 direções na grade (as
// linhas: 0 = +x, girando 45° para +y) e os quadros de cada estado (as colunas). O atlas só carrega quando um modelo
// aparece na cena; até lá (ou se falhar), quem pede recebe null e o token desenhado de antes continua.
// As classes trazem também as mãos de cada quadro (onde a arma é presa) e as armas têm um atlas por desenho, com os
// 6 graus de raridade lado a lado (equipamento-3d.ts).

import { Assets, Rectangle, Texture } from 'pixi.js';
import CATALOGO from '../assets/personagens/catalogo.json';
import CATALOGO_ARMAS from '../assets/personagens/armas/catalogo.json';
import { AtlasParados } from './atlas-parados';
import { DESENHOS_DE_GARRAS, ehNucleo, TOMOS, tomoFechado } from './equipamento-3d';
import { CELULA_PX } from './camera-calculo';
import { SEM_PASSO, type EstadoPersonagem } from './quadros-personagem';

const URLS = import.meta.glob<string>('../assets/personagens/*.webp', { query: '?url', import: 'default' });
const URLS_ARMAS = import.meta.glob<string>('../assets/personagens/armas/*.webp', { query: '?url', import: 'default' });

/** Uma mão no quadro: o punho (px do quadro), o ângulo da arma (rad, 0 = para cima), o encurtamento e se está na frente. */
export interface Mao {
  x: number;
  y: number;
  angulo: number;
  encurta: number;
  frente: boolean;
}

interface Entrada {
  quadroL: number;
  quadroA: number;
  ancoraX: number;
  ancoraY: number;
  pxCelula: number;
  colunas: number;
  /** Colunas por faixa (cada faixa com as 8 direções); sem ela, uma faixa só. */
  faixa?: number;
  altura: number;
  estados: Partial<Record<EstadoPersonagem, { inicio: number; n: number }>>;
  maos?: { d: number[]; e: number[] };
}

interface EntradaArma {
  celL: number;
  celA: number;
  pegaX: number;
  pegaY: number;
}

const CAT = CATALOGO as Readonly<Record<string, Entrada>>;
const CAT_ARMAS = CATALOGO_ARMAS as Readonly<Record<string, EntradaArma>>;

/** Marco 63 (23/12/2026, D-239): o Artífice usa o corpo do Alquimista, então o atlas (só sem GPU) é o dele também. */
const doAtlas = (nome: string): string => nome.replace(/^tecnoartifice/, 'alquimista').replace('~engrenagem', '~retorta');

function entrada(pedido: string): Entrada | null {
  const nome = doAtlas(pedido);
  return Object.hasOwn(CAT, nome) ? (CAT[nome] ?? null) : null;
}

/** As colunas do estado no atlas (o atlas sem o estado andando cai no estado sem passo). */
function colunasDoEstado(e: Entrada, estado: EstadoPersonagem): { inicio: number; n: number } | null {
  return e.estados[estado] ?? e.estados[SEM_PASSO[estado]] ?? null;
}

function urlEm(urls: Record<string, () => Promise<string>>, nome: string): Promise<string> | null {
  const carregar = Object.entries(urls).find(([caminho]) => caminho.endsWith(`/${nome}.webp`))?.[1];
  return carregar ? carregar() : null;
}

/** O endereço do atlas (carregado sob demanda), ou null se o modelo não tiver um. */
export function urlDoAtlas(nome: string): Promise<string> | null {
  return urlEm(URLS, doAtlas(nome));
}

/** O endereço do atlas da arma e as medidas dela (null se o desenho não tiver modelo). */
export function armaDe(modelo: string): { url: Promise<string>; medidas: EntradaArma } | null {
  const medidas = Object.hasOwn(CAT_ARMAS, modelo) ? CAT_ARMAS[modelo] : undefined;
  const url = medidas ? urlEm(URLS_ARMAS, modelo) : null;
  return medidas && url ? { url, medidas } : null;
}

/** Marco 46 (D-189): há atlas para a camada (`<corpo>~<propósito>.<peça>-<grau>`)? */
export const existeAtlas = (nome: string): boolean => Object.hasOwn(CAT, doAtlas(nome));

/** Há modelo 3D para a arma? */
// Marco 61 (D-223): o apetrecho de garras só existe em tempo real (o atlas não o tem).
export const existeArma3d = (modelo: string): boolean => Object.hasOwn(CAT_ARMAS, modelo) || DESENHOS_DE_GARRAS.has(modelo) || ehNucleo(modelo);

/** As medidas do atlas em px (o quadro, a âncora dos pés e a primeira coluna de cada estado). */
export function atlasDe(nome: string): Entrada | null {
  return entrada(nome);
}

/** A mão (`d` direita, `e` esquerda) no quadro da direção e da coluna, se a classe tiver as medidas. */
export function maoNoQuadro(nome: string, lado: 'd' | 'e', direcao: number, coluna: number): Mao | null {
  const e = entrada(nome);
  const v = e?.maos?.[lado];
  if (!e || !v) return null;
  const i = (direcao * e.colunas + coluna) * 5;
  const x = v[i];
  if (x === undefined) return null;
  return { x, y: v[i + 1] ?? 0, angulo: v[i + 2] ?? 0, encurta: v[i + 3] ?? 1, frente: v[i + 4] === 1 };
}

/** Quanto podem ocupar, somados, os atlas que nenhuma cena usa (MiB): de três a cinco espécies prontas para voltar. */
const LIMITE_PARADOS_MB = 96;
/** Quanto tempo de jogo na tela (ms) o atlas fica com a cena sem ninguém o pedir. */
const LARGAR_APOS_MS = 60_000;
const CONFERIR_A_CADA_MS = 5000;

/** Um para a página toda: a cena seguinte (outro andar, outra sala) aproveita os da anterior. */
const parados = new AtlasParados<Texture>({
  carregar: (url) => Assets.load<Texture>(url),
  fechar: async (url, t) => {
    const imagem: unknown = t.source.resource;
    await Assets.unload(url);
    // Sem isto a imagem só sai da memória quando a coleta do lixo passar.
    if (typeof ImageBitmap !== 'undefined' && imagem instanceof ImageBitmap) imagem.close();
  },
  mb: (t) => (t.source.pixelWidth * t.source.pixelHeight * 4) / 1_048_576,
}, LIMITE_PARADOS_MB);

interface Base {
  textura: Texture;
  url: string;
  /** Os recortes já pedidos, por direção e coluna (ou pelo grau, na arma). */
  quadros: Map<number, Texture>;
  /** A última vez em que alguém o pediu, no relógio da cena. */
  uso: number;
}

export class AtlasDePersonagens {
  private readonly bases = new Map<string, Base | 'carregando' | 'falhou'>();
  /** O tempo de jogo na tela: parado enquanto a aba está escondida. */
  private relogio = 0;
  private agoraMs = 0;
  private conferido = 0;
  carregando(nome: string): boolean { return this.bases.get(nome) === 'carregando'; }

  async preparar(modelos: string[], armas: string[] = []): Promise<void> {
    await Promise.all([
      ...[...new Set(modelos)].filter(n => this.existe(n)).map(async n => {
        await this.abrir(n, urlDoAtlas(n));
      }),
      ...[...new Set(armas.flatMap(n => TOMOS.has(n) ? [n, tomoFechado(n)] : [n]))].map(async n => {
        await this.abrir(`arma:${n}`, armaDe(n)?.url ?? null);
      }),
    ]);
  }

  private destruido = false;

  /**
   * 28/12/2026 (D-258): uma vez por quadro da cena. O atlas do corpo que ninguém pediu por um minuto deixa a cena (as armas
   * são pequenas e ficam). Quem está à vista é pedido a cada quadro, então o que sai não está em nenhuma figura visível.
   */
  passar(agoraMs: number): void {
    // A aba que volta depois de meia hora não conta como meia hora sem uso.
    this.relogio += Math.min(250, Math.max(0, agoraMs - this.agoraMs));
    this.agoraMs = agoraMs;
    if (this.relogio - this.conferido < CONFERIR_A_CADA_MS) return;
    this.conferido = this.relogio;
    for (const [nome, b] of this.bases) {
      if (typeof b === 'string' || nome.startsWith('arma:') || this.relogio - b.uso < LARGAR_APOS_MS) continue;
      this.bases.delete(nome);
      this.largar(b);
    }
  }

  private largar(b: Base): void {
    for (const t of b.quadros.values()) t.destroy(false);
    b.quadros.clear();
    parados.largar(b.url, b.textura);
  }

  private async abrir(chave: string, endereco: Promise<string> | null): Promise<void> {
    if (!endereco) return;
    const url = await endereco;
    const textura = await parados.pegar(url);
    const nova: Base = { textura, url, quadros: new Map<number, Texture>(), uso: this.relogio };
    // Chegou tarde (a cena acabou) ou por dois caminhos ao mesmo tempo: esta não é de ninguém.
    if (this.destruido || typeof (this.bases.get(chave) ?? '') !== 'string') this.largar(nova);
    else this.bases.set(chave, nova);
  }

  /** Há atlas para o modelo (pronto ou não)? */
  existe(nome: string): boolean {
    return entrada(nome) !== null;
  }

  /** O atlas pronto; na primeira vez, pede e devolve null. O endereço só é procurado quando falta. */
  private base(chave: string, endereco: () => Promise<string> | null): Base | null {
    const b = this.bases.get(chave);
    if (b) {
      if (typeof b === 'string') return null;
      b.uso = this.relogio;
      return b;
    }
    const url = endereco();
    this.bases.set(chave, url ? 'carregando' : 'falhou');
    this.abrir(chave, url).catch(() => {
      this.bases.set(chave, 'falhou');
    });
    return null;
  }

  private recorte(b: Base, chave: number, x: number, y: number, l: number, a: number): Texture {
    let t = b.quadros.get(chave);
    if (!t) {
      t = new Texture({ source: b.textura.source, frame: new Rectangle(x, y, l, a) });
      b.quadros.set(chave, t);
    }
    return t;
  }

  /** A coluna do quadro do estado no atlas. */
  coluna(nome: string, estado: EstadoPersonagem, indice: number): number {
    const e = entrada(nome);
    const faixa = e ? colunasDoEstado(e, estado) : null;
    return faixa ? faixa.inicio + Math.min(faixa.n - 1, indice) : 0;
  }

  /** A textura do quadro (null enquanto o atlas carrega). */
  quadro(nome: string, estado: EstadoPersonagem, direcao: number, indice: number): Texture | null {
    const e = entrada(nome);
    const base = e ? this.base(nome, () => urlDoAtlas(nome)) : null;
    if (!e || !base) return null;
    const coluna = this.coluna(nome, estado, indice);
    // Marco 32 (D-131): o atlas em faixas (a largura fica abaixo de 4096 px com os estados andando).
    const porFaixa = e.faixa ?? e.colunas;
    const x = (coluna % porFaixa) * e.quadroL;
    const y = (Math.floor(coluna / porFaixa) * 8 + direcao) * e.quadroA;
    return this.recorte(base, coluna * 8 + direcao, x, y, e.quadroL, e.quadroA);
  }

  /** A arma do grau (0 a 5) e o punho (fração do recorte), ou null enquanto carrega. */
  arma(modelo: string, grau: number): { textura: Texture; pegaX: number; pegaY: number } | null {
    const m = Object.hasOwn(CAT_ARMAS, modelo) ? CAT_ARMAS[modelo] : undefined;
    const base = this.base(`arma:${modelo}`, () => armaDe(modelo)?.url ?? null);
    if (!m || !base) return null;
    const g = Math.max(0, Math.min(5, grau));
    return { textura: this.recorte(base, g, g * m.celL, 0, m.celL, m.celA), pegaX: m.pegaX / m.celL, pegaY: m.pegaY / m.celA };
  }

  /** Quantos quadros o estado tem. */
  quadrosDe(nome: string, estado: EstadoPersonagem): number {
    const e = entrada(nome);
    return (e ? colunasDoEstado(e, estado)?.n : undefined) ?? 1;
  }

  /** A âncora (fração do quadro e px), a escala para o jogo e a altura do topo acima dos pés (px de mundo). */
  medidas(nome: string): { ancoraX: number; ancoraY: number; ancoraPxX: number; ancoraPxY: number; escala: number; topo: number } | null {
    const e = entrada(nome);
    if (!e) return null;
    return { ancoraX: e.ancoraX / e.quadroL, ancoraY: e.ancoraY / e.quadroA, ancoraPxX: e.ancoraX, ancoraPxY: e.ancoraY, escala: CELULA_PX / e.pxCelula, topo: e.altura * CELULA_PX };
  }

  destruir(): void {
    this.destruido = true;
    for (const b of this.bases.values()) if (typeof b !== 'string') this.largar(b);
    this.bases.clear();
  }
}
