import type { Arte } from './arte';
import type { Forma } from './formas';
export function receita(origem: Forma['origem'], trajetoria: Forma['trajetoria'], cadencia: Forma['cadencia'],
  marca: Forma['marca'], permanencia: Forma['permanencia'], sentido: Forma['sentido'],
  corpo: Forma['corpo'], textura: Forma['textura'], visual: Arte, contrair = false): Forma {
  return { origem, trajetoria, cadencia, marca, permanencia, sentido, corpo, textura, visual, ...(contrair ? { contrair } : {}) };
}
