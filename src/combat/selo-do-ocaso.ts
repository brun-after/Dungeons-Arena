import { sobZona, ZONA } from './influencia-zona';
import { novoId, type EstadoJogo } from '../core/estado';
import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { construirEfeito } from './registro-efeitos';

export const SELO_DO_OCASO = 'selo_do_ocaso';
export const RAIO_OCASO = 4;

/** Algumas curas específicas de classe não passam pelo cálculo de cura comum. */
export function fatorCuraTerreno(e: Entidade, tick: number): number {
  const selo = e.efeitos.find(f => f.tipo === 'maldicao_cura' && f.ateTick > tick);
  // A maldição e o terreno usam a maior perda, sem fechar completamente a cura.
  const perda = Math.max(selo?.pct ?? 0, sobZona(e, ZONA.veneno) ? 80 : sobZona(e, ZONA.maldita) ? 20 : 0);
  return (100 - perda) / 100;
}

/** O nível de quem recebe a cura determina a penalidade, mesmo em grupos mistos. */
export function reducaoDoOcaso(nivel: number): number {
  return Math.max(1, Math.min(80, Math.round(nivel * 0.8)));
}

/** Um campo por lançamento. O prazo do solo é independente do prazo de cada vítima. */
export function gravarSelo(s: EstadoJogo, dono: Entidade, mira: Celula): void {
  (s.camposTaticos ??= []).push({
    id: novoId(s), donoId: dono.id, equipe: dono.equipe, habilidadeId: SELO_DO_OCASO,
    tipo: 'amaldicoado', elemento: 'trevas', x: mira.x, y: mira.y, raio: RAIO_OCASO,
    ateTick: s.tick + ticksDe(5000), proximoPulso: s.tick, intervaloTicks: 1,
    efeito: construirEfeito('maldicao_cura'),
  });
}
