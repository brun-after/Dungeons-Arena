import { comSobrevida } from '../progression/sobrevida';
import { raridadeDaFusao } from '../combat/fusao/receita';
// O nome de uma entrada da mochila (marco 53, 22/11/2026, D-203). O livro raro carrega a habilidade gerada no `ref`:
// o nome dela vai junto do nome do livro em todo lugar (a mochila, a venda, o baú do banco, o caixote), também quando
// o jogador já a conhece (antes, a loja e o banco só diziam "Livro raro").

import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { ContextoSimulacao } from '../core/contexto';
import { t } from '../i18n';
import type { Item } from '../progression/itens';

type ContextoDoNome = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

/** Lojas e anúncios usam o requisito da mochila. Os nomes gerados já trazem a abreviação do nível. */
export function rotuloDaOferta(rotulo: string, item: Item | undefined): string {
  if (!item) return rotulo;
  const nivel = t('mochila.requerNivel', { nivel: item.nivelMinimo });
  return `${rotulo.replace(` · nv ${item.nivelMinimo}`, '')} · ${nivel}`;
}

export function nomeDaEntrada(ctx: ContextoDoNome, entrada: { itemId: string; ref?: string | null }): string {
  const item = ctx.conteudo.itens.get(entrada.itemId);
  const grau = entrada.itemId === 'livro_transmutado' && entrada.ref ? ' ' + 'I'.repeat(raridadeDaFusao(entrada.ref)) : '';
  const nome = (item?.nome ?? entrada.itemId) + grau;
  if (comSobrevida(item, entrada.ref)) return nome + ' · Sobrevida (1 morte)';
  if (item?.tipo !== 'livro' && item?.id !== 'formula_transmutada') return nome;
  const ensinada = entrada.ref ? resolverHabilidade(ctx, entrada.ref) : item.ensina ? resolverHabilidade(ctx, item.ensina) : undefined;
  if (!ensinada || nome.includes(ensinada.nome)) return nome;
  return `${nome}: ${ensinada.nome}`;
}
