// O Guerreiro na tela fora da cena 3D (26/12/2026, D-254): a pose das posturas, a cor da lâmina tomada pelo elemento e a
// reserva em partículas para quem joga sem o mundo em 3D (render/cena3d/guerreiro3d.ts tem o desenho de verdade).

import { emFrenesi, temFuria } from '../combat/furia';
import { faixa, impulso, NOMES, posturaAcesa, type CampoMarcial } from '../combat/guerreiro/estado';
import type { Elemento } from '../combat/elementos';
import type { EstadoJogo } from '../core/estado';
import type { Entidade, PontoVisual } from '../entities/entidade';
import type { PontaElemental } from '../progression/vinculo';
import { COR_FRENESI, presetDeConjuracao, presetDeImpacto } from './materiais';
import type { SistemaParticulas } from './particulas';

const COR_DO_FERRO = 0xe7cfa6;

export function iraVisivel(e: Entidade, tick: number) {
  const v = e.guerreiro?.visual;
  return v?.frenesi && tick < v.ate;
}

export function poseGuerreiro(e: Entidade, tick: number) {
  if (e.morto || !temFuria(e)) return undefined;
  return { postura: e.guerreiro?.postura ?? 0, carga: impulso(e, tick) / 8 };
}

/** As skills de classe do Guerreiro, que na cena 3D têm desenho próprio (o lobo e o goblin que usam as mesmas não têm). */
export const golpeDoGuerreiro = (habilidadeId: string, autor: Entidade | undefined): boolean => !!autor && habilidadeId in NOMES && temFuria(autor);

/** A cor do rastro da lâmina com a Ofensiva acesa: a do elemento dela. */
export function corDaLaminaTomada(e: Entidade, tick: number, cor: ((el: Elemento) => number) | undefined): number | null {
  const aura = e.guerreiro?.aura;
  return posturaAcesa(e, tick) === 0 && aura && aura !== 'fisico' && cor && !emFrenesi(e, tick) ? cor(aura) : null;
}

/** A reserva sem 3D: a matéria do elemento em partículas, na altura do corpo, onde cada efeito acontece. */
export class GuerreiroEmParticulas {
  private readonly vezes = new Map<string, number>();

  constructor(private readonly p: SistemaParticulas, private readonly corElemento: (el: Elemento) => number) {}

  private vez(chave: string, agora: number, ms: number): boolean {
    if (agora - (this.vezes.get(chave) ?? -Infinity) < ms) return false;
    this.vezes.set(chave, agora);
    return true;
  }

  private soltar(aura: PontaElemental, x: number, y: number, forte: boolean): void {
    if (aura === 'fisico') this.p.emitir(forte ? 'faiscas' : 'trilha_elemental', x, y, COR_DO_FERRO);
    else this.p.emitir(forte ? presetDeImpacto(aura) : presetDeConjuracao(aura), x, y, this.corElemento(aura));
  }

  quadro(estado: EstadoJogo, agora: number, posicao: (e: Entidade) => PontoVisual): void {
    if (this.vezes.size > 400) for (const [chave, ms] of this.vezes) if (agora - ms > 9000) this.vezes.delete(chave);
    for (const e of estado.entidades) {
      const g = e.guerreiro;
      if (!g || e.morto || !temFuria(e)) continue;
      const onde = posicao(e), carga = faixa(impulso(e, estado.tick));
      if (posturaAcesa(e, estado.tick) !== null && this.vez(`corpo/${e.id}`, agora, 170)) this.soltar(g.aura, onde.x, onde.y, false);
      if (carga && this.vez(`impulso/${e.id}`, agora, 240 - carga * 40)) this.p.emitir('trilha_elemental', onde.x - (g.dx ?? 0) * 0.4, onde.y - (g.dy ?? 0) * 0.4, COR_DO_FERRO);
      if (g.visual?.frenesi && g.visual.ate > estado.tick && this.vez(`ira/${e.id}/${g.visual.inicio}`, agora, Infinity)) this.p.emitir('explosao', onde.x, onde.y, COR_FRENESI);
      for (const c of g.campos ?? []) if (c.ate > estado.tick) this.campo(e.id, c, onde, agora);
    }
  }

  private campo(id: string, c: CampoMarcial, onde: PontoVisual, agora: number): void {
    const chave = `${id}/${c.tipo}/${c.inicio}/${c.alvo ?? (c.tipo === 'giro' ? '' : `${c.x},${c.y}`)}`;
    if (c.tipo === 'trilha') {
      if (this.vez(chave, agora, 420)) this.soltar(c.aura, c.x, c.y, false);
      return;
    }
    const centro = c.tipo === 'giro' ? onde : c;
    if (c.tipo === 'impacto' || c.tipo === 'reflexo' || c.tipo === 'parede' || c.tipo === 'pilar' || c.tipo === 'decreto') {
      if (this.vez(chave, agora, c.tipo === 'impacto' || c.tipo === 'reflexo' ? Infinity : 260)) this.soltar(c.aura, centro.x, centro.y, c.tipo === 'impacto');
      return;
    }
    if (!this.vez(chave, agora, 150)) return;
    const n = 5 + 2 * c.raio, meio = Math.atan2(c.dy ?? 0, c.dx ?? 0), abre = c.tipo === 'corte' ? 2.4 : Math.PI * 2, giro = c.tipo === 'corte' ? 0 : agora / 260;
    for (let i = 0; i < n; i++) {
      const a = meio - abre / 2 + (abre * (i + 0.5)) / n + giro, r = c.raio + 0.3;
      this.soltar(c.aura, centro.x + Math.cos(a) * r, centro.y + Math.sin(a) * r, false);
    }
  }
}
