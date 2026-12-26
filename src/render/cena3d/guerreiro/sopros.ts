// O que se solta das posturas do Guerreiro (26/12/2026, D-254): os sopros da matéria (fumaça, labareda, geada, faíscas de
// aura) e as lascas que voam. Cada um nasce num ponto do mundo e vive sozinho no shader; a profundidade do corpo os recorta.

import * as THREE from 'three';
import { Lote } from './lote';
import { indiceDaMateria, JEITOS, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const LIMITE = 1400;

export interface Sopro {
  x: number; y: number; z: number;
  /** Células por segundo. */
  vx?: number; vy?: number; vz?: number;
  materia: MateriaMarcial;
  vidaMs: number;
  /** O tamanho ao nascer e ao sumir (células). */
  de: number; ate: number;
  alfa?: number;
  /** A lasca: um risco curto e aceso no rumo do voo, e o quanto ela se alonga. */
  lasca?: number;
  /** Quanto o ar segura (por segundo). */
  freio?: number;
  /** Nasce daqui a tanto. */
  esperaMs?: number;
}

const VERTICE = `
  attribute vec4 lugar, voo, porte, jeito;
  varying vec2 vP;
  varying vec4 vJ;
  varying float vF;
  void main() {
    float idade = uT - lugar.w, f = idade / voo.w;
    vF = f;
    vJ = vec4(porte.z, porte.w, jeito.x, jeito.y);
    vP = uv * 2.0 - 1.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    if (f >= 0.0 && f <= 1.0) {
      float s = porte.w, lasca = jeito.x;
      float anda = (1.0 - exp(-jeito.w * idade)) / max(.001, jeito.w);
      vec3 p = lugar.xyz + voo.xyz * anda;
      p.y += jeito.z * idade * (lasca > 0.0 ? idade * 2.6 : 1.0);
      float onda = (lasca > 0.0 ? 0.0 : .16) * idade;
      p.x += onda * sin(uT * 1.9 + s * 40.0);
      p.z += onda * cos(uT * 1.6 + s * 63.0);
      vec4 centro = modelViewMatrix * vec4(p, 1.0);
      float r = mix(porte.x, porte.y, lasca > 0.0 ? f : 1.0 - (1.0 - f) * (1.0 - f));
      vec2 e = s * 6.2832 + vec2(0.0, 1.5708), k = position.xy * 2.0;
      vec2 u = vec2(cos(e.x), sin(e.x));
      if (lasca > 0.0) {
        vec3 rumo = voo.xyz * exp(-jeito.w * idade) + vec3(0.0, jeito.z * 5.2 * idade, 0.0);
        vec2 d = (viewMatrix * vec4(rumo, 0.0)).xy;
        u = length(d) > .001 ? normalize(d) : vec2(0.0, 1.0);
        k *= vec2(1.0 + lasca * min(1.0, length(d) * .4), .42);
      }
      centro.xy += (u * k.x + vec2(-u.y, u.x) * k.y) * r * .5;
      gl_Position = projectionMatrix * centro;
    }
  }
`;

const FRAGMENTO = `
  varying vec2 vP;
  varying vec4 vJ;
  varying float vF;
  ${MATERIA}
  void main() {
    int m = int(vJ.x + .5);
    float r = length(vP);
    if (r > 1.0) discard;
    if (vJ.z > 0.0) {
      // A lasca: o miolo aceso e a cauda que se apaga.
      float corpo = (1.0 - abs(vP.y)) * (1.0 - smoothstep(-.1, 1.0, abs(vP.x)));
      float some = smoothstep(0.0, .06, vF) * (1.0 - smoothstep(.45, 1.0, vF));
      gl_FragColor = tinta(m, smoothstep(.1, .6, corpo) * some * vJ.w, .35 + corpo * 1.1 - vF * .3);
      return;
    }
    vec2 t = tecido(vP * (.62 + .25 * vF) + vJ.y, m, vJ.y);
    float volume = 1.0 - smoothstep(.1, 1.0, r + (.5 - t.x) * .38);
    // Some comido pelas beiras, não por transparência.
    float come = smoothstep(vF * 1.15 - .28, vF * 1.15 + .16, t.x * .8 + volume * .38);
    float some = smoothstep(0.0, .14, vF) * (1.0 - smoothstep(.72, 1.0, vF));
    gl_FragColor = tinta(m, volume * (.38 + .62 * t.x) * come * some * vJ.w, t.y * (1.12 - .55 * vF) + .22 * volume - .1);
  }
`;

export class Sopros {
  private readonly lote: Lote;
  private semente = 0.37;

  constructor(cena: THREE.Object3D, private readonly relogio: Relogio) {
    const material = materialMarcial(relogio, `uniform float uT;${VERTICE}`, FRAGMENTO);
    this.lote = new Lote(cena, 'sopros-do-guerreiro', new THREE.PlaneGeometry(1, 1), material, { lugar: 4, voo: 4, porte: 4, jeito: 4 }, LIMITE, 5);
  }

  /** Um acaso que anda sozinho (0 a 1). */
  acaso(): number {
    this.semente = (this.semente * 1.6180339 + 0.7548776) % 1;
    return this.semente;
  }

  soltar(s: Sopro): void {
    const nasce = this.relogio.uT.value + (s.esperaMs ?? 0) / 1000, vida = s.vidaMs / 1000, lasca = s.lasca ?? 0;
    this.lote.gravar(nasce + vida, [s.x, s.y, s.z, nasce, s.vx ?? 0, s.vy ?? 0, s.vz ?? 0, vida, s.de, s.ate, indiceDaMateria(s.materia), this.acaso(),
      lasca, s.alfa ?? 1, lasca > 0 ? -0.9 : JEITOS[s.materia].sobe, s.freio ?? 1.6]);
  }

  /** Um punhado de sopros em volta de um ponto, abrindo em todas as direções do chão. */
  rajada(x: number, y: number, z: number, materia: MateriaMarcial, n: number, forca: number, tamanho: number, vidaMs: number, alfa = 1): void {
    const giro = this.acaso() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = giro + (i / n) * 6.283 + (this.acaso() - 0.5) * 0.7, v = forca * (0.55 + 0.6 * this.acaso());
      this.soltar({ x, y: y + (this.acaso() - 0.4) * 0.25, z, vx: Math.cos(a) * v, vy: 0.25 * v * this.acaso(), vz: Math.sin(a) * v, materia, vidaMs: vidaMs * (0.7 + 0.5 * this.acaso()),
        de: tamanho * 0.5, ate: tamanho * (1.1 + 0.6 * this.acaso()), alfa, freio: 3.2 });
    }
  }

  /** As lascas acesas que saltam de um choque. */
  estilhacos(x: number, y: number, z: number, materia: MateriaMarcial, n: number, forca: number, rumo?: { x: number; y: number }): void {
    const meio = rumo ? Math.atan2(rumo.y, rumo.x) : 0, abre = rumo ? 1.5 : 6.283;
    for (let i = 0; i < n; i++) {
      const a = meio + (this.acaso() - 0.5) * abre, v = forca * (0.45 + 0.75 * this.acaso());
      this.soltar({ x, y, z, vx: Math.cos(a) * v, vy: forca * (0.25 + 0.55 * this.acaso()), vz: Math.sin(a) * v, materia, vidaMs: 260 + 300 * this.acaso(),
        de: 0.13, ate: 0.05, lasca: 2.6, freio: 1.1 });
    }
  }

  quadro(): void {
    this.lote.rodar(this.relogio.uT.value);
  }

  destruir(): void {
    this.lote.destruir();
  }
}
