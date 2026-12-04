import nucleos from '../data/nucleos.json';

const retiradasOficiais = new Map(Object.entries(nucleos.retiradas));

export function livroAtual(id: string, retiradas: ReadonlyMap<string, string> = retiradasOficiais): string {
  if (!id.startsWith('livro_')) return id;
  const destino = retiradas.get(id.slice('livro_'.length));
  return destino ? 'livro_' + destino : id;
}
