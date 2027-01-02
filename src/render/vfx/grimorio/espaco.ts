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
  /** Progresso da dobra do Artífice. O sinal seleciona o núcleo da KingMachina. */
  vortice?: number;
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

  lente(x: number, y: number, raio: number, forca: number, vortice = 0): void {
    if (this.lentes.length < 3 && forca > 0.01) this.lentes.push({ x, y, raio, forca, vortice });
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
uniform vec3 uVortices;
vec2 desviar(vec2 p, vec4 lente, float fase, inout vec4 luz) {
  vec2 d = p - lente.xy;
  float r = length(d) / max(lente.z, 0.01);
  if (r >= 1.0) return vec2(0.0);
  if (fase == 0.0) {
    float a = (1.0 - r) * (1.0 - r) * lente.w;
    return (d * (1.28 - r * 3.8) + vec2(-d.y, d.x) * 1.05) * a;
  }

  // O funil gira mais depressa perto da garganta. Amostrar mais longe
  // puxa o próprio chão, o corpo e as sombras para dentro da dobra.
  float t = abs(fase), k = lente.w;
  float queda = 1.0 - smoothstep(0.0, 1.0, r);
  float giro = k * (1.3 + 10.0 * t) * queda * queda;
  float c = cos(giro), s = sin(giro);
  vec2 q = mat2(c, s, -s, c) * d;
  float onda = sin(22.0 * r + 11.0 * t);
  float raio = r + k * queda * (0.28 + 0.038 * onda) * smoothstep(0.0, 0.16, r);

  // O sombreado acompanha a curvatura. Só a KingMachina emite luz colorida.
  float centro = 1.0 - smoothstep(0.035, 0.14, r);
  float borda = exp(-55.0 * abs(r - 0.115));
  float brilho = 0.5 + 0.5 * dot(q / max(length(q), 0.001), vec2(-0.6, -0.8));
  luz.a *= 1.0 - k * (centro + (1.0 - centro) * queda * (0.35 - 0.19 * onda));
  luz.rgb += k * (0.32 * borda + queda * (0.12 + 0.09 * onda)) * brilho;
  if (fase > 0.0) {
    vec3 plasma = vec3(255., 43., 89.) / 255.;
    luz.rgb += k * (plasma * (centro + 0.55 * borda + 0.45 * exp(-12.0 * r))
      + vec3(0.95, 0.79, 0.86) * exp(-890.0 * r * r));
  }
  return q * (raio / max(r, 0.0001)) - d;
}
vec2 dobra(vec2 p, vec4 a, vec4 b, vec4 c, out vec4 luz) {
  luz = vec4(0., 0., 0., 1.);
  vec2 delta = desviar(p, a, uVortices.x, luz);
  delta += desviar(p, b, uVortices.y, luz);
  delta += desviar(p, c, uVortices.z, luz);
  return delta;
}
vec4 refratar(vec4 cena, vec4 luz) {
  return vec4(cena.rgb * luz.a + luz.rgb * cena.a, cena.a);
}`;
