import type { Entidade } from '../entities/entidade';

/** "?" enquanto hesita; "!" por um segundo ao começar a perseguir. */
export function textoIndicador(e: Entidade, tick: number): string {
  if (!e.ia || e.morto) return '';
  if (e.ia.modo === 'hesitando') return '?';
  if (e.ia.modo === 'perseguindo' && tick - e.ia.modoDesdeTick < 60) return '!';
  return e.ia.especial === 'descanso' ? 'z' : ''; // D-135: o armadilheiro descansando (a hora de bater nele).
}

/**
 * Ajuste de 15/10/2026 (D-060): o "?" ganha força com o progresso da hesitação e fica apagado enquanto o alvo está
 * fora da zona de atenção. Sem os dados (estado público da arena), aparece inteiro.
 */
export function forcaDoIndicador(e: Entidade, tick: number): number {
  const ia = e.ia;
  if (ia?.modo !== 'hesitando' || ia.hesitacaoAteTick <= ia.modoDesdeTick) return 1;
  if (ia.foraDaZonaTicks > 0) return 0.3;
  const progresso = Math.min(1, Math.max(0, (tick - ia.modoDesdeTick) / (ia.hesitacaoAteTick - ia.modoDesdeTick)));
  return 0.45 + 0.55 * progresso;
}

/** Fase da caminhada por entidade, para criaturas iguais não andarem em uníssono. */
export function faseDe(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 500;
}
