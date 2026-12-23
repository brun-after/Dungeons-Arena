// Deslocamentos visíveis (marco 26, 29/10/2026, D-124). A simulação move o corpo de uma vez (puxão, empurrão,
// arremesso, avanço, troca) e o interpolador pula saltos grandes. Com o evento `deslocado`, o desenho desliza o corpo
// de onde estava até onde foi, em ~220 ms (o puxão espera a corrente chegar: `atrasoMs`). Só apresentação: a posição
// da simulação não muda. As durações do recuo e do avanço são as de balance.movimento.deslize (D-171), em que a simulação
// segura o corpo.

import type { EstadoJogo } from '../../core/estado';
import type { PontoVisual } from '../../entities/entidade';
import type { CorpoDesenhado, Desconexoes } from '../movimento/desconexao';
import type { CausaDeslocamento } from '../../core/eventos-simulacao';

const DURACAO_MS: Record<CausaDeslocamento, number> = {
  puxao: 240,
  empurrao: 200,
  arremesso: 260,
  avanco: 140,
  troca: 180,
  teleporte: 0,
  recuo: 380,
};
/** D-171: até quanto (células) o corpo pode ter andado além do destino no meio do deslize. */
const DERIVA_MAX = 1.5;
/** Marco 40 (13/11/2026): o avanço do movimento da classe atravessa o caminho no tempo da distância. */
const MS_POR_CELULA_AVANCO = 70;

export function duracaoDoAvancoVisual(de: PontoVisual, para: PontoVisual, ms?: number): number {
  return ms ?? Math.max(DURACAO_MS.avanco, MS_POR_CELULA_AVANCO * Math.hypot(para.x - de.x, para.y - de.y));
}

interface Deslize {
  de: PontoVisual;
  para: PontoVisual;
  inicio: number;
  ms: number;
  causa: CausaDeslocamento;
}

/** O puxão acelera no fim (a corrente recolhe com força); o empurrão sai rápido e freia. */
function andamento(causa: CausaDeslocamento, t: number): number {
  if (causa === 'puxao') return t * t;
  if (causa === 'recuo' || causa === 'avanco') return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  return 1 - (1 - t) * (1 - t);
}

export class Deslizes {
  private readonly ativos = new Map<string, Deslize>();

  duracao(causa: CausaDeslocamento, de: PontoVisual, para: PontoVisual, msForcado?: number): number {
    return causa === 'avanco' ? duracaoDoAvancoVisual(de, para, msForcado) : msForcado ?? DURACAO_MS[causa];
  }

  /** Marco 40 (D-166): `msForcado`, a duração que a simulação mandou (o bote do lobo e do urso, na velocidade deles). */
  anotar(id: string, de: PontoVisual, para: PontoVisual, causa: CausaDeslocamento, agoraMs: number, atrasoMs = 0, msForcado?: number): void {
    const ms = this.duracao(causa, de, para, msForcado);
    if (ms <= 0) return;
    this.ativos.set(id, { de, para, inicio: agoraMs + atrasoMs, ms, causa });
  }

  /** O ponto visual da entidade agora, no meio do deslize (ou o da base, sem deslize ou depois dele). */
  ponto(id: string, base: PontoVisual, agoraMs: number): PontoVisual {
    const d = this.ativos.get(id);
    if (!d) return base;
    const t = (agoraMs - d.inicio) / d.ms;
    if (t >= 1) {
      this.ativos.delete(id);
      return base;
    }
    if (t <= 0) return d.de;
    const f = andamento(d.causa, t);
    // O arremesso sobe num arco (a altura em células, na tela vira o pulo).
    const arco = d.causa === 'arremesso' ? Math.sin(t * Math.PI) * 0.45 : 0;
    // 14/11/2026 (D-171): quem segue andando no mesmo rumo durante o deslize (recuar depois do salto para trás) leva o
    // deslize junto, sem o pulo no fim. Longe demais do destino (o estado ainda não chegou), não soma.
    const ex = base.x - d.para.x;
    const ey = base.y - d.para.y;
    const deriva = ex * ex + ey * ey <= DERIVA_MAX * DERIVA_MAX ? f : 0;
    return { x: d.de.x + (d.para.x - d.de.x) * f + ex * deriva, y: d.de.y + (d.para.y - d.de.y) * f + ey * deriva - arco };
  }

  /** Quem está deslizando agora (o rastro do avanço). */
  deslizando(id: string, agoraMs: number): boolean {
    const d = this.ativos.get(id);
    return !!d && agoraMs >= d.inicio && agoraMs < d.inicio + d.ms;
  }

  limpar(): void {
    this.ativos.clear();
  }
}

// A simulação já distribuiu o saque. Conserve só o modelo visível até o fim do arremesso letal.
// 23/12/2026 (D-231): e o de quem se desconectou, até se desfazer.
export function corposEmCena(estado: EstadoJogo, marcadores: ReadonlyMap<string, CorpoDesenhado>, desconexoes?: Desconexoes, agoraMs = 0) {
  let corpos = estado.entidades;
  for (const f of estado.flechasCravadas ?? []) {
    if (!f.corpoId || f.paraX === undefined || f.paraY === undefined || corpos.some(o => o.id === f.corpoId)) continue;
    const anterior = marcadores.get(f.corpoId)?.anterior;
    if (!anterior) continue;
    if (corpos === estado.entidades) corpos = corpos.slice();
    corpos.push({ ...anterior, x: f.paraX, y: f.paraY, px: f.paraX, py: f.paraY, morto: true, hp: 0, acao: null });
  }
  return desconexoes?.corpos(corpos, marcadores, agoraMs) ?? corpos;
}
