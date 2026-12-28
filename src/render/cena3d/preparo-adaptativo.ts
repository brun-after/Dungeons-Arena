import type { NivelQualidade } from '../../plataforma/preferencias';

export interface PerfilPreparo {
  readonly raio: number;
  readonly raioChefe: number;
  readonly simultaneos: number;
  readonly fatiaMs: number;
}

// Apenas antecipação fora da vista e novos programas na fila. O corpo em tela é sempre pedido.
export const PERFIS_PREPARO: Record<NivelQualidade, PerfilPreparo> = {
  minimo: { raio: 12, raioChefe: 20, simultaneos: 1, fatiaMs: 1 },
  baixo: { raio: 16, raioChefe: 22, simultaneos: 1, fatiaMs: 1.5 },
  medio: { raio: 21, raioChefe: 24, simultaneos: 2, fatiaMs: 2 },
  alto: { raio: 26, raioChefe: 26, simultaneos: 2, fatiaMs: 3 },
};
const SOB_CARGA: PerfilPreparo = { raio: 0, raioChefe: 18, simultaneos: 1, fatiaMs: 1 };

/** Uma amostra por quadro da cena, mesmo com várias câmeras. Também vale na qualidade manual.
 * Tolera oscilações curtas. Retoma a antecipação só depois de dois segundos estáveis. */
export class PreparoAdaptativo {
  private lentos = 0;
  private bonsMs = 0;
  private sobCarga = false;

  atualizar(nivel: NivelQualidade, economia: number, alvoFps: number, dtMs: number): PerfilPreparo {
    if (dtMs > 0 && dtMs < 1000) {
      const alvo = 1000 / alvoFps;
      if (dtMs > alvo * 1.25) {
        this.bonsMs = 0;
        this.lentos = Math.min(6, this.lentos + 2);
        if (this.lentos === 6 || dtMs >= alvo * 3) this.sobCarga = true;
      } else {
        this.lentos = Math.max(0, this.lentos - 1);
        this.bonsMs += dtMs;
        if (this.bonsMs >= 2000) this.sobCarga = false;
      }
    }
    if (this.sobCarga || economia >= 2) return SOB_CARGA;
    return PERFIS_PREPARO[economia > 0 ? 'minimo' : nivel];
  }
}
