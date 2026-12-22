import { BufferImageSource, Texture } from 'pixi.js';
import { rampa } from './travessia-visual';

// 64 KiB para toda a cena. O véu já nasce desfocado, com filamentos nas bordas e
// um núcleo denso, sem uma textura intermediária do tamanho de toda a horda.
const LADO = 128;

function ruidoDaFumaca() {
  const grade = new Float32Array(32 * 32);
  let s = 181;
  for (let i = 0; i < grade.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    grade[i] = s / 0x100000000 - .5;
  }
  const ponto = (x: number, y: number) => grade[(y & 31) * 32 + (x & 31)] ?? 0;
  return (x: number, y: number): number => {
    const i = Math.floor(x), j = Math.floor(y);
    const u = rampa(0, 1, x - i), v = rampa(0, 1, y - j);
    return (ponto(i, j) * (1 - u) + ponto(i + 1, j) * u) * (1 - v)
      + (ponto(i, j + 1) * (1 - u) + ponto(i + 1, j + 1) * u) * v;
  };
}

function criarPixels(): Uint8Array {
  const pixels = new Uint8Array(LADO * LADO * 4);
  const ruido = ruidoDaFumaca();
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const u = (x + .5) * 2 / LADO - 1, v = (y + .5) * 2 / LADO - 1;
      const r = Math.sqrt(u * u + v * v);
      if (r >= 1) continue;
      // Duas correntes deformam o contorno. Uma terceira escala risca as dobras iluminadas.
      const a = u * 4 + ruido(2 * u, 2 * v) * 1.7;
      const b = v * 4 + ruido(2 * v, 2 * u + 11) * 1.7;
      const d = r + .42 * ruido(a, b) + .18 * ruido(a * 2, b * 2) + .08 * ruido(a * 5, b * 5);
      const alfa = (1 - rampa(.32, .94, d)) * (1 - rampa(.78, 1, r));
      const luz = .05 + .92 * rampa(.32, .73, d);
      const i = (y * LADO + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.round(255 * luz * alfa);
      pixels[i + 3] = Math.round(255 * alfa);
    }
  }
  return pixels;
}

// Ao mudar de mapa, só a textura da GPU pertence à nova cena. Os 64 KiB de pixels são imutáveis.
let pixels: Uint8Array | undefined;
export function texturaDaNevoa(): Texture {
  pixels ??= criarPixels();
  const source = new BufferImageSource({ width: LADO, height: LADO, resource: pixels, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha' });
  return new Texture({ source });
}
