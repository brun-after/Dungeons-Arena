// Compensa cada sentido até a mesma meta de 12 ms (24 ms de ida e volta).
// Um pico isolado não altera o orçamento, e um cliente lento não atrasa os demais.
export class Compensador {
  private amostras: number[] = [];
  private ultima = [0, 0];
  medir(ms: number) {
    if (ms >= 0 && Number.isFinite(ms)) this.amostras = [...this.amostras.slice(-6), ms];
  }
  get margem() {
    const a = [...this.amostras].sort((x,y) => x-y);
    return Math.max(0,12 - (a[Math.floor(a.length / 2)] ?? 0)/2);
  }
  atrasar(sentido: 0 | 1, agora: number) {
    const prazo = Math.max(this.ultima[sentido] ?? 0, agora + this.margem);
    this.ultima[sentido] = prazo;
    return prazo - agora;
  }
}
