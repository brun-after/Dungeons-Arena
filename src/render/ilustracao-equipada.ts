// Os IDs públicos omitem a forma comum. Itens fixos e antigos também aceitam o desenho-base.
const bases = import.meta.glob<string>('../assets/inventario/*.webp', { eager: true, query: '?url', import: 'default' });
const formas = import.meta.glob<string>('../assets/inventario/formas/*.webp', { eager: true, query: '?url', import: 'default' });

export function ilustracaoEquipada(desenho: string | undefined, estilo = 'medieval', usarFormaComum = false): string | undefined {
  if (!desenho) return;
  const [id, forma] = desenho.split('~');
  if (!id) return;
  if (forma || usarFormaComum) {
    const sufixo = id.startsWith('arma-') ? '~' + estilo : '';
    const url = formas['../assets/inventario/formas/' + id + '~' + (forma ?? 'comum') + sufixo + '.webp'];
    if (url) return url;
  }
  return bases['../assets/inventario/' + id + '.webp'];
}
