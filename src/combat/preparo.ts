import { preparoComPlacas } from '../entities/criaturas/placas-vida';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { reducaoConjuracaoPct } from '../progression/efeitos-atributo';
import { comumNoPrimordial } from './druida/gigante';
import { conjuracaoDaClasse, tetoDeConjuracao } from './ajustes-classes';
import { cargasAtivas, subclasseDe } from '../progression/subclasses';
import { ehBasico } from './basico';
import type { Habilidade } from './habilidades';

/** Tempo em ms antes do arredondamento em ticks. Os combos instantâneos pulam esta etapa. */
export function tempoDePreparo(ctx: ContextoSimulacao, e: Entidade, h: Habilidade, pressa = 1, ultimate = h.tags.includes('ultimate'), tick?: number): number {
  if (!h.conjuracaoMs || ehBasico(e, h.id)) return preparoComPlacas(e, h.conjuracaoMs);
  if (comumNoPrimordial(ctx, e, h)) return 0;
  const base = ultimate ? h.conjuracaoMs : Math.min(h.conjuracaoMs * conjuracaoDaClasse(ctx, e), tetoDeConjuracao(ctx, e, h.id));
  const ritmo = ultimate ? 1 : pressa;
  if (!e.bolsa || e.invocacao) return preparoComPlacas(e, base / ritmo);
  const reducao = reducaoConjuracaoPct(e.atributos, ultimate);
  const s = tick === undefined ? null : subclasseDe(ctx, e);
  const volatil = !ultimate && s?.estilo.id === 'andarilho_de_prata' && s.grau >= 45;
  const tecer = s && (s.caminho.descarga === 'tecer' || s.extra === 'tecer') &&
    ((ultimate && s.grau >= 85) || cargasAtivas(e, s, tick ?? 0) === s.max);
  // O teto das skills comuns do Guerreiro vem antes da redução por atributos.
  const piso = Math.min(base, h.conjuracaoMs) * 0.4;
  return Math.max(piso, base / ritmo * (1 - reducao / 100) * (tecer ? 0.75 : volatil ? 0.85 : 1));
}
