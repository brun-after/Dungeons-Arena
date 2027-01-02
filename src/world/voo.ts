import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { tipoEm } from './fase';
import { distanciaAoMuro } from './refugio';

export function vooAlto(e: Entidade): boolean {
  const m = e.movimentoClasse?.modo;
  return m?.tipo === 'voo' && m.jetpack !== 'baixo';
}

/** Marco 40 (D-164): a célula fica debaixo de um telhado (o voo pousa em cima). */
export function sobTelhado(ctx: ContextoSimulacao, i: number, j: number): boolean {
  return (ctx.fase.telhados ?? []).some((t) => i >= t.x && i < t.x + t.largura && j >= t.y && j < t.y + t.altura);
}

/** A mesma faixa do gerador da vila. Portões fechados continuam barrados por podePisarNoRefugio. */
export function sobrevoavel(ctx: ContextoSimulacao, i: number, j: number): boolean {
  if (sobTelhado(ctx, i, j)) return true;
  if (tipoEm(ctx.fase, i, j) !== 'parede') return false;
  return !!ctx.fase.refugios?.some(v => {
    if (!v.vila || Math.abs(v.x - i) > v.raio || Math.abs(v.y - j) > v.raio) return false;
    const d = distanciaAoMuro(v, i, j);
    return d > -1 && d <= .5;
  });
}
