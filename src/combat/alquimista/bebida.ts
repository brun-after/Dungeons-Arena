import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import { fatorDeSkillDeClasse } from '../../progression/dominio';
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
  const progresso = Math.min(1, Math.max(0, e.nivel - 1) / Math.max(1, ctx.balance.xp.nivelMax - 1));
  const base = b.curaInicialPctPorS + (b.curaFinalPctPorS - b.curaInicialPctPorS) * progresso;
  const classe = fatorDeSkillDeClasse(ctx, e, idFormula(a));
  // Quem bebe é também o alvo. O suporte aumenta a cura feita e a recuperação, a recebida.
  return base * classe * (1 + efeitosDeEstiloDe(ctx, e).suporte) * curaRecebidaPassivas(ctx, e);
}
