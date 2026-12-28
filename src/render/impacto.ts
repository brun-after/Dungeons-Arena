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

export interface QuadroDeImpacto {
  dx: number;
  dy: number;
  zoomExtra: number;
  flash: number;
  corFlash: number;
}

const NEUTRO: QuadroDeImpacto = { dx: 0, dy: 0, zoomExtra: 0, flash: 0, corFlash: 0xffffff };

export class ControladorImpacto {
  // Uma ocorrência por tipo. Um acerto em área nunca deixa flashes para tocar depois.
  private readonly ativos = new Map<Receita, number>();

  constructor(private readonly ligado: () => boolean, private readonly idLocal?: string) {}

  pedir(tipo: TipoImpacto, agoraMs: number, autor?: string, alvo?: string): void {
    // A galeria não tem jogador local. Na partida, o efeito da skill continua para todos,
    // mas só as ações feitas ou recebidas por mim podem mover a câmera.
    if (this.idLocal !== undefined && autor !== this.idLocal && alvo !== this.idLocal) return;
    if (!this.ligado()) return;
    const receita = RECEITAS[tipo];
    const inicio = this.ativos.get(receita);
    if (inicio === undefined || agoraMs - inicio >= receita.duracaoMs) this.ativos.set(receita, agoraMs);
  }

  /** Quanto ainda está ativo (para o teste e o diagnóstico). */
  get ativosAgora(): number {
    return this.ativos.size;
  }

  quadro(agoraMs: number): QuadroDeImpacto {
    if (!this.ativos.size) return NEUTRO;
    if (!this.ligado()) {
      this.ativos.clear();
      return NEUTRO;
    }
    const q = { ...NEUTRO };
    let tremor = 0;
    for (const [receita, inicio] of this.ativos) {
      const t = Math.max(0, agoraMs - inicio) / receita.duracaoMs;
      if (t >= 1) {
        this.ativos.delete(receita);
        continue;
      }
      const forca = 1 - t;
      tremor = Math.max(tremor, receita.tremorPx * forca);
      q.zoomExtra = Math.max(q.zoomExtra, receita.zoom * Math.sin(Math.PI * Math.min(1, t * 2)));
      if (receita.flash * forca > q.flash) {
        q.flash = receita.flash * forca;
        q.corFlash = receita.corFlash;
      }
    }
    if (!this.ativos.size) return NEUTRO;
    q.dx = Math.sin(agoraMs / 17) * tremor;
    q.dy = Math.cos(agoraMs / 23) * tremor;
    return q;
  }
}
