import type { Item } from './itens';
import { RARIDADES, type Raridade } from '../modos/modo';
import { vinculado } from './viagem';
import { aleatorio, type EstadoRng } from '../core/rng';

// A carga viaja no ref da unidade, inclusive no banco, no chão e na troca.
// A raridade faz parte da referência para impedir que uma ascensão burle o custo.
export const seloDeSobrevida = (r: Raridade) => 'sobrevida_' + r;
export const comSobrevida = (item: Item | undefined, ref?: string | null) =>
  item?.tipo === 'equipamento' && ref === seloDeSobrevida(item.raridade);

export function ajustarSobrevida(entrada: { ref: string | null }, resultado: Item | undefined) {
  if (entrada.ref?.startsWith('sobrevida_') && !comSobrevida(resultado, entrada.ref)) entrada.ref = null;
}

// Chances por abate elegível, em %. Um único sorteio, sem deslocar os demais canais.
export const chanceSeloPct: Record<Raridade, number> = {
  comum: 2, incomum: 0.8, raro: 0.25, epico: 0.05, lendario: 0.005, ultima: 0.001,
};

export function sortearSelo(rng: EstadoRng, fator: number): string | null {
  let n = aleatorio(rng) * 100;
  for (const r of RARIDADES) {
    n -= chanceSeloPct[r] * fator;
    if (n < 0) return seloDeSobrevida(r);
  }
  return null;
}

export function sobrevidaNatural(item: Item | undefined, rng: EstadoRng): string | null {
  if (!item || item.tipo !== 'equipamento' || vinculado(item.id)) return null;
  return aleatorio(rng) < 0.04 ? seloDeSobrevida(item.raridade) : null;
}
