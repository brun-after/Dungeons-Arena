// 12/12/2026: a reação de quem leva um golpe e o avanço de quem golpeia, só na apresentação. Antes, o dano aparecia sem
// nada no corpo do alvo: o golpe parecia um tremor de quem atacava. Agora, no acerto (o evento `impacto`, com dano):
// - o alvo pisca (o vermelho do ferimento) e recua um pouco, para longe de quem bateu (mais no crítico);
// - o personagem vivo toca a reação da biblioteca (vivos/golpes-extras.ts), pelo `golpeado` do ajuste;
// - quem golpeia de perto avança um passo curto no golpe e volta na volta (a investida), como nos jogos de ação.
// O dano por tempo (o mesmo alvo em menos de REPIQUE_MS) não reinicia a reação: o corpo não fica sacudindo.

import type { Barramento } from '../core/events';
import type { EstadoJogo } from '../core/estado';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Golpe } from './caminhada';
import { fracaoDaCarga, GOLPE_MIN_MS, PAUSA_DO_IMPACTO_MS } from './quadros-personagem';

/** A reação em curso: desde quando, de que lado veio (vetor unitário em células) e se foi crítico. */
export interface Golpeado {
  desdeMs: number;
  dx: number;
  dy: number;
  forte: boolean;
  variacao: number;
}

/** Quanto dura o recuo e o piscar (ms). */
const RECUO_MS = 260;
const PISCA_MS = 170;
/** O recuo máximo (células) e o do crítico. */
const RECUO = 0.09;
const RECUO_FORTE = 0.16;
/** Outro acerto no mesmo alvo antes disso não reinicia a reação (o dano por tempo, as salvas). */
const REPIQUE_MS = 220;

export class ReacoesAoGolpe {
  private readonly golpeados = new Map<string, Golpeado>();
  private contagem = 0;

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    bus.on('impacto', (ev) => {
      if (ev.dano <= 0 || ev.falha || ev.imune || ev.absorveu) return;
      const t = agora();
      const anterior = this.golpeados.get(ev.alvoId);
      if (anterior && t - anterior.desdeMs < REPIQUE_MS && !ev.critico) return;
      const entidades = estado().entidades;
      const alvo = entidades.find((e) => e.id === ev.alvoId);
      const fonte = entidades.find((e) => e.id === ev.fonteId);
      if (!alvo) return;
      const [vx, vy] = fonte && fonte !== alvo ? [alvo.px - fonte.px, alvo.py - fonte.py] : [0, 0];
      const n = Math.hypot(vx, vy);
      this.golpeados.set(ev.alvoId, { desdeMs: t, dx: n > 1e-3 ? vx / n : 0, dy: n > 1e-3 ? vy / n : 0, forte: ev.critico, variacao: this.contagem++ });
    });
  }

  /** A reação de `id` agora (null: nenhuma em curso). */
  de(id: string, agoraMs: number): Golpeado | null {
    const g = this.golpeados.get(id);
    if (!g) return null;
    if (agoraMs - g.desdeMs > 1200) {
      this.golpeados.delete(id);
      return null;
    }
    return g;
  }
}

/** O recuo do alvo (células) e o piscar (0 a 1) no instante. */
export function recuoDoGolpeado(g: Golpeado, agoraMs: number): { x: number; y: number; brilho: number } {
  const t = agoraMs - g.desdeMs;
  // Sai rápido (60 ms) e volta devagar.
  const k = t < 60 ? t / 60 : Math.max(0, 1 - (t - 60) / (RECUO_MS - 60));
  const d = (g.forte ? RECUO_FORTE : RECUO) * k * (2 - k);
  const brilho = t < PISCA_MS ? 1 - t / PISCA_MS : 0;
  return { x: g.dx * d, y: g.dy * d, brilho };
}

/** Quanto cada golpe de perto avança o corpo no impacto (células). */
const INVESTIDA: Readonly<Partial<Record<Golpe, number>>> = {
  corte: 0.12, corte_pesado: 0.16, contundente: 0.12, contundente_leve: 0.08, estocada: 0.22, estocada_rapida: 0.16,
};

/**
 * A investida de quem golpeia (células, na direção do golpe): cresce com o golpe até o impacto, segura na pausa do
 * acerto e volta na volta. `preparo` (0 a 1) enquanto conjura; `desdeMs` depois do lançamento.
 */
export function investidaDoGolpe(golpe: Golpe | null, preparo: number | null, desdeMs: number | null, conjuraMs: number): number {
  const max = golpe ? INVESTIDA[golpe] ?? 0 : 0;
  if (max === 0) return 0;
  if (desdeMs === null) {
    if (preparo === null) return 0;
    const carga = fracaoDaCarga(conjuraMs);
    const u = (preparo - carga) / (1 - carga);
    return u <= 0 ? 0 : max * Math.min(1, u) ** 1.5;
  }
  const semPreparo = conjuraMs < 150 ? GOLPE_MIN_MS : 0;
  if (desdeMs < semPreparo) return max * (desdeMs / semPreparo) ** 1.5;
  const t = desdeMs - semPreparo - PAUSA_DO_IMPACTO_MS;
  if (t < 0) return max;
  const volta = Math.max(0, 1 - t / 320);
  return max * volta * volta;
}
