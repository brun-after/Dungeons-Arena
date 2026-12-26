// O alcance de uma habilidade nas mãos de quem a usa: o perfil, a arma, a Mira do Arqueiro, a flecha pronta e a
// tecnomagia. Saiu de acao.ts no marco 63 (23/12/2026), pelo teto de linhas. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { fatorDeDominio } from '../progression/dominio';
import { alcanceDaTecnomagia } from './artifice/golpes';
import { alcanceSemArma, ehBasico } from './basico';
import { bonusAtaqueBasico } from './efeitos';
import { alcanceDaFlecha } from './flechas';
import { deSuporte } from './formas';
import type { Habilidade } from './habilidades';
import { alcanceDoTiroCarregado } from './marcos-arqueiro';
import { miraCheia, temMira } from './mira';
import { habilidadeDoAtor, perfilPara } from './perfil';

/** Alcance com o perfil (marco 14) e o `ab_alcance` quando é o ataque básico (§2.8, marco 8A). */
function alcanceInteiro(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, tick: number): number {
  const basico = ehBasico(ator, hab.id) ? bonusAtaqueBasico(ator, tick).alcance : 0;
  // Marco 27 (D-126): sem o arco, o básico do Arqueiro perde o alcance característico.
  return Math.max(0, hab.alcanceCelulas + perfilPara(ctx, ator, hab).alcance + basico + alcanceSemArma(ctx, ator, hab) + alcanceDaTecnomagia(ctx, ator, hab.id, ehBasico(ator, hab.id)));
}
export function alcanceDe(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, tick: number): number {
  if (hab.id === 'chuva_de_flechas' && temMira(ator)) {
    const basico = habilidadeDoAtor(ctx, ator, ator.ataqueBasico, tick);
    if (basico) {
      return alcanceCarregado(ctx, ator, alcanceInteiro(ctx, ator, basico, tick));
    }
  }
  const normal = alcanceInteiro(ctx, ator, hab, tick);
  const alcance = ator.flechasProntas && ehBasico(ator, hab.id) ? alcanceDaFlecha(ctx, ator, hab, normal) : normal;
  // 05/11/2026 (D-132): o Arqueiro andando alcança menos (parado, o alcance inteiro).
  // 14/11/2026 (D-171): sem a Mira cheia, alcança 30% menos; cheia (o tiro carregado), o alcance inteiro, andando ou não.
  if (deSuporte(hab) || !temMira(ator) || miraCheia(ctx, ator, tick)) return alcance;
  const a = ctx.balance.ajustesClasses.arqueiro;
  return (alcance * a.alcanceSemMiraPct * (emMovimento(ator) ? a.alcanceAndandoPct : 100)) / 10000;
}
/** 26/12/2026 (D-251): até onde a linha da mira de precisão vai com a corda toda puxada: o alcance inteiro e mais um pouco. */
export function alcanceDaCorda(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, tick: number): number {
  return alcanceInteiro(ctx, ator, hab, tick) + ctx.balance.ajustesClasses.arqueiro.precisao.alcanceDaCarga;
}
/** 05/11/2026 (D-132): anda agora (direção mantida ou um caminho a seguir). */
export function emMovimento(e: Entidade): boolean {
  return e.direcao !== 'parado' || e.waypoints.length > 0 || e.caminho.length > 0;
}
/** Marco 28 (D-127): o alcance do tiro carregado com o Instinto (por ponto e a Tempestade de aço). */
export function alcanceCarregado(ctx: ContextoSimulacao, ator: Entidade, alcance: number): number {
  return alcanceDoTiroCarregado(ctx, ator, alcance * fatorDeDominio(ctx, ator, 'alcanceCarregado'));
}
