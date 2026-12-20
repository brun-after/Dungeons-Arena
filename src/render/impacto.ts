// Os efeitos de câmera acompanham o impacto sem interromper o desenho da cena.
export type TipoImpacto = 'leve' | 'forte' | 'dano' | 'golpe' | 'golpe_leve' | 'ultimate';

interface Receita {
  tremorPx: number;
  duracaoMs: number;
  flash: number;
  /** Cor do flash: branco no impacto, vermelho no dano recebido. */
  corFlash: number;
  zoom: number;
}

// Ajuste de 14/10/2026: tremor e flash pela metade (feedback de jogo; D-056).
export const RECEITAS: Readonly<Record<TipoImpacto, Receita>> = {
  leve: { tremorPx: 2, duracaoMs: 150, flash: 0, corFlash: 0xffffff, zoom: 0 },
  forte: { tremorPx: 4.5, duracaoMs: 300, flash: 0.11, corFlash: 0xffffff, zoom: 0.04 },
  dano: { tremorPx: 2.5, duracaoMs: 200, flash: 0.09, corFlash: 0xe74c3c, zoom: 0 },
  golpe: { tremorPx: 2, duracaoMs: 140, flash: 0, corFlash: 0xffffff, zoom: 0 },
  golpe_leve: { tremorPx: 1.2, duracaoMs: 110, flash: 0, corFlash: 0xffffff, zoom: 0 },
  ultimate: { tremorPx: 5, duracaoMs: 420, flash: 0.16, corFlash: 0xfff3c4, zoom: 0.06 },
};

export const IMPACTOS_SIMULTANEOS = 3;

interface Ativo {
  receita: Receita;
  inicioMs: number;
}

export interface QuadroDeImpacto {
  dx: number;
  dy: number;
  zoomExtra: number;
  flash: number;
  corFlash: number;
}

const NEUTRO: QuadroDeImpacto = { dx: 0, dy: 0, zoomExtra: 0, flash: 0, corFlash: 0xffffff };

export class ControladorImpacto {
  private readonly ativos: Ativo[] = [];
  private readonly fila: TipoImpacto[] = [];

  constructor(private readonly ligado: () => boolean) {}

  pedir(tipo: TipoImpacto, agoraMs: number): void {
    if (!this.ligado()) return;
    if (this.ativos.length < IMPACTOS_SIMULTANEOS) this.ativos.push({ receita: RECEITAS[tipo], inicioMs: agoraMs });
    else if (this.fila.length < IMPACTOS_SIMULTANEOS) this.fila.push(tipo);
  }

  /** Quanto ainda está ativo (para o teste e o diagnóstico). */
  get ativosAgora(): number {
    return this.ativos.length;
  }

  quadro(agoraMs: number): QuadroDeImpacto {
    for (let i = this.ativos.length - 1; i >= 0; i--) {
      const a = this.ativos[i];
      if (a && agoraMs - a.inicioMs >= a.receita.duracaoMs) this.ativos.splice(i, 1);
    }
    while (this.ativos.length < IMPACTOS_SIMULTANEOS && this.fila.length > 0) {
      const tipo = this.fila.shift();
      if (tipo) this.ativos.push({ receita: RECEITAS[tipo], inicioMs: agoraMs });
    }
    if (this.ativos.length === 0 || !this.ligado()) return NEUTRO;
    const q = { ...NEUTRO };
    for (const a of this.ativos) {
      const t = (agoraMs - a.inicioMs) / a.receita.duracaoMs;
      const forca = 1 - t;
      // Tremor determinístico no tempo (sem PRNG): duas senoides de frequências diferentes.
      q.dx += Math.sin(agoraMs / 17) * a.receita.tremorPx * forca;
      q.dy += Math.cos(agoraMs / 23) * a.receita.tremorPx * forca;
      q.zoomExtra = Math.max(q.zoomExtra, a.receita.zoom * Math.sin(Math.PI * Math.min(1, t * 2)));
      if (a.receita.flash * forca > q.flash) {
        q.flash = a.receita.flash * forca;
        q.corFlash = a.receita.corFlash;
      }
    }
    return q;
  }
}
