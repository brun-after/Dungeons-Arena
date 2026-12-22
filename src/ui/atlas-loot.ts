import { Rectangle, Texture, type Renderer } from 'pixi.js';
import { lado } from '../assets/loot/atlas.json';
import { carregarFolhaLoot, recortesDoLoot } from './miniatura-loot';

// Só o primeiro encontro no chão cria a textura do item. A folha é compartilhada entre cenas.
const quadros = new Map<string, Texture>();
let folha: Texture | undefined;
let carga: Promise<void> | undefined;

function textura(id: string): Texture | undefined {
  const pronta = quadros.get(id);
  if (pronta) return pronta;
  const recorte = recortesDoLoot.get(id);
  if (!folha || !recorte) return undefined;
  const frame = new Rectangle(recorte.x, recorte.y, lado, lado);
  const quadro = new Texture({ source: folha.source, frame });
  quadros.set(id, quadro);
  return quadro;
}

async function decodificar(): Promise<void> {
  folha = Texture.from(await carregarFolhaLoot());
}

export async function carregarAtlasLoot(renderer?: Renderer) {
  try {
    carga ??= decodificar();
    await carga;
    // Envia a folha para a GPU durante a entrada, antes do primeiro drop em combate.
    if (folha) renderer?.texture.initSource(folha.source);
    return textura;
  } catch {
    // Sem o atlas, a cena ainda tem as imagens avulsas. A próxima entrada pode tentar de novo.
    carga = undefined;
    return undefined;
  }
}
