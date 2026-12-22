import type { Container } from 'pixi.js';
import type { QuadroExtraordinario } from '../extraordinarias';
import type { Tinta } from './arte';

export interface Frente {
  x: number;
  y: number;
  t: number;
  tinta: Tinta;
  raio: number;
  giro: boolean;
  muralha: boolean;
  tumulo: boolean;
  fincado: boolean;
}

export interface Lente {
  x: number;
  y: number;
  raio: number;
  forca: number;
}

// Um quadro por palco, inclusive quando cada integrante da party tem uma câmera.
// Frentes em células do mapa. Lentes em pixels projetados, antes do zoom.
export class Espaco {
  readonly extraordinarias: QuadroExtraordinario[] = [];
  readonly frentes: Frente[] = [];
  readonly lentes: Lente[] = [];

  limpar(): void {
    this.extraordinarias.length = 0;
    this.frentes.length = 0;
    this.lentes.length = 0;
  }

  lente(x: number, y: number, raio: number, forca: number): void {
    if (this.lentes.length < 3 && forca > 0.01) this.lentes.push({ x, y, raio, forca });
  }
}

const palcos = new WeakMap<Container, Espaco>();

export function espacoDo(mundo: Container): Espaco {
  let e = palcos.get(mundo);
  if (!e) {
    e = new Espaco();
    palcos.set(mundo, e);
  }
  return e;
}

export function projetarLente(mundo: Container, l: Lente | undefined, vetor: Float32Array): void {
  if (!l) { vetor.fill(0); return; }
  vetor[0] = (l.x - mundo.pivot.x) * mundo.scale.x + mundo.x;
  vetor[1] = (l.y - mundo.pivot.y) * mundo.scale.y + mundo.y;
  vetor[2] = l.raio * mundo.scale.x;
  vetor[3] = l.forca;
}

// A borda não desloca pixels. No interior, uma compressão e uma torção
// opostas refratam a cena por onde o ataque acabou de passar.
export const REFRACAO = `
vec2 desviar(vec2 p, vec4 lente) {
  vec2 d = p - lente.xy;
  float r = length(d) / max(lente.z, 0.01);
  if (r >= 1.0) return vec2(0.0);
  float a = (1.0 - r) * (1.0 - r) * lente.w;
  return (d * (1.28 - r * 3.8) + vec2(-d.y, d.x) * 1.05) * a;
}
vec2 dobra(vec2 p, vec4 a, vec4 b, vec4 c) {
  return desviar(p, a) + desviar(p, b) + desviar(p, c);
}`;
