// Sorteio de item por raridade (§2.10), usado pelos drops e pelo spawner (marco 9A-2, 14/10/2026).
// Pelo PRNG do estado: determinístico e reproduzível no harness.

import { formaMinimaDe, sortearItemBase } from './gerar-item-base';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { aleatorio, escolher, type EstadoRng } from '../core/rng';
import { RARIDADES } from '../modos/modo';
import { dropaveisDe, type Item } from './itens';
import { ehPergaminho } from './passiva-aventureiro';

function raridadesDoSorteio(ctx: ContextoSimulacao, rng: EstadoRng, boss: boolean) {
  const d = ctx.balance.drops;
  const candidatas = RARIDADES.slice(boss ? RARIDADES.indexOf(d.raridadeMinBoss) : 0);
  const total = candidatas.reduce((s, r) => s + d.pesoRaridade[r], 0);
  if (total <= 0) return [];
  let sorteio = aleatorio(rng) * total;
  let indice = 0;
  for (const [i, r] of candidatas.entries()) {
    indice = i;
    sorteio -= d.pesoRaridade[r];
    if (sorteio < 0) break;
  }
  return candidatas.slice(0, indice + 1).reverse();
}

/** A receita é um saque adicional. A raridade segue os pesos e o mínimo de chefe do jogo. */
export function sortearReceita(ctx: ContextoSimulacao, rng: EstadoRng, boss: boolean, multiplicador: number): Item | null {
  const chance = ctx.balance.drops.chanceReceita;
  if (aleatorio(rng) >= (boss ? chance.boss : chance.comum) * multiplicador) return null;
  for (const raridade of raridadesDoSorteio(ctx, rng, boss)) {
    const lista = dropaveisDe(ctx.conteudo.itens, raridade).filter((i) => i.tipo === 'receita');
    if (lista.length) return escolher(rng, lista);
  }
  return null;
}

/**
 * Marco 18 (D-069): a parte gerada sai dos itens base com forma (base, forma e, às vezes, elemento).
 * Marco 17 (D-063): parte dos drops de equipamento é gerada no nível de quem caiu (`chanceGerado`), com as raridades
 * altas mais prováveis quanto maior o nível; o resto vem do catálogo fixo, como antes.
 */
export function sortearItem(estado: EstadoJogo, ctx: ContextoSimulacao, boss: boolean, nivel = 1, sortePergaminhoPct = 0): Item | null {
  const d = ctx.balance.drops;
  const g = ctx.balance.itensGerados;
  if (aleatorio(estado.rng) < g.chanceGerado) {
    // Marco 18 (D-069): o equipamento gerado agora é dos itens base com forma (os `gi_` antigos só resolvem).
    const id = sortearItemBase(estado.rng, nivel, ctx.conteudo.itensComFormas, g, g.chanceElemental, formaMinimaDe(boss ? d.raridadeMinBoss : 'comum'));
    const gerado = id ? ctx.conteudo.itens.get(id) : undefined;
    if (gerado) return gerado;
  }
  for (const raridade of raridadesDoSorteio(ctx, estado.rng, boss)) {
    let pool = dropaveisDe(ctx.conteudo.itens, raridade).filter((i) => i.tipo !== 'receita');
    if (pool.length === 0) continue;
    // Reserva uma fração da categoria para os novos elixires sem diluir os demais itens a cada receita.
    const elixir = (i: Item) => i.id.startsWith('pocao_') && !/^pocao_(vida|mana)(_maior)?$/.test(i.id);
    const novos = pool.filter(elixir);
    // Reparte o mesmo sorteio para não deslocar o RNG dos próximos eventos.
    let rolagem = aleatorio(estado.rng);
    if (novos.length && novos.length < pool.length) {
      const chance = 0.18;
      if (rolagem < chance) return novos[Math.floor(rolagem / chance * novos.length)] ?? null;
      rolagem = (rolagem - chance) / (1 - chance);
      pool = pool.filter((i) => !elixir(i));
    }
    // Marco 27 (D-126): a sorte do Aventureiro pesa mais os pergaminhos de invocação no catálogo fixo.
    if (sortePergaminhoPct <= 0) return pool[Math.floor(rolagem * pool.length)] ?? null;
    const peso = (it: Item) => (ehPergaminho(it) ? 1 + sortePergaminhoPct / 100 : 1);
    let resto = rolagem * pool.reduce((s, it) => s + peso(it), 0);
    for (const it of pool) {
      resto -= peso(it);
      if (resto < 0) return it;
    }
    return pool.at(-1) ?? null;
  }
  return null;
}
