import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import { ehSkillDeClasse, fatorDeEstilosDaClasse } from '../../progression/dominio';
import { efeitosDeEstiloDe } from '../../progression/estilos';
import { curaRecebidaPassivas } from '../modificadores-golpe';
import { retortaDe } from './oficio';
import { idFormula, type Formula } from './tipos';

export function duracaoDaBebidaMs(ctx: ContextoSimulacao, e: Entidade) {
  const b = ctx.balance.ajustesClasses.alquimista.bebida;
  return retortaDe(ctx, e) === 'fermentacao' ? b.fermentacaoMs : b.duracaoMs;
}

/** Percentual da vida máxima por segundo, antes de reduções temporárias como veneno. */
export function curaDaBebidaPctPorS(ctx: ContextoSimulacao, e: Entidade, a: Formula) {
  const b = ctx.balance.ajustesClasses.alquimista.bebida;
  const faixa = b.curaTotalPctPorNivel.findLast(f => f.nivel <= Math.max(1, e.nivel));
  const base = (faixa?.pct ?? 0) * 1000 / b.duracaoMs;
  const classe = ehSkillDeClasse(ctx, e, idFormula(a)) ? fatorDeEstilosDaClasse(ctx, e) : 1;
  // Quem bebe é também o alvo. O suporte aumenta a cura feita e a recuperação, a recebida.
  return base * classe * (1 + efeitosDeEstiloDe(ctx, e).suporte) * curaRecebidaPassivas(ctx, e);
}
