import { Rectangle, Texture, type Renderer } from 'pixi.js';
import { colunas, ids, lado } from '../assets/loot/atlas.json';
import url from '../assets/loot/atlas.webp?url';

// O chão e a lista de coleta usam os mesmos recortes. Cada textura é só uma janela na folha,
// criada quando o item aparece pela primeira vez. A folha é compartilhada entre cenas.
const posicoes = new Map(ids.map((id, i) => [id, i]));
const quadros = new Map<string, Texture>();
let folha: Texture | undefined;
let carga: Promise<void> | undefined;

function textura(id: string): Texture | undefined {
  const pronta = quadros.get(id);
  if (pronta) return pronta;
  const i = posicoes.get(id);
  if (!folha || i === undefined) return undefined;
  const frame = new Rectangle(i % colunas * lado, Math.floor(i / colunas) * lado, lado, lado);
  const quadro = new Texture({ source: folha.source, frame });
  quadros.set(id, quadro);
  return quadro;
}

async function decodificar(): Promise<void> {
  const img = new Image();
  img.src = url;
  await img.decode();
  folha = Texture.from(img);
}

export async function carregarAtlasLoot(renderer?: Renderer) {
  try {
    carga ??= decodificar();
    await carga;
    // Envia a folha para a GPU durante a entrada, antes do primeiro drop em combate.
    if (folha) renderer?.texture.initSource(folha.source);
    return textura;
  } catch {
    // Sem o atlas, a cena ainda tem a arte da mochila. A próxima entrada pode tentar de novo.
    carga = undefined;
    return undefined;
  }
}

export function miniaturaDoLoot(id: string): HTMLElement | undefined {
  const quadro = textura(id);
  if (!quadro || !folha) return undefined;
  const icone = document.createElement('i');
  icone.className = 'icone';
  icone.setAttribute('aria-hidden', 'true');
  const { x, y } = quadro.frame;
  icone.style.backgroundImage = `url("${url}")`;
  icone.style.backgroundSize = `${colunas * 100}% auto`;
  icone.style.backgroundPosition = `${100 * x / (folha.width - lado)}% ${100 * y / (folha.height - lado)}%`;
  return icone;
}
