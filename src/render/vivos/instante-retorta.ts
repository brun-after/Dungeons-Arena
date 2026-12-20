import { formulaDe, type Formula, type Uso } from '../../combat/alquimista/tipos';
import { fenomenoDe } from '../../combat/alquimista/ultimates-tipos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';

export interface InstanteDaRetorta {
  agoraMs: number;
  tick: number;
  reduzido: boolean;
  uso?: Uso | undefined;
  ultimate?: { a: Formula; b: Formula; progresso: number };
}

/** A ultimate conserva o frasco na mão. A cor da sua conjuração vem do par
 * cadastrado, que pode ser diferente do preparo mantido pelo personagem. */
export function instanteDaRetorta(ctx: ContextoSimulacao, e: Entidade, tick: number, agoraMs: number,
  reduzido: boolean, progresso: number | null): InstanteDaRetorta | undefined {
  if (e.morto) return;
  const acao = e.acao;
  if (acao && fenomenoDe(acao.habilidadeId)) {
    const par = ctx.conteudo.ultimates.get(acao.habilidadeId)?.par;
    if (par) {
      const a = formulaDe(par[0]), b = formulaDe(par[1]);
      if (a && b) return { agoraMs, tick, reduzido, ultimate: { a, b, progresso: progresso ?? 0 } };
    }
  }
  if (e.retorta || acao?.uso) return { agoraMs, tick, reduzido, uso: acao?.uso };
  return undefined;
}
