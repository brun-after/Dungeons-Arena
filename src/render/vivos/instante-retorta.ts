import { formulaDe, type Formula, type Uso } from '../../combat/alquimista/tipos';
import { fenomenoDe } from '../../combat/alquimista/ultimates-tipos';
import { destinoDaUltimate } from '../../combat/alquimista/ultimates-impacto';
import type { EstadoJogo } from '../../core/estado';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';

export interface AlvoDoFrasco { id: number; x: number; y: number; piso?: number }

export interface InstanteDaRetorta {
  agoraMs: number;
  tick: number;
  reduzido: boolean;
  uso?: Uso | undefined;
  ultimate?: {
    a: Formula; b: Formula; progresso: number;
    arremesso?: AlvoDoFrasco;
  };
}

/** A ultimate conserva a fórmula em preparo. A cor da sua conjuração vem do par
 * cadastrado, que pode ser diferente do preparo mantido pelo personagem. */
export function instanteDaRetorta(ctx: ContextoSimulacao, e: Entidade, estado: EstadoJogo, agoraMs: number,
  reduzido: boolean, progresso: number | null): InstanteDaRetorta | undefined {
  if (e.morto) return;
  const { tick } = estado;
  const acao = e.acao;
  if (acao && fenomenoDe(acao.habilidadeId)) {
    const par = ctx.conteudo.ultimates.get(acao.habilidadeId)?.par;
    if (par) {
      const a = formulaDe(par[0]), b = formulaDe(par[1]);
      if (a && b) return { agoraMs, tick, reduzido, ultimate: {
        a, b, progresso: progresso ?? 0,
        ...(a === 'eter' || b === 'eter' ? { arremesso: {
          id: acao.acaoId, ...destinoDaUltimate({estado,ctx}, e, { x: acao.alvoX, y: acao.alvoY }),
        } } : {}),
      } };
    }
  }
  if (e.retorta || acao?.uso) return { agoraMs, tick, reduzido, uso: acao?.uso };
  return undefined;
}
