// O cenário em pé do exterior do Mundo (marco 43, 15/11/2026, D-177): as árvores, as rochas, os rochedos da montanha
// e os objetos da vila, em sprites pré-renderizados de modelos 3D (src/assets/cenario, tools/objetos --cenario), com a
// mesma luz e o mesmo contorno dos outros objetos. Cada sprite fica de pé no chão erguido (a projeção com o relevo) e
// na profundidade da diagonal dele: quem passa atrás da árvore fica atrás dela.
// O que vai em cada célula sai da fase (o obstáculo natural, data/mundo/cenario.json pelo bioma) e da composição dos
// lugares (world/composicao-cenario.ts), sem sorteio (o hash da célula escolhe a variante, o deslocamento e o
// tamanho). Para o celular: só os blocos de 16×16 perto da câmera têm sprites; os longe são soltos.

import { Assets, CanvasSource, Container, Sprite, Texture } from 'pixi.js';
import CATALOGO from '../assets/cenario/catalogo.json';
import { ehNome, itensDoCenario, type ItemDoCenario, type NomeCenario } from '../world/itens-do-cenario';
export { itensDoCenario, type ItemDoCenario } from '../world/itens-do-cenario';
import type { Fase } from '../world/fase';
import { OBSTACULO } from '../world/geografia';
import { raioDaSombra, type RegrasDaCamuflagem } from '../world/camuflagem';
import type { PecaDoCenario } from '../world/composicao-cenario';
import { CELULA_PX } from './camera-calculo';
import type { Projecao } from './projecao';
import { deslocamentoNoPlano } from './solo/malha-relevo';
import { ehLuzDoMundo, registrarUrlDaLuz } from './luzes-do-mundo';

const URLS = import.meta.glob<string>('../assets/cenario/*.webp', { eager: true, query: '?url', import: 'default' });
for (const [caminho, url] of Object.entries(URLS)) {
  const nome = caminho.slice(caminho.lastIndexOf('/') + 1, -'.webp'.length);
  if (ehLuzDoMundo(nome)) registrarUrlDaLuz(nome, url);
}
/** Pixels da imagem por pixel do jogo (renderizadas a 96 px por célula). */
const RESOLUCAO = 2;
const BLOCO = 16;
/** Margem (células) em volta da vista onde o bloco já ganha os sprites; além do triplo, são soltos. */
const MARGEM = 6;
/** Marco 43 (D-177): a árvore ou o objeto na frente do jogador fica translúcido (o alpha e a velocidade da troca). */
const ALPHA_NA_FRENTE = 0.32;
const TROCA_POR_MS = 1 / 180;
/** Marco 44 (D-178): até quantas células (na tela) em volta do jogador o cenário fica transparente. */
const RAIO_TRANSPARENTE = 2.6;

/** A sombra de contato: um disco com borda macia, desenhado uma vez (no plano, vira a elipse do isométrico). */
let texturaSombra: Texture | null = null;
function sombra(): Texture {
  if (texturaSombra && !texturaSombra.destroyed) return texturaSombra;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,0.55)');
    r.addColorStop(0.6, 'rgba(0,0,0,0.3)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  texturaSombra = new Texture({ source: new CanvasSource({ resource: c }) });
  return texturaSombra;
}

/** 20/12/2026. O cenário e as árvores vivas usam o mesmo recorte, escala, sombra e transparência. */
export function carregarPecaDoCenario(nome: NomeCenario): Promise<Texture> | undefined {
  const url = URLS[`../assets/cenario/${nome}.webp`];
  return url ? Assets.load<Texture>(url) : undefined;
}

export function aplicarPecaDoCenario(s: Sprite, nome: NomeCenario, t: Texture): void {
  const c = CATALOGO[nome];
  s.texture = t;
  s.anchor.set(c.ancoraX / c.largura, c.ancoraY / c.altura);
  s.visible = true;
}

export function criarSombraDoCenario(): Sprite {
  const s = new Sprite(sombra());
  s.anchor.set(0.5);
  return s;
}

export function posicionarPecaDoCenario(corpo: Container, sb: Sprite, it: ItemDoCenario, p: Projecao, mata: number): void {
  const cx = (it.x + 0.5) * CELULA_PX;
  const cy = (it.y + 0.5) * CELULA_PX;
  const d = deslocamentoNoPlano(p.alturaDoChao(cx, cy));
  const raio = (CATALOGO[it.nome].largura / RESOLUCAO) * it.escala * 0.42 * mata;
  sb.alpha = mata > 1 ? 0.7 : 1;
  sb.position.set(cx - d, cy - d);
  sb.width = raio * 2;
  sb.height = raio * 2;
  const q = p.projetar(cx, cy);
  corpo.position.set(q.x, q.y);
  corpo.scale.set(it.escala / RESOLUCAO);
  corpo.zIndex = q.z;
}

/** Também reduz a opacidade das árvores de trás se muito perto do jogador (D-178). */
export function esmaecerPecaDoCenario(s: Container, nome: NomeCenario, pj: ReturnType<Projecao['projetar']> | null, dtMs: number): void {
  let alvo = 1;
  if (pj && s.visible && s.zIndex > pj.z) {
    const c = CATALOGO[nome];
    const esc = s.scale.x;
    const esquerda = s.x - c.ancoraX * esc;
    const topo = s.y - c.ancoraY * esc;
    const meioDoCorpo = pj.y - CELULA_PX * 0.5;
    if (pj.x > esquerda && pj.x < esquerda + c.largura * esc && meioDoCorpo > topo && meioDoCorpo < s.y) alvo = ALPHA_NA_FRENTE;
  }
  if (pj && s.visible && Math.abs(s.x - pj.x) < RAIO_TRANSPARENTE * CELULA_PX && Math.abs(s.y - pj.y) < RAIO_TRANSPARENTE * CELULA_PX * 0.6) alvo = ALPHA_NA_FRENTE;
  if (s.alpha !== alvo) {
    const passo = dtMs * TROCA_POR_MS;
    s.alpha = alvo > s.alpha ? Math.min(alvo, s.alpha + passo) : Math.max(alvo, s.alpha - passo);
  }
}

export interface CenarioIso {
  /** Põe os sprites dos blocos perto da vista (retângulo em px de plano) e solta os longe. */
  atualizar: (vista: readonly [number, number, number, number], jogador?: { x: number; y: number } | null, dtMs?: number) => void;
  destruir: () => void;
}

export function criarCenarioIso(camada: Container, chao: Container, fase: Fase, p: Projecao, pecas: readonly PecaDoCenario[] = [], camuflagem?: RegrasDaCamuflagem, ocultas?: import('./fontes-ocultas').FontesOcultas, dx = 0, dy = 0): CenarioIso | null {
  const itens = itensDoCenario(fase, pecas);
  if (itens.length === 0) return null;
  const porLinha = Math.ceil(fase.largura / BLOCO);
  const blocos = new Map<number, { itens: ItemDoCenario[]; sprites: Sprite[] | null; corpos: Sprite[] }>();
  const sombras = new Container({ label: 'sombras-cenario' });
  chao.addChild(sombras);
  for (const it of itens) {
    const k = Math.floor(it.y / BLOCO) * porLinha + Math.floor(it.x / BLOCO);
    const b = blocos.get(k) ?? { itens: [], sprites: null, corpos: [] };
    b.itens.push(it);
    blocos.set(k, b);
  }
  const revisoes = new WeakMap<Sprite[], number>();
  const texturas = new Map<NomeCenario, Texture>();
  let destruido = false;
  const pedidas = new Set<NomeCenario>();
  const pedir = (nome: NomeCenario) => {
    if (pedidas.has(nome)) return;
    pedidas.add(nome);
    void carregarPecaDoCenario(nome)?.then((t) => {
      if (destruido) return;
      texturas.set(nome, t);
      // Os sprites que esperavam esta textura.
      for (const b of blocos.values()) for (const s of b.sprites ?? []) if (s.label === nome && s.texture !== t) aplicarPecaDoCenario(s, nome, t);
    }).catch(() => undefined);
  };
  const montar = (b: { itens: ItemDoCenario[]; sprites: Sprite[] | null; corpos: Sprite[] }) => {
    b.sprites = b.itens.flatMap((it) => {
      // Marco 44 (15/11/2026, D-178): na mata fechada, a sombra da árvore tem `areaNaMata` vezes a área (a zona de
      // fácil camuflagem, world/camuflagem.ts), mais clara para as sombras emendadas não virarem breu.
      const ix = Math.round(it.x);
      const iy = Math.round(it.y);
      const mata = camuflagem && fase.obstaculos?.[iy * fase.largura + ix] === OBSTACULO.arvore ? raioDaSombra(fase, ix, iy, camuflagem) / camuflagem.raioSombra : 1;
      const sb = criarSombraDoCenario();
      sombras.addChild(sb);
      const s = new Sprite();
      s.label = it.nome;
      posicionarPecaDoCenario(s, sb, it, p, mata);
      const t = texturas.get(it.nome);
      if (t) aplicarPecaDoCenario(s, it.nome, t);
      else {
        s.visible = false;
        pedir(it.nome);
      }
      camada.addChild(s);
      return [s, sb];
    });
    b.corpos = b.sprites.filter((s) => ehNome(s.label));
  };
  const soltar = (b: { sprites: Sprite[] | null; corpos: Sprite[] }) => {
    for (const s of b.sprites ?? []) s.destroy();
    b.sprites = null;
    b.corpos = [];
  };
  /** O que está mais perto da câmera que o jogador e cobre o corpo dele na tela fica translúcido (só os blocos em volta). */
  const esmaecer = (jogador: { x: number; y: number } | null, dtMs: number) => {
    const pj = jogador ? p.projetar((jogador.x + 0.5) * CELULA_PX, (jogador.y + 0.5) * CELULA_PX) : null;
    const bjx = jogador ? Math.floor(jogador.x / BLOCO) : -9;
    const bjy = jogador ? Math.floor(jogador.y / BLOCO) : -9;
    for (const [k, b] of blocos) {
      if (!b.sprites) continue;
      const bx = k % porLinha;
      const by = Math.floor(k / porLinha);
      const vizinho = Math.abs(bx - bjx) <= 1 && Math.abs(by - bjy) <= 1;
      for (const s of b.corpos) esmaecerPecaDoCenario(s, s.label as NomeCenario, vizinho ? pj : null, dtMs);
    }
  };
  return {
    atualizar: ([x0, y0, x1, y1], jogador = null, dtMs = 16) => {
      const m = MARGEM * CELULA_PX;
      for (const [k, b] of blocos) {
        const bx = (k % porLinha) * BLOCO * CELULA_PX;
        const by = Math.floor(k / porLinha) * BLOCO * CELULA_PX;
        const lado = BLOCO * CELULA_PX;
        const perto = (folga: number) => bx + lado > x0 - folga && bx < x1 + folga && by + lado > y0 - folga && by < y1 + folga;
        if (!b.sprites && perto(m)) montar(b);
        else if (b.sprites && !perto(m * 3)) soltar(b);
        if (ocultas && b.sprites && revisoes.get(b.sprites) !== ocultas.revisao) {
          revisoes.set(b.sprites, ocultas.revisao);
          b.itens.forEach((it, i) => {
            if (!it.natural) return;
            const mostrar = !ocultas.em(it.x + dx, it.y + dy);
            const corpo = b.sprites?.[2 * i], sombra = b.sprites?.[2 * i + 1];
            if (corpo) corpo.renderable = mostrar;
            if (sombra) sombra.renderable = mostrar;
          });
        }
      }
      esmaecer(jogador, dtMs);
    },
    destruir: () => {
      destruido = true;
      for (const b of blocos.values()) soltar(b);
      sombras.destroy();
    },
  };
}
