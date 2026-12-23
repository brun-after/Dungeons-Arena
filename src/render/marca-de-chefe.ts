// Marco 57 (29/11/2026, D-211): o destaque do chefe da fase. Quem tem de ser derrotado para abrir a saída da dungeon se
// reconhece de longe, no escuro: o anel vermelho pulsando no chão em volta dos pés e, acima da barra de vida, o selo com a
// runa da dimensão dele (a mesma que a tela de entrada sorteou). Fica na camada dos rótulos (acima do escuro), junto das
// barras. O chefe é o de arquétipo `boss` ou o que a porta de saída trancada espera (`bossIndice`).

import { Graphics, type Container } from 'pixi.js';
import type { ContextoSimulacao } from '../core/contexto';
import type { Dimensao } from '../entities/criaturas/dimensoes';
import type { Entidade } from '../entities/entidade';
import { idDoInimigo } from '../world/populacao';
import { desenharTracos } from './runas';
import { RUNAS_DIMENSOES } from './runas-dimensoes';

const VERMELHO = 0xff3b2f;
const TAMANHO_SELO = 24;

/** A entidade é o chefe da fase (o de arquétipo boss, ou o que a saída trancada espera)? */
export function ehChefeDaFase(ctx: ContextoSimulacao, e: Entidade): boolean {
  if (e.invocacao) return false;
  const porta = ctx.fase.portaSaida;
  return e.arquetipo === 'boss' || (porta?.tranca === 'boss' && porta.bossIndice !== undefined && e.id === idDoInimigo(porta.bossIndice));
}

/** A dimensão do chefe (pelo preset dele), ou null. */
export function dimensaoDoChefe(ctx: ContextoSimulacao, e: Pick<Entidade, 'preset'>): Dimensao | null {
  const id = ctx.conteudo.presets.get(e.preset)?.dimensao;
  return (id && ctx.conteudo.dimensoes.get(id)) || null;
}

const cor = (hex: string): number => Number.parseInt(hex.replace('#', ''), 16) || 0xffffff;

interface Marca {
  anel: Graphics;
  selo: Graphics;
  /** O selo é refeito só quando a dimensão muda. */
  desenhado: string;
}

const marcas = new WeakMap<Container, Marca>();

/**
 * Atualiza (e cria na primeira vez) o destaque do chefe em `sobre`, a camada dos rótulos da entidade. Não faz nada com
 * quem não é o chefe da fase. `topo` é a altura do topo do desenho acima dos pés (negativa); `k` o achatamento do chão.
 */
export function atualizarMarcaDoChefe(sobre: Container, topo: number, k: number, escala: number, e: Entidade, ctx: ContextoSimulacao, agoraMs: number, reduzido: boolean): void {
  if (!ehChefeDaFase(ctx, e)) return;
  let m = marcas.get(sobre);
  if (!m) {
    m = { anel: new Graphics(), selo: new Graphics(), desenhado: '' };
    sobre.addChildAt(m.anel, 0);
    sobre.addChild(m.selo);
    marcas.set(sobre, m);
  }
  m.anel.visible = !e.morto;
  m.selo.visible = !e.morto;
  if (e.morto) return;
  // O anel: dois círculos (um fino e pulsante por fora) e um véu vermelho dentro, nos pés.
  const pulso = reduzido ? 0.5 : 0.5 + 0.5 * Math.sin(agoraMs / 260);
  const r = 20 * escala;
  const g = m.anel.clear();
  g.ellipse(0, 0, r + 6, (r + 6) * k).fill({ color: VERMELHO, alpha: 0.07 + 0.06 * pulso });
  g.ellipse(0, 0, r, r * k).stroke({ width: 3, color: VERMELHO, alpha: 0.9 });
  g.ellipse(0, 0, r + 7 + 3 * pulso, (r + 7 + 3 * pulso) * k).stroke({ width: 1.5, color: 0xff8a6a, alpha: 0.3 + 0.4 * pulso });
  // O selo: o disco escuro de borda vermelha com a runa da dimensão, acima da barra de vida.
  const dim = dimensaoDoChefe(ctx, e);
  const chave = dim?.id ?? '-';
  if (m.desenhado !== chave) {
    m.desenhado = chave;
    m.selo.clear();
    m.selo.circle(0, 0, TAMANHO_SELO * 0.7).fill({ color: 0x120a0c, alpha: 0.9 }).stroke({ width: 2, color: VERMELHO, alpha: 0.95 });
    const tracos = dim ? RUNAS_DIMENSOES[dim.id] : undefined;
    if (dim && tracos) desenharTracos(m.selo, { cor: cor(dim.cor), tracos }, cor(dim.cor), TAMANHO_SELO * 0.9);
  }
  m.selo.position.set(0, topo - 40);
}
