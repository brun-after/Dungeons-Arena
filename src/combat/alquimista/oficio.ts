// Os IDs persistidos identificam a fórmula, qualquer que seja a posição na barra.
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { Entidade } from '../../entities/entidade';
import { assinadoDe } from '../combos-assinados';
import { alquimista, formulaDe } from './tipos';
export { aplicarOficioNaBomba, resolverOficio, type OficioNaBomba } from './oficio-comum';

export function caminhoFormula(e: Entidade, id: string, rank: 2 | 3 | 4 | 5): 'a' | 'b' | null {
  const skill = e.bolsa?.conhecidas.find(c => c.id === id);
  if (!skill || skill.rank < rank || !formulaDe(id)) return null;
  if (rank === 2 || rank === 4) return 'a';
  const escolha = skill.caminhos[rank === 3 ? 0 : 1];
  const prefixo = 'formula_' + id.slice('circulo_'.length) + '_' + String(rank);
  return escolha === prefixo + 'a' ? 'a' : escolha === prefixo + 'b' ? 'b' : null;
}

const RETORTAS = {
  retorta_compressao: 'compressao', retorta_destilacao: 'destilacao',
  retorta_contencao: 'contencao', retorta_fermentacao: 'fermentacao',
  retorta_multiplicacao: 'multiplicacao',
} as const;
export function retortaDe(ctx: ContextoSimulacao, e: Entidade) {
  const id = e.bolsa?.equipamento.arma_secundaria?.itemId;
  if (!id || !alquimista(e) || !ctx.conteudo.itens.has(id) || !Object.hasOwn(RETORTAS, id)) return null;
  return RETORTAS[id as keyof typeof RETORTAS];
}

export function comboFormula(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string) {
  return assinadoDe(s, ctx, e, { id })?.id ?? null;
}
