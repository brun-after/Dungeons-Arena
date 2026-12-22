import { colunas, ids, lado } from '../assets/loot/atlas.json';
import url from '../assets/loot/atlas.webp?url';

// Um só índice para os recortes do chão e dos menus. A interface não precisa criar texturas Pixi.
export const recortesDoLoot = new Map(ids.map((id, i) => [
  id, { x: i % colunas * lado, y: Math.floor(i / colunas) * lado },
]));
let folha: HTMLImageElement | undefined;

export async function carregarFolhaLoot(): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  folha = img;
  return img;
}

export function miniaturaDoLoot(id: string): HTMLElement | undefined {
  const recorte = recortesDoLoot.get(id);
  if (!folha || !recorte) return undefined;
  const icone = document.createElement('i');
  icone.className = 'icone miniatura-loot';
  icone.setAttribute('aria-hidden', 'true');
  icone.style.backgroundImage = `url("${url}")`;
  icone.style.backgroundSize = `${colunas * 100}% auto`;
  icone.style.backgroundPosition = `${100 * recorte.x / (folha.naturalWidth - lado)}% ${100 * recorte.y / (folha.naturalHeight - lado)}%`;
  return icone;
}
