import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import type { Bolsa } from '../entities/entidade';
import { duracaoDoCiclo } from '../mundo/ciclo';

/** Dois ciclos inteiros a partir da falha. Nunca depende da hora da sessão. */
export const ticksDeFerida = (ctx: Pick<ContextoSimulacao, 'balance'>): number =>
  ticksDe(2 * duracaoDoCiclo(ctx.balance.mundo.ciclo));

/** Usada também na reentrada para impedir que a barra ou o códice reative a skill. */
export function ferir(bolsa: Bolsa, id: string, ticks: number): void {
  (bolsa.feridas ??= {})[id] = ticks;
  bolsa.barra = bolsa.barra.map(h => h === id ? null : h);
  if (bolsa.paginas) bolsa.paginas = bolsa.paginas.filter(h => h !== id);
  if (bolsa.compreensao) Reflect.deleteProperty(bolsa.compreensao, id);
  if (bolsa.creditoMana) Reflect.deleteProperty(bolsa.creditoMana, id);
}

export function recuperarFeridas(bolsa: Bolsa): void {
  const feridas = bolsa.feridas;
  if (!feridas) return;
  let restam = false;
  for (const [id, ticks] of Object.entries(feridas)) {
    if (ticks <= 1) Reflect.deleteProperty(feridas, id);
    else {
      feridas[id] = ticks - 1;
      restam = true;
    }
  }
  if (!restam) delete bolsa.feridas;
}
