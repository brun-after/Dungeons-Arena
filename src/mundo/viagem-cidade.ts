import { vivo, type Entidade } from '../entities/entidade';
import { estruturaDoDestino, LADOS, vizinha, type RegiaoDoMundo, type Reino } from './reino';

/** Número de fronteiras do caminho mais curto. A região atual fica a zero.
 * Em interiores, a contagem começa na região da saída. */
export function distanciasDasCidades(reino: Reino, lugar: string): Map<string, number> {
  const id = lugar.split(':')[1] ?? '';
  const inicio = lugar.startsWith('regiao:') ? reino.regioes.find(r => r.id === id) : estruturaDoDestino(reino,id)?.regiao;
  const distancias = new Map<string, number>();
  if (!inicio) return distancias;
  distancias.set(inicio.id,0);
  const fila = [inicio];
  for (const r of fila) {
    const passos = (distancias.get(r.id) ?? 0) + 1;
    for (const lado of LADOS) {
      const proxima = vizinha(reino,r,lado);
      if (!proxima || distancias.has(proxima.id)) continue;
      distancias.set(proxima.id,passos);
      fila.push(proxima);
    }
  }
  return distancias;
}

/** O sorteio de nivelDoMonstro escolhe cada faixa com a mesma probabilidade. */
export function estimativaDaRegiao(r: RegiaoDoMundo): number {
  const faixas = r.faixas?.length ? r.faixas : [r.nivel];
  return faixas.reduce((s,[a,b])=>s + (a+b)/2,0) / faixas.length;
}

export interface MediaRegional { regiao: string; nivel: number; quantidade: number }

/** Conta os vivos da sala, inclusive os que hibernam longe dos jogadores, sem despertá-los. */
export function mediasRegionais(fontes: Iterable<{ entidades: readonly Entidade[] }>, regiaoDe: (e: Entidade) => RegiaoDoMundo | null): MediaRegional[] {
  const totais = new Map<string, MediaRegional>();
  for (const fonte of fontes) {
    for (const e of fonte.entidades) {
      if (e.controlador !== 'ia' || e.equipe !== 'inimigos' || e.invocacao || e.criatura?.donoId || !vivo(e)) continue;
      const r = regiaoDe(e);
      if (!r?.vila) continue;
      const soma = totais.get(r.id) ?? { regiao:r.id, nivel:0, quantidade:0 };
      soma.nivel += e.nivel;
      soma.quantidade++;
      totais.set(r.id,soma);
    }
  }
  return [...totais.values()].map(m=>({ ...m, nivel:Math.round(10*m.nivel/m.quantidade)/10 }));
}
