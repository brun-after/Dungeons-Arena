import type { Graphics, StrokeInput } from 'pixi.js';

/** Arco independente, sem ligação com o último desenho. O Pixi já inclui o ponto inicial
 * de arc(). Repeti-lo com moveTo cria um segmento de comprimento zero e vértices NaN
 * no traço, que algumas GPUs desenham como uma linha até o canto da tela. */
export function tracarArco(g: Graphics, x: number, y: number, raio: number, inicio: number, fim: number, estilo: StrokeInput): void {
  if (!(raio > 0) || inicio === fim) return;
  g.beginPath().arc(x, y, raio, inicio, fim, fim < inicio).stroke(estilo);
}
