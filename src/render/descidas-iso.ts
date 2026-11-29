// Marco 57 (28/11/2026, D-210): as escadarias no isométrico como peças de arte (src/assets/descidas, feitas por
// tools/objetos/descidas.ts a partir de modelos 3D: os degraus de pedra gasta, as paredes da vala, o arco escuro do fim
// com as tochas, a balaustrada e, na entrada do exterior, a fachada inteira). O nome e a pegada vêm de
// world/pecas-de-descida.ts; a imagem fica com a âncora no canto da pegada, na altura do chão da escadaria.
// As partes: o `chao` fica debaixo de quem anda (no fundo da camada das entidades: o plano tem a matriz da projeção); a `frente` (a parede do lado de quem olha) e a
// `fachada` ficam de pé com quem anda, cortadas em faixas verticais, cada faixa com a profundidade da célula mais à
// frente debaixo dela: quem passa atrás some atrás, quem passa na frente fica na frente. A frente fica translúcida com o
// jogador dentro da vala, e a fachada com ele atrás dela.

import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import CATALOGO from '../assets/descidas/catalogo.json';
import type { Escadaria } from '../world/escadaria';
import { celulasDaEscadaria } from '../world/escadaria';
import type { Fase } from '../world/fase';
import { ladoDaFrente, nomeDaPeca, pegadaDaPeca } from '../world/pecas-de-descida';
import { CELULA_PX } from './camera-calculo';
import { profundidade, type Projecao } from './projecao';
import { relevoDaFase } from './relevo-tela';

const URLS = import.meta.glob<string>('../assets/descidas/*.webp', { eager: true, query: '?url', import: 'default' });
/** Pixels da imagem por pixel do jogo (renderizadas a 96 px por célula). */
const RESOLUCAO = 2;
/** A largura das faixas de pé (px da imagem). */
const FAIXA = 24;
const ALPHA_DENTRO = 0.35;
const ZINDEX_DO_CHAO = -1e7;
const TROCA_POR_MS = 1 / 160;
/** Meia largura do losango de uma célula na tela (px do jogo). */
const MEIA_CELULA = CELULA_PX * Math.SQRT1_2;

type Peca = { largura: number; altura: number; ancoraX: number; ancoraY: number; partes: string[] };
const PECAS: Readonly<Record<string, Peca>> = CATALOGO;

/** A escadaria tem peça de arte (as outras ficam com o desenho simples de render/escadarias-iso.ts). */
export function temPeca(e: Escadaria): boolean {
  return Object.hasOwn(PECAS, nomeDaPeca(e));
}

/** Carrega as imagens das peças da fase antes de a cena aparecer (a escadaria não pipoca depois da tela de carregamento). */
export async function precarregarDescidas(fase: Fase): Promise<void> {
  const urls = new Set<string>();
  for (const e of fase.escadarias ?? []) {
    const nome = nomeDaPeca(e);
    for (const parte of PECAS[nome]?.partes ?? []) {
      const url = urlDa(nome, parte);
      if (url) urls.add(url);
    }
  }
  await Promise.all([...urls].map((u) => Assets.load<Texture>(u)));
}

/** As células cobertas pelos degraus das escadarias com peça (o relevo e as paredes não se desenham nelas). */
export function celulasCobertas(fase: Fase): Set<number> {
  const r = new Set<number>();
  for (const e of fase.escadarias ?? []) if (temPeca(e)) for (const c of celulasDaEscadaria(e)) r.add(c.y * fase.largura + c.x);
  return r;
}

export interface DescidasIso {
  atualizar: (jogador: { x: number; y: number } | null, dtMs: number) => void;
  destruir: () => void;
}

interface DePe {
  sprites: Sprite[];
  alpha: number;
  /** O jogador está na posição em que esta parte deve ficar translúcida? */
  esconde: (x: number, y: number) => boolean;
}

function urlDa(nome: string, parte: string): string | undefined {
  return URLS[`../assets/descidas/${nome}__${parte}.webp`];
}

/** As peças da fase, na camada das entidades: o chão por baixo de tudo o que está de pé, a frente e a fachada em faixas. */
export function criarDescidasIso(entidades: Container, fase: Fase, p: Projecao): DescidasIso | null {
  const escadarias = (fase.escadarias ?? []).filter(temPeca);
  if (!escadarias.length) return null;
  const pxPorNivel = relevoDaFase(fase)?.pxPorNivel ?? 12;
  const feitos: Sprite[] = [];
  const dePe: DePe[] = [];
  let destruido = false;
  for (const e of escadarias) {
    const nome = nomeDaPeca(e);
    const peca = PECAS[nome];
    if (!peca) continue;
    const { x0, y0 } = pegadaDaPeca(e);
    const q = p.projetar(x0 * CELULA_PX, y0 * CELULA_PX);
    const origem = { x: q.x, y: q.z - e.chao * pxPorNivel };
    const celulasDe = celulasDaParte(e);
    const degraus = new Set(celulasDaEscadaria(e).map((c) => c.y * fase.largura + c.x));
    const dentro = (x: number, y: number) => degraus.has(Math.round(y) * fase.largura + Math.round(x));
    // Atrás da fachada: ao norte dela, ou ao lado e acima da linha da frente (quem ela tapa na tela).
    const f = e.estrutura;
    const atras = (x: number, y: number) => (f ? x >= e.x + f.ox - 2 && x < e.x + f.ox + f.largura + 1 && y >= e.y + f.oy - 3 && y < e.y + f.oy + f.altura - 0.5 : false);
    for (const parte of peca.partes) {
      const url = urlDa(nome, parte);
      if (!url) continue;
      const grupo: DePe = { sprites: [], alpha: 1, esconde: parte === 'fachada' ? atras : dentro };
      if (parte !== 'chao') dePe.push(grupo);
      void Assets.load<Texture>(url).then((t) => {
        if (destruido) return;
        if (parte === 'chao') {
          const s = new Sprite(t);
          s.anchor.set(peca.ancoraX / peca.largura, peca.ancoraY / peca.altura);
          s.scale.set(1 / RESOLUCAO);
          s.position.set(origem.x, origem.y);
          s.label = `descida-${nome}-chao`;
          // Por baixo de tudo o que está de pé (o plano do terreno fica fora desta camada, mais embaixo).
          s.zIndex = ZINDEX_DO_CHAO;
          entidades.addChild(s);
          feitos.push(s);
          return;
        }
        const celulas = celulasDe(parte);
        for (let sx = 0; sx < peca.largura; sx += FAIXA) {
          const w = Math.min(FAIXA, peca.largura - sx);
          const s = new Sprite(new Texture({ source: t.source, frame: new Rectangle(t.frame.x + sx, t.frame.y, w, peca.altura) }));
          s.scale.set(1 / RESOLUCAO);
          s.position.set(origem.x + (sx - peca.ancoraX) / RESOLUCAO, origem.y - peca.ancoraY / RESOLUCAO);
          // A célula mais à frente debaixo desta faixa (a tela em x: (x − y)·meia célula, da âncora).
          const centro = (sx + w / 2 - peca.ancoraX) / RESOLUCAO;
          let z = -Infinity;
          for (const c of celulas) {
            const cx = (c.x + 0.5 - x0 - (c.y + 0.5 - y0)) * MEIA_CELULA;
            if (Math.abs(cx - centro) <= MEIA_CELULA + w / RESOLUCAO / 2) z = Math.max(z, profundidade(p, c.x, c.y));
          }
          if (!Number.isFinite(z)) continue;
          // Um pouco antes do centro da célula: quem está nela fica na frente.
          s.zIndex = z - 0.02;
          s.label = `descida-${nome}-${parte}`;
          s.alpha = grupo.alpha;
          entidades.addChild(s);
          feitos.push(s);
          grupo.sprites.push(s);
        }
      });
    }
  }
  return {
    atualizar: (jogador, dtMs) => {
      for (const g of dePe) {
        const alvo = jogador && g.esconde(jogador.x, jogador.y) ? ALPHA_DENTRO : 1;
        if (g.alpha === alvo) continue;
        const passo = dtMs * TROCA_POR_MS;
        g.alpha = g.alpha < alvo ? Math.min(alvo, g.alpha + passo) : Math.max(alvo, g.alpha - passo);
        for (const s of g.sprites) s.alpha = g.alpha;
      }
    },
    destruir: () => {
      destruido = true;
      for (const s of feitos) s.destroy();
    },
  };
}

/** As células de cada parte de pé: a fachada é o retângulo da estrutura; a frente, a borda do lado de quem olha. */
function celulasDaParte(e: Escadaria): (parte: string) => { x: number; y: number }[] {
  return (parte) => {
    if (parte === 'fachada') {
      const f = e.estrutura;
      if (!f) return [];
      const r: { x: number; y: number }[] = [];
      for (let y = 0; y < f.altura; y++) for (let x = 0; x < f.largura; x++) r.push({ x: e.x + f.ox + x, y: e.y + f.oy + y });
      return r;
    }
    const s = ladoDaFrente(e) * ((e.largura >> 1) + 1);
    const r: { x: number; y: number }[] = [];
    for (let i = 0; i < e.comprimento; i++) r.push({ x: e.x + e.dx * i - e.dy * s, y: e.y + e.dy * i + e.dx * s });
    return r;
  };
}
