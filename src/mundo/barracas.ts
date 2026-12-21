import { ehObjeto } from '../core/validar';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { ObjetoNoMundo } from '../core/estado';
import { temTronco } from '../world/troncos';
import { passavel } from '../world/fase';

export const FORMATOS = ['arco','triangular','pavilhao'] as const;
export const CORES = [0x396f71,0xa64338,0x475aab,0x775092,0x438448,0xc58a32,0xe6d7ae,0x394054];
export interface Lona {
  formato: typeof FORMATOS[number];
  cor: number;
  aberta: boolean;
}
export type EdicaoBarraca = Lona & { dx: number; dy: number };
export type MinhaBarraca = EdicaoBarraca & { raio: number; espera: number; ocupadas: Celula[] };

export function lerEdicao(v: unknown): EdicaoBarraca | undefined {
  if (!ehObjeto(v)) return;
  const formato = FORMATOS.find(x => x === v.formato);
  const valido = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) <= 32;
  if (formato && valido(v.dx) && valido(v.dy) && typeof v.cor === 'number' && CORES.includes(v.cor) && typeof v.aberta === 'boolean')
    return { formato, cor: v.cor, aberta: v.aberta, dx: v.dx, dy: v.dy };
  return undefined;
}

export function lerPersonalizacao(v: unknown) {
  const estilo = lerEdicao(v);
  if (estilo && ehObjeto(v) && typeof v.editarEm === 'number' && Number.isFinite(v.editarEm))
    return { ...estilo, editarEm: v.editarEm };
  return undefined;
}

export function bloqueada(objetos: ObjetoNoMundo[], ctx: ContextoSimulacao, ponto: Celula, ignorar?: string) {
  return !passavel(ctx.fase,ponto.x,ponto.y) || temTronco(ctx.fase,ponto.x,ponto.y) || objetos.some(o => o.objetoId !== ignorar &&
    Math.hypot(o.x-ponto.x,o.y-ponto.y) < (['fogueira','totem_acampamento','barraca_acampamento'].includes(o.tipo) ? 2 : 1));
}
