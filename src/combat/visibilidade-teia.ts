import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { fogoAceso } from '../world/fogo-aceso';
import { naSombra } from '../world/camuflagem';
import { chebyshev } from './geometria';
import { temLuzPropria } from './luz-propria';
import { fogosDe } from '../entities/luzes-do-lugar';
import { naTrilhaDeLuz } from '../entities/criaturas/trilhas';

/** A mesma revelação transitória no snapshot privado e no jogo local. Apagar a luz esconde a teia ainda não descoberta. */
export function teiaNaLuz(estado: EstadoJogo, ctx: ContextoSimulacao, a: Celula): boolean {
  if (ctx.fase.exterior && (ctx.modo.escuro ?? 0) === 0 && !naSombra(ctx.fase, a.x, a.y, ctx.balance.mundo.noite.camuflagem)) return true;
  const raio = ctx.balance.mundo.tocha.raioDoFogo;
  return naTrilhaDeLuz(estado, a) || fogosDe(estado).some(o => fogoAceso(o, estado.tick) && chebyshev(o, a) <= raio)
    || estado.entidades.some(e => !e.morto && chebyshev(e, a) <= raio && temLuzPropria(e));
}
