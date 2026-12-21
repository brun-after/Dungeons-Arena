import { contem } from '../../combat/alquimista/tipos';
import type { EstadoJogo } from '../../core/estado';
import { DT_MS } from '../../core/loop';
import { ticksDe } from '../../core/tempo';
import type { Entidade, PontoVisual } from '../../entities/entidade';

export const VERDE_DESLIZE = 0x0aff46;
export const reflexoDeslize = (resina: boolean) => resina ? 0xffb130 : 0x86ffac;

interface Trilha {
  pontos: readonly PontoVisual[];
  resina: boolean;
}

type Desenhar = (trilha: Trilha, largura: number) => void;

/** O corpo interpolado pode estar alguns passos atrás da última amostra da
 * simulação. Aparar só a ponta visual evita que o líquido passe à sua frente. */
function ateOsPes(caminho: readonly PontoVisual[], pes: PontoVisual) {
  let n = caminho.length;
  while (n > 1) {
    const a = caminho[n-2], b = caminho[n-1];
    if (!a || !b) break;
    const dx = pes.x-b.x, dy = pes.y-b.y;
    if (dx*(b.x-a.x) + dy*(b.y-a.y) > 0 && Math.hypot(dx,dy) > .15) break;
    n--;
  }
  const pontos = caminho.slice(0,n);
  pontos.push(pes);
  return pontos;
}

/** O rio guarda o caminho percorrido, inclusive ao entrar na sala após a passagem. */
export class TrilhasDeslize {
  private readonly impulsos = new Map<string, { de: PontoVisual; ate: PontoVisual; resina: boolean; ateTick: number }>();
  private tick = -1;

  quadro(s: EstadoJogo, desenhar: Desenhar, posicao?: (e: Entidade) => PontoVisual | undefined): void {
    if (s.tick < this.tick) this.limpar();
    this.tick = s.tick;
    for (const e of s.entidades) {
      if (e.morto) continue;
      const rio = e.alquimia?.rio;
      const m = e.movimentoClasse?.modo;
      const deslize = m?.tipo === 'tirolesa' && m.prata ? m : undefined;
      if (!rio && !deslize) continue;
      if (rio && rio.ateTick > s.tick) {
        const pes = deslize?.id === 'caminho_de_prata' && posicao?.(e);
        const pontos = pes ? ateOsPes(rio.celulas, pes) : rio.celulas;
        const de = pontos[0], ate = pontos.at(-1);
        if (de && ate && Math.hypot(ate.x-de.x, ate.y-de.y) >= .02)
          desenhar({ pontos, resina: !!rio.resina }, Math.min(1, (rio.ateTick-s.tick) / ticksDe(600)));
      }
      // A Propulsão também desliza, mas não cria outro campo de aceleração.
      if (deslize && (!rio || deslize.id === 'solve_et_coagula')) {
        const chave = `${e.id}:${deslize.desdeTick}`;
        const anterior = this.impulsos.get(chave);
        const ponto = posicao?.(e) ?? { x: e.px, y: e.py };
        const resina = anterior?.resina ?? e.retorta?.mutacoes?.some(d => d.ateTick > s.tick && contem(d, 'resina')) ?? false;
        const d = Math.max(0, s.tick - deslize.desdeTick) * DT_MS * (deslize.velocidade ?? 14) / 1000;
        const de = anterior?.de ?? { x: ponto.x - d * (deslize.rumoX ?? 0), y: ponto.y - d * (deslize.rumoY ?? 0) };
        this.impulsos.set(chave, { de, ate: ponto, resina, ateTick: s.tick + ticksDe(680) });
      }
    }
    for (const [chave, r] of this.impulsos) {
      if (r.ateTick <= s.tick) {
        this.impulsos.delete(chave);
        continue;
      }
      const dx = r.ate.x-r.de.x, dy = r.ate.y-r.de.y, d = Math.hypot(dx,dy);
      if (d < .02) continue;
      const n = Math.min(32, Math.ceil(d));
      const pontos = Array.from({length: n+1}, (_,i) => ({x: r.de.x+dx*i/n, y: r.de.y+dy*i/n}));
      desenhar({ pontos, resina: r.resina }, Math.min(1, (r.ateTick - s.tick) / ticksDe(600)));
    }
  }

  limpar(): void { this.impulsos.clear(); }
}
