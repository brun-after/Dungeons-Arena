import type { Celula } from '../core/comandos';
import { novoId, type EstadoJogo } from '../core/estado';
import { novoObjeto } from '../world/objeto-novo';
import { INICIO_RECONSTRUCAO } from '../world/reconstrucao';
import type { OrigemDeDestrocos } from './telecinese';

/** Uma pilha solta não é um segundo objeto quebrável. Só a fonte original se reconstrói e dá saque. */
export function soltarDestrocos(s: EstadoJogo, local: Celula, pecas: OrigemDeDestrocos, espalhar = false) {
  const abertoTick = pecas.abertoTick ?? Math.max(1,s.tick);
  const reconstruirEm = pecas.expiraEm ?? abertoTick + INICIO_RECONSTRUCAO;
  if (s.tick >= reconstruirEm || pecas.quantidade < 1) return;
  s.objetos.push(novoObjeto('destrocos:' + String(novoId(s)), 'destrocos', local.x, local.y, {
    abertoTick, reconstruirEm, destrocos: pecas.quantidade, ref: pecas.forma ?? 'pedra',
    ...(pecas.reacao && {reacao:pecas.reacao}),
    ...(espalhar && {dispersao: {x:pecas.x,y:pecas.y,tick:s.tick}}),
  }));
}
