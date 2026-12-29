import type { Entidade, ItemNaMochila } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';

/** Consulta rápida sem resolver o catálogo quando o item é simples. */
export function grauDoSelo(id: string | undefined, familia: number) {
  if (id?.startsWith('en_')) id = id.slice(id.indexOf('__') + 2);
  if (!id?.startsWith('sig_')) return 0;
  for (let p = 4; p <= 10 && id[p] !== '_'; p += 3) {
    if (Number(id.slice(p, p + 2)) === familia) return Number(id[p + 2]);
  }
  return 0;
}
export function obraVestida(ctx: ContextoSimulacao, i: ItemNaMochila | null | undefined) {
  if (i?.itemId.includes('obra_')) return ctx.conteudo.itens.get(i.itemId)?.obra;
  return undefined;
}

export function resistenciaAoEstado(j: Entidade, tipo: string) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return 0;
  const peito = eq.corpo?.itemId;
  switch (tipo) {
    case 'sangrando': return grauDoSelo(peito, 9) ? 25 : 0;
    case 'queimando': return grauDoSelo(peito, 0) ? 25 : 0;
    case 'resfriado': return grauDoSelo(peito, 1) ? 25 : 0;
    case 'congelado': return grauDoSelo(peito, 1) >= 2 ? 20 : 0;
    case 'envenenado': return grauDoSelo(peito, 3) ? 25 : 0;
    case 'confuso': return grauDoSelo(peito, 8) ? 25 : 0;
    case 'enraizado': return grauDoSelo(eq.pernas?.itemId, 13) ? 20 : 0;
    case 'aterrorizado': return grauDoSelo(eq.amuleto?.itemId, 12) ? 20 : 0;
    default: return 0;
  }
}

export function distanciaDeEmpurrao(j: Entidade, ctx: ContextoSimulacao, tick: number, casas: number) {
  const eq = j.bolsa?.equipamento;
  if (!eq || casas <= 0) return casas;
  const escudo = eq.arma_secundaria;
  if (grauDoSelo(escudo?.itemId, 4) && escudo && !ctx.conteudo.itens.get(escudo.itemId)?.arma) casas--;
  if (casas && obraVestida(ctx, eq.pernas) === 'F47' && (j.recargasItens?.ancora ?? 0) <= tick) {
    (j.recargasItens ??= {}).ancora = tick + ticksDe(8000);
    casas -= 2;
  }
  return Math.max(0, casas);
}
