// O ícone do loot no chão (06/12/2026, D-218): cada item mostra o mesmo desenho da mochila (ui/icones.ts,
// iconeDoItem: a arte do equipamento, a miniatura da arma no grau dela, o SVG do resto), numa versão leve: uma vez por
// item, a imagem é reduzida a `LADO` px num canvas e vira textura. Até ficar pronta (ou se falhar), quem desenha usa
// o ícone genérico do tipo (icones-textura.ts).

import { Texture } from 'pixi.js';

const LADO = 32;
/** null: carregando ou sem arte (fica o genérico). */
const cache = new Map<string, Texture | null>();

/** O corte da miniatura de arma (`object-view-box: inset(0 D% 0 E%)`): a fração da esquerda e a da direita. */
function corteDe(img: HTMLImageElement): { esquerda: number; direita: number } {
  const m = /inset\(\s*0\S*\s+([\d.]+)%\s+0\S*\s+([\d.]+)%\s*\)/.exec(img.style.getPropertyValue('object-view-box'));
  return m ? { direita: Number(m[1]) / 100, esquerda: Number(m[2]) / 100 } : { esquerda: 0, direita: 0 };
}

async function carregar(chave: string, img: HTMLImageElement): Promise<void> {
  try {
    await img.decode();
    const { esquerda, direita } = corteDe(img);
    const largura = img.naturalWidth * (1 - esquerda - direita);
    const altura = img.naturalHeight;
    if (largura <= 0 || altura <= 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = LADO;
    const g = canvas.getContext('2d');
    if (!g) return;
    const escala = Math.min(LADO / largura, LADO / altura);
    const w = largura * escala;
    const h = altura * escala;
    g.drawImage(img, img.naturalWidth * esquerda, 0, largura, altura, (LADO - w) / 2, (LADO - h) / 2, w, h);
    cache.set(chave, Texture.from(canvas));
  } catch {
    // Sem a imagem, fica o ícone genérico.
  }
}

/**
 * A textura leve do item (undefined enquanto carrega ou sem arte). A primeira chamada começa o carregamento; `imagem`
 * é o ícone da mochila, que a cena dá (o render não importa a interface, que usa os recursos do Vite).
 */
export function texturaDoLoot(itemId: string, imagem: () => HTMLImageElement | undefined): Texture | undefined {
  const pronta = cache.get(itemId);
  if (pronta !== undefined) return pronta ?? undefined;
  cache.set(itemId, null);
  const img = typeof document !== 'undefined' ? imagem() : undefined;
  if (img) void carregar(itemId, img);
  return undefined;
}
