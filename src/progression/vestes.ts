import { avancar } from '../progression/desafios-oficios';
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

export function resistenciaAoEstado(j: Entidade, tipo: string, tick?: number) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return 0;
  const peito = eq.corpo?.itemId;
  switch (tipo) {
    case 'cego': return grauDoSelo(eq.cabeca?.itemId,1)>=2 || grauDoSelo(eq.cabeca?.itemId,7)>=2 ? 25 : 0;
    case 'eletrizado': return grauDoSelo(peito,2)>=2 ? 25 : 0;
    case 'sangrando': return grauDoSelo(peito, 9) ? 25 : 0;
    case 'queimando': return grauDoSelo(peito, 0) ? 25 : 0;
    case 'resfriado': {
      let pct = grauDoSelo(peito, 1) ? 25 : 0;
      if (tick !== undefined && j.guardia?.botina && j.guardia.botina > tick && eq.pernas?.itemId.includes('obra_f46')) {
        delete j.guardia.botina;
        pct += 30;
      }
      if (tick !== undefined && j.guardia?.gotas && j.guardia.gotas>tick) {
        delete j.guardia.gotas;
        pct += 30;
      }
      return pct;
    }
    case 'congelado': return grauDoSelo(peito, 1) >= 2 ? 20 : 0;
    case 'envenenado': return grauDoSelo(peito, 3) ? 25 : grauDoSelo(eq.cabeca?.itemId,3)>=2 || grauDoSelo(eq.cabeca?.itemId,13)>=3 ? 15 : 0;
    case 'confuso': return grauDoSelo(peito, 8) ? 25 : 0;
    case 'enraizado': return grauDoSelo(eq.pernas?.itemId, 13) ? 20 : 0;
    case 'aterrorizado': return grauDoSelo(eq.amuleto?.itemId, 12) || grauDoSelo(eq.cabeca?.itemId,12)>=3 ? 20 : 0;
    default: return 0;
  }
}

export function distanciaDeEmpurrao(j: Entidade, ctx: ContextoSimulacao, tick: number, casas: number) {
  const eq = j.bolsa?.equipamento;
  if (!eq || casas <= 0) return casas;
  if ((j.guardia?.apoioEstaca??0)>tick && j.guardia) {
    delete j.guardia.apoioEstaca;
    casas=Math.max(0,casas-2);
  }
  const escudo = eq.arma_secundaria;
  if (grauDoSelo(escudo?.itemId, 4) && escudo && !ctx.conteudo.itens.get(escudo.itemId)?.arma) casas--;
  if (casas && obraVestida(ctx, eq.pernas) === 'F47' && (j.recargasItens?.ancora ?? 0) <= tick) {
    (j.recargasItens ??= {}).ancora = tick + ticksDe(8000);
    if (avancar(j,'F47')) (j.guardia??={vida:j.geracao}).estaca=tick+ticksDe(1000);
    casas -= 2;
  }
  return Math.max(0, casas);
}

export function protecaoDeObra(ctx: ContextoSimulacao, j: Entidade, origem: Entidade, tick: number) {
  const m = j.guardia, eq = j.bolsa?.equipamento;
  if (!m || !eq || m.vida !== j.geracao) return 0;
  let pct = m.nucleo && obraVestida(ctx,eq.arma_principal)==='F32' ? m.nucleo*3 : 0;
  if ((m.espiritos ?? 0)>tick && obraVestida(ctx,eq.capa) === 'F54') pct += 20;
  if (m.placas && obraVestida(ctx,eq.corpo) === 'F41') pct += m.placas*4;
  if ((m.frontal ?? 0)>tick && obraVestida(ctx,eq.corpo) === 'F42') {
    const dir = j.olhando ?? 'S';
    const dx = Number(dir.includes('E')) - Number(dir.includes('O'));
    const dy = Number(dir.includes('S')) - Number(dir.includes('N'));
    if ((origem.x-j.x)*dx + (origem.y-j.y)*dy>0) pct += 25;
  }
  return pct;
}
