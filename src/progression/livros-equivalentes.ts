import { ehGerada } from '../combat/chave-habilidade';
import type { ContextoHabilidades } from '../combat/compilar-habilidade';
import { gerarDefinicao } from '../combat/gerar-habilidade';
import type { DefinicaoHabilidade } from '../combat/habilidades';
import type { Bolsa } from '../entities/entidade';

const assinaturas = new WeakMap<DefinicaoHabilidade, string>();

/** A mesma magia em todos os ranks, ainda que a semente tenha sorteado outro título. */
export function assinaturaDoLivro(ctx: ContextoHabilidades, id: string): string | undefined {
  if (!ehGerada(id)) return;
  const def = gerarDefinicao(id, ctx);
  if (!def) return;
  const pronta = assinaturas.get(def);
  if (pronta) return pronta;
  const base = { ...def.base, id: undefined, chave: undefined, nome: undefined, icone: undefined };
  const caminhos = Object.entries(def.evolucoes).map(([rank, opcoes]) => [rank, [...opcoes].sort()]);
  const assinatura = JSON.stringify([base, caminhos]);
  assinaturas.set(def, assinatura);
  return assinatura;
}

export function assinaturasNaBolsa(ctx: ContextoHabilidades, bolsa: Bolsa, incluirMochila = false): Set<string> {
  const ids = new Set([...bolsa.conhecidas.map(c => c.id), ...(bolsa.liberadas ?? []), ...Object.keys(bolsa.consumidas ?? {})]);
  if (bolsa.estudo) ids.add(bolsa.estudo.id);
  if (incluirMochila) {
    for (const item of bolsa.mochila) if (item.itemId === 'livro_raro' && item.ref) ids.add(item.ref);
  }
  const resultado = new Set<string>();
  for (const id of ids) {
    const assinatura = assinaturaDoLivro(ctx, id);
    if (assinatura) resultado.add(assinatura);
  }
  return resultado;
}
