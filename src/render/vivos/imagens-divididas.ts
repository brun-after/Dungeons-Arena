// 28/12/2026 (D-258): os GLB dos personagens trazem as mesmas imagens (os olhos, o cabelo, o tecido base): na Vila, 38
// imagens de que só 15 eram diferentes, e cada modelo decodificava e mandava à placa a sua cópia. Aqui a imagem é
// reconhecida pelo conteúdo e lida uma vez. Cada modelo segue com a sua `Texture` (o filtro e o espaço de cor são dela);
// só a imagem por trás é a mesma, e o three já guarda uma cópia só na placa para as texturas de mesma imagem.

import type * as THREE from 'three';
import type { GLTFLoaderPlugin, GLTFParser } from 'three/addons/loaders/GLTFLoader.js';

/** A marca do conteúdo: o tamanho e duas somas de 32 bits independentes. */
export function marcaDaImagem(dados: ArrayBuffer): string {
  const b = new Uint8Array(dados);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (const n of b) {
    h1 = Math.imul(h1 ^ n, 2_654_435_761);
    h2 = Math.imul(h2 ^ n, 1_597_334_677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2_246_822_507) ^ Math.imul(h2 ^ (h2 >>> 13), 3_266_489_909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2_246_822_507) ^ Math.imul(h1 ^ (h1 >>> 13), 3_266_489_909);
  return `${String(b.length)}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}

type Imagens = Map<string, Promise<THREE.Texture>>;

/** O complemento do leitor: `imagens` é de quem lê os modelos, e vai embora com ele. */
export function dividirImagens(imagens: Imagens): (parser: GLTFParser) => GLTFLoaderPlugin {
  return (parser) => {
    const ler = parser.loadImageSource.bind(parser);
    const { images } = parser.json as { images?: { bufferView?: number; mimeType?: string }[] };
    parser.loadImageSource = async (indice, leitor) => {
      const imagem = images?.[indice];
      if (imagem?.bufferView === undefined) return ler(indice, leitor);
      const dados = (await parser.getDependency('bufferView', imagem.bufferView)) as ArrayBuffer;
      const marca = `${imagem.mimeType ?? ''}:${marcaDaImagem(dados)}`;
      const pronta = imagens.get(marca);
      if (pronta) return (await pronta).clone();
      const nova = ler(indice, leitor);
      imagens.set(marca, nova);
      nova.catch(() => imagens.delete(marca));
      return nova;
    };
    return { name: 'imagens_divididas' };
  };
}
