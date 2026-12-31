import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { protegidoDeControle, registrarControle } from './controle-jogador';

export function imuneATeia(alvo: Entidade, tick: number): boolean {
  return alvo.arquetipo === 'jogador' && (tick < (alvo.imuneTeiaAteTick ?? 0) || protegidoDeControle(alvo, 'sem_movimento', tick));
}

/** Conta a partir do fim da raiz, inclusive tenacidade e teia dobrada pela névoa. */
export function protegerDeTeia(alvo: Entidade, origemId: string, tick: number): void {
  if (alvo.arquetipo !== 'jogador') return;
  const teia = alvo.efeitos.find(f => f.tipo === 'sem_movimento' && f.origemId === origemId && f.ateTick > tick
    && (f.habilidadeId === 'teia' || f.habilidadeId === 'armar_teia'));
  if (teia) {
    registrarControle(alvo, teia, tick);
    alvo.imuneTeiaAteTick = teia.ateTick + ticksDe(2000);
  }
}
