import nucleos from '../data/nucleos.json';
import { ehObjeto, type Objeto } from '../core/validar';

const retiradasOficiais = new Map(Object.entries(nucleos.retiradas));

// 22/12/2026. Uma runa por essência antiga, sem mexer na quantidade ou no invId da pilha.
export function itemAtual(id: string, retiradas: ReadonlyMap<string, string> = retiradasOficiais): string {
  if (id === 'essencia_fusao') return 'runa_de_transmutacao';
  if (!id.startsWith('livro_')) return id;
  const destino = retiradas.get(id.slice('livro_'.length));
  return destino ? 'livro_' + destino : id;
}

export function atualizarItensDaBolsa(bolsa: Objeto): Objeto {
  if (!Array.isArray(bolsa.mochila)) return bolsa;
  const mochila = bolsa.mochila.map((item: unknown) =>
    ehObjeto(item) && typeof item.itemId === 'string' ? { ...item, itemId: itemAtual(item.itemId) } : item);
  return { ...bolsa, mochila };
}
