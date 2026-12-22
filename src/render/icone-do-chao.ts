// Itens fora do atlas (inclusive equipamentos gerados) usam a arte da mochila em versão leve.
// Até ela ficar pronta, quem desenha usa o ícone genérico do tipo (icones-textura.ts).

import { Container, Sprite, Text, Texture } from 'pixi.js';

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
export function texturaDoLoot(itemId: string, imagem: (id: string) => HTMLImageElement | undefined): Texture | undefined {
  const pronta = cache.get(itemId);
  if (pronta !== undefined) return pronta ?? undefined;
  cache.set(itemId, null);
  const img = typeof document !== 'undefined' ? imagem(itemId) : undefined;
  if (img) void carregar(itemId, img);
  return undefined;
}

// Uma única base em tons de cinza. O Pixi aplica a cor da raridade ao sprite, sem refazer
// círculos ou filtros por item a cada quadro. O arco de luz fica junto aos pés do objeto.
let base: Texture | undefined;
function baseDoLoot(): Texture {
  if (base) return base;
  const tela = document.createElement('canvas');
  tela.width = tela.height = 96;
  const g = tela.getContext('2d');
  if (!g) return Texture.EMPTY;
  g.setTransform(2, 0, 0, 2, 48, 48);
  const fundo = g.createRadialGradient(0, 1, 5, 0, 1, 22);
  fundo.addColorStop(0, '#000000c0');
  fundo.addColorStop(.5, '#09090968');
  fundo.addColorStop(1, '#00000000');
  g.fillStyle = fundo;
  g.fillRect(-24, -24, 48, 48);
  g.translate(0, 10);
  g.scale(1, .42);
  const luz = g.createRadialGradient(0, 0, 6, 0, 0, 23);
  luz.addColorStop(0, '#ffffff50');
  luz.addColorStop(.55, '#ffffffa0');
  luz.addColorStop(1, '#ffffff00');
  g.fillStyle = luz;
  g.fillRect(-24, -24, 48, 48);
  g.beginPath();
  g.arc(0, 0, 16, 0, Math.PI);
  g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.stroke();
  base = Texture.from(tela);
  return base;
}

export class IconeDoChao {
  readonly visual = new Container();
  private readonly halo = new Sprite(baseDoLoot());
  private readonly desenho: Sprite;
  private quantidade?: Text;
  private valor = 1;

  constructor(readonly id: string | null, textura: Texture, cor: number) {
    this.halo.anchor.set(.5);
    this.halo.scale.set(.5);
    this.halo.tint = cor;
    this.desenho = new Sprite(textura);
    this.desenho.anchor.set(.5);
    this.desenho.width = this.desenho.height = 32;
    this.visual.addChild(this.halo, this.desenho);
  }

  atualizar(textura: Texture, valor: number, pulso: number): void {
    if (this.desenho.texture !== textura) {
      this.desenho.texture = textura;
      this.desenho.width = this.desenho.height = 32;
    }
    this.halo.alpha = .9 + pulso * .05;
    if (valor === this.valor) return;
    this.valor = valor;
    if (valor > 1 && !this.quantidade) {
      this.quantidade = new Text({ style: { fontSize: 12, fontWeight: 'bold', fill: 0xffffff, stroke: { color: 0x10151c, width: 3 } } });
      this.quantidade.position.set(7, 5);
      this.visual.addChild(this.quantidade);
    }
    if (this.quantidade) {
      this.quantidade.visible = valor > 1;
      if (valor > 1) this.quantidade.text = `×${valor}`;
    }
  }
}
