import type { Habilidade } from '../habilidades';
import type { RegrasEntrega } from './regras';
import { msDe, ticksDe } from '../../core/tempo';

// Frações da rolagem completa antes dos modificadores de corpo, solo e retorno.
// Os seis pulsos pagos cabem em 1,5 s. A primeira saída ocorre no tick do lançamento.
const RAJADAS: ReadonlyMap<string, readonly number[]> = new Map([
  ['fragmentos_gelo', [15, 15, 15, 15, 15, 15]],
  ['feixe_fogo', [10, 15, 20, 25, 30, 35]],
]);

export function ritmoDoCanal(h: Habilidade, r: RegrasEntrega) {
  const e = h.entrega;
  if (!e || (e.cadencia !== 'rajada' && e.cadencia !== 'feixe')) return null;
  const regra = r[e.cadencia];
  const partes = e.cadencia === 'rajada' ? RAJADAS.get(h.id) : undefined;
  const intervalo = Math.max(1, ticksDe(partes ? e.duracaoMs / partes.length : regra.intervaloMs));
  const quantidade = Math.ceil(ticksDe(e.duracaoMs) / intervalo);
  const custo = Math.max(10, Math.round(h.custoRecurso * regra.custoPorPulsoPct / 100));
  return { partes, intervalo, quantidade, custo, intervaloMs: msDe(intervalo) };
}

/** A Semeadura tem três quedas separadas o suficiente para abandonar o ponto. */
export function espacarSalva(id: string, tiros: { saiEmMs: number; mult: number }[]): void {
  if (id !== 'fragmentos_fogo' || tiros.length !== 3) return;
  tiros.forEach((tiro, i) => {
    tiro.saiEmMs = i * 400;
    tiro.mult = 0.4;
  });
}
