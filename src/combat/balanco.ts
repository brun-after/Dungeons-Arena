import type { Comando } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';

// A simulação e o desenho usam a mesma distância, inclusive ao entrar no meio do movimento pela rede.
export const ARCO_DO_BALANCO = 5;
export const LIMITE_DA_CORDA = 5;
// Os mesmos 60° por arco, distribuídos ao longo do trajeto em vez de virar de uma vez na troca de gancho.
const GIRO_POR_CELULA = Math.PI / (3 * ARCO_DO_BALANCO);

/** Só controla uma Chegada em curso. Sem renovação (queda da conexão), a extensão acaba sozinha. */
export function controlarCorda(e: Entidade, tick: number, cmd: Extract<Comando, { t: 'controlarCorda' }>): void {
  const m = e.movimentoClasse?.modo;
  if (m?.id !== 'chegada') return;
  if (cmd.manter) m.cordaAteTick = tick + ticksDe(500);
  else delete m.cordaAteTick;
  if (cmd.manter && cmd.dx !== undefined && cmd.dy !== undefined) {
    m.miraCordaX = cmd.dx;
    m.miraCordaY = cmd.dy;
  } else {
    delete m.miraCordaX;
    delete m.miraCordaY;
  }
}

export function curvarCorda(x: number, y: number, dx: number, dy: number, trecho: number): number {
  const desvio = Math.atan2(x * dy - y * dx, x * dx + y * dy);
  const limite = trecho * GIRO_POR_CELULA;
  return Math.atan2(y, x) + Math.max(-limite, Math.min(limite, desvio));
}

export function balancoDaCorda(m: { restante?: number; comprimentoCorda?: number }, total = 0) {
  const andou = Math.max(0, (m.comprimentoCorda ?? total) - (m.restante ?? 0));
  const arco = Math.floor(andou / ARCO_DO_BALANCO);
  const u = andou / ARCO_DO_BALANCO - arco;
  return { arco, u, andou, impulso: u >= 0.25 && u <= 0.75 };
}
