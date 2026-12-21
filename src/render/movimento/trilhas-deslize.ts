import { contem } from '../../combat/alquimista/tipos';
import type { EstadoJogo } from '../../core/estado';
import { DT_MS } from '../../core/loop';
import { ticksDe } from '../../core/tempo';
import type { Entidade, PontoVisual } from '../../entities/entidade';

interface Trilha {
  de: PontoVisual;
  ate: PontoVisual;
  resina: boolean;
  ateTick: number;
  deslizando: boolean;
  rioVistoEm?: number;
}

type Desenhar = (trilha: Trilha, largura: number) => void;

/** O rio da simulação já contém o alcance inteiro ao começar. O líquido só
 * aparece atrás dos pés, até a parada real, mesmo num quadro sem o evento inicial. */
export class TrilhasDeslize {
  private readonly trilhas = new Map<string, Trilha>();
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
      const resina = e.retorta?.mutacoes?.some(d => d.ateTick > s.tick && contem(d, 'resina')) ?? false;
      const ponto = posicao?.(e) ?? { x: e.px, y: e.py };
      if (rio && rio.ateTick > s.tick) {
        const chave = `${e.id}:rio:${rio.ateTick}`;
        const de = rio.celulas[0], fim = rio.celulas.at(-1);
        if (de && fim && !this.trilhas.has(chave)) {
          // Se entrou na sala depois da passagem, recuperar a faixa do estado.
          this.trilhas.set(chave, { de, ate: fim, resina, ateTick: rio.ateTick, deslizando: false });
        }
        const r = this.trilhas.get(chave);
        if (r) r.rioVistoEm = s.tick;
        if (r && (deslize?.id === 'caminho_de_prata' || r.deslizando)) {
          if (deslize?.id === 'caminho_de_prata' || Math.hypot(r.ate.x - ponto.x, r.ate.y - ponto.y) < 2) r.ate = ponto;
          r.deslizando = deslize?.id === 'caminho_de_prata';
        }
      }
      // A Propulsão também desliza, mas não cria outro campo de aceleração.
      if (deslize && (!rio || deslize.id === 'solve_et_coagula')) {
        const chave = `${e.id}:impulso:${deslize.desdeTick}`;
        const anterior = this.trilhas.get(chave);
        const d = Math.max(0, s.tick - deslize.desdeTick) * DT_MS * (deslize.velocidade ?? 14) / 1000;
        const de = anterior?.de ?? { x: ponto.x - d * (deslize.rumoX ?? 0), y: ponto.y - d * (deslize.rumoY ?? 0) };
        this.trilhas.set(chave, { de, ate: ponto, resina: anterior?.resina ?? resina, ateTick: s.tick + ticksDe(680), deslizando: true });
      }
    }
    for (const [chave, r] of this.trilhas) {
      if (r.ateTick <= s.tick || (r.rioVistoEm !== undefined && r.rioVistoEm !== s.tick)) {
        this.trilhas.delete(chave);
        continue;
      }
      if (Math.hypot(r.ate.x - r.de.x, r.ate.y - r.de.y) < .02) continue;
      desenhar(r, Math.min(1, (r.ateTick - s.tick) / ticksDe(600)));
    }
  }

  limpar(): void { this.trilhas.clear(); }
}
