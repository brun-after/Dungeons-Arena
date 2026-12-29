import receitas from '../data/pocoes.json';
import type { Bolsa } from '../entities/entidade';
import type { Item } from './itens';

export type ReceitaPocao = (typeof receitas)[number];
export const receitasPocoes: ReadonlyMap<string, ReceitaPocao> = new Map(receitas.map((r) => [r.itemId, r]));

/** As iniciais são implícitas, inclusive para personagens salvos antes da descoberta por loot. */
export function conheceReceita(bolsa: Bolsa, pocaoId: string): boolean {
  const receita = receitasPocoes.get(pocaoId);
  return !!receita && (!!receita.inicial || !!bolsa.receitasPocao?.includes(pocaoId));
}

export function aprenderReceita(bolsa: Bolsa, pocaoId: string): boolean {
  if (!receitasPocoes.has(pocaoId) || conheceReceita(bolsa, pocaoId)) return false;
  (bolsa.receitasPocao ??= []).push(pocaoId);
  return true;
}

/** Cada fórmula não inicial tem um item próprio. O frasco pronto continua independente do aprendizado. */
export function registrarReceitas(itens: Map<string, Item>): void {
  for (const r of receitas) {
    if (r.inicial) continue;
    const pocao = itens.get(r.itemId);
    if (pocao?.tipo !== 'consumivel') continue;
    const id = 'receita_' + r.itemId;
    itens.set(id, {
      ...pocao, id, tipo: 'receita', pocaoEnsinada: r.itemId, nome: 'Receita de ' + pocao.nome,
      descricao: 'Aprenda a preparar ' + pocao.nome + ' em Alquimia. ' + pocao.descricao,
      icone: 'livro', efeitos: [], dropavel: true,
    });
  }
}

const combinacoes = new Map(receitas.map(r => [r.ingredientes.flatMap(i => Array<string>(i.qtd).fill(i.id)).sort().join('|'), r]));
export function reconhecerMistura(materiais: readonly string[]) {
  if (!materiais.length || materiais.length > 16 || materiais.some(i => !/^[a-z0-9_]+$/.test(i))) return;
  return combinacoes.get([...materiais].sort().join('|'));
}
