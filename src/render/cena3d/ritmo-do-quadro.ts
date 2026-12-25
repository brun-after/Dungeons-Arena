// O ritmo do jogo neste aparelho (24/12/2026, D-244): a máquina está pronta para mais trabalho? O preparo de quem chega
// (fila-de-programas.ts, a montagem dos corpos, a estreia de cada peça) pergunta aqui antes de cada passo, e nada avança
// no meio de um travamento. "Fluindo" é relativo: um aparelho que sempre joga a 30 quadros por segundo flui a 30.

/** Um quadro até aqui (ms) nunca conta como travamento. */
const PISO_MS = 25;
/** Quantas vezes o quadro habitual um quadro pode levar. */
const FOLGA = 1.6;
/** Quadros bons seguidos até o próximo passo. */
const SEGUIDOS = 2;
/** A aba estava escondida: não é travamento, nem conta para o habitual. */
const AUSENTE_MS = 1000;
/**
 * Um travamento passa logo. Se o jogo não voltou a fluir neste tempo, é o aparelho que está assim: a fila anda, um passo
 * por vez a cada `PASSO_LENTO_MS`. 25/12/2026: era meio segundo por passo, e o corpo de um guardião, com uns 40 passos,
 * levava 20 s num computador ocupado.
 */
export const ESPERA_MAXIMA_MS = 500;
export const PASSO_LENTO_MS = 100;

export class RitmoDoQuadro {
  private ultimoMs = Number.NaN;
  private habitualMs = 1000 / 60;
  private bons = 0;
  /** Desde quando o jogo não flui (null: está fluindo). */
  private semRitmoMs: number | null = null;

  /** Uma vez por quadro do jogo, com o relógio dele. */
  quadro(agoraMs: number): void {
    const levou = agoraMs - this.ultimoMs;
    this.ultimoMs = agoraMs;
    if (Number.isNaN(levou)) return;
    if (levou > AUSENTE_MS) {
      this.bons = 0;
      this.semRitmoMs ??= agoraMs;
      return;
    }
    this.bons = levou <= Math.max(PISO_MS, this.habitualMs * FOLGA) ? this.bons + 1 : 0;
    if (this.fluindo) this.semRitmoMs = null;
    else this.semRitmoMs ??= agoraMs;
    // Desce depressa e sobe devagar: uma sequência de travadas não vira o normal, um aparelho lento sim.
    const alvo = Math.min(levou, this.habitualMs * 3);
    this.habitualMs += (alvo - this.habitualMs) * (alvo < this.habitualMs ? 0.1 : 0.02);
  }

  get fluindo(): boolean {
    return this.bons >= SEGUIDOS;
  }

  /** Quem deu o último passo em `desdeMs` pode dar o próximo? */
  pronto(agoraMs: number, desdeMs: number): boolean {
    if (this.fluindo) return true;
    return this.semRitmoMs !== null && agoraMs - this.semRitmoMs >= ESPERA_MAXIMA_MS && agoraMs - desdeMs >= PASSO_LENTO_MS;
  }
}
