// Os escudos espectrais do Guerreiro (26/12/2026, D-254): a placa heráldica curva, com o aro batido, os cravos, o vinco do
// meio e o losango da classe, feita de matéria do elemento. De perto dele, em órbita, na frente do avanço ou fincada no chão, é a
// mesma peça. A face que olha para longe da câmera mostra o avesso, mais escuro; o corpo e o cenário a cobrem.

import * as THREE from 'three';
import { Lote } from './lote';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const LIMITE = 160;

export interface Escudo {
  /** O centro da placa, no mundo. */
  x: number; y: number; z: number;
  /** Para onde a face olha (radianos, no chão). */
  rumo: number;
  largura: number; altura: number;
  materia: MateriaMarcial;
  alfa: number;
  semente: number;
  /** Quanto se deita para trás (radianos) e quanto se curva em volta do dono. */
  deita?: number; curva?: number;
  /** De 0 a 1: a placa se forma de baixo para cima. */
  formado?: number;
  /** O clarão de quem acabou de aparar (0 a 1). */
  clarao?: number;
}

const VERTICE = `
  attribute vec4 centro, porte, estado, forma;
  varying vec2 vP;
  varying vec4 vE;
  varying vec4 vF;
  void main() {
    vec2 p = uv * 2.0 - 1.0;
    float c = forma.x, a = p.x * c, meia = porte.x * .5;
    vec3 l = vec3(sin(a) / c * meia, p.y * porte.y * .5, (cos(a) - 1.0) / c * meia);
    // O bojo: a placa salta no meio.
    l.z += meia * .22 * (1.0 - p.x * p.x) * (1.0 - .5 * p.y * p.y);
    float d = porte.w;
    l.yz = vec2(l.y * cos(d) - l.z * sin(d), l.y * sin(d) + l.z * cos(d));
    vec3 fora = vec3(cos(porte.z), 0.0, sin(porte.z)), lado = vec3(-fora.z, 0.0, fora.x);
    vP = p;
    vE = estado;
    vec3 n = normalize(fora * cos(a) + lado * sin(a));
    vF = vec4(forma.y, forma.z, centro.w, dot(n, normalize((inverse(viewMatrix) * vec4(0.0, 0.0, 1.0, 0.0)).xyz)));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(centro.xyz + lado * l.x + vec3(0.0, l.y, 0.0) + fora * l.z, 1.0);
  }
`;

const FRAGMENTO = `
  varying vec2 vP;
  varying vec4 vE;
  varying vec4 vF;
  ${MATERIA}
  // A distância até a beira do escudo (positiva dentro): o alto em dois arcos, os lados retos e o bico embaixo.
  float beira(vec2 p) {
    float t = clamp((.12 - p.y) / 1.08, 0.0, 1.0);
    float meia = .86 * pow(cos(t * 1.5708), .72);
    float topo = .84 + .09 * abs(p.x) + .05 * cos(p.x * 6.2832) - p.y;
    return min((meia - abs(p.x)) * .82, topo);
  }
  void main() {
    float d = beira(vP);
    if (d < 0.0) discard;
    int m = int(vE.x + .5);
    float s = vE.y, formado = vF.x, clarao = vF.y;
    vec2 t = tecido(vec2(vP.x * .8, vP.y * .7), m, s);
    float sobe = formado * 2.5 - 1.2 - vP.y + (t.x - .5) * .5;
    if (sobe < 0.0) discard;
    float brasa = 1.0 - smoothstep(0.0, .16, sobe);
    // O relevo do ferro batido: o aro cheio, os cravos, o vinco do meio e o losango da classe, lapidado.
    vec2 c = vec2(abs(vP.x), vP.y);
    float aro = smoothstep(0.0, .07, d) * (1.0 - smoothstep(.13, .19, d));
    float cravos = 0.0;
    for (int i = 0; i < 3; i++) cravos = max(cravos, 1.0 - smoothstep(.0, .085, length(c - vec2(.6 - float(i * i) * .09, .58 - float(i) * .56))));
    float los = c.x * 1.3 + abs(vP.y - .06), losango = max(0.0, 1.0 - los / .4), moldura = 1.0 - smoothstep(.0, .07, abs(los - .47));
    float vinco = max(0.0, 1.0 - c.x / .3) * .35;
    float h = max(max(aro, cravos), max(losango * .9 + vinco, moldura * .5)) + t.x * .12;
    vec2 passo = vec2(length(dFdx(vP)), length(dFdy(vP)));
    vec3 n = normalize(vec3(-dFdx(h) / max(1e-4, passo.x) * .16, -dFdy(h) / max(1e-4, passo.y) * .16, 1.0));
    float luz = max(0.0, dot(n, normalize(vec3(-.5, .72, .55)))), fio = pow(luz, 7.0);
    float rasante = pow(1.0 - min(1.0, abs(vF.w)), 2.0), avesso = gl_FrontFacing ? 1.0 : .8;
    // A placa é cheia de matéria: mais densa no aro, e o miolo deixa passar um pouco do que está atrás.
    float quanto = mix(.56 + .26 * t.x, .97, max(aro, max(losango, cravos))) + rasante * .2 + brasa * .6 + clarao * .25;
    quanto *= smoothstep(0.0, .035, d);
    float quente = .1 + .34 * t.y + luz * .3 + fio * .5 * (.35 + max(aro, losango)) + rasante * .18 + brasa * .6 + clarao * (.3 + .4 * (1.0 - smoothstep(0.0, .6, length(vP))));
    gl_FragColor = tinta(m, quanto, quente) * vF.z * avesso;
  }
`;

export class Escudos {
  private readonly lote: Lote;

  constructor(cena: THREE.Object3D, relogio: Relogio) {
    this.lote = new Lote(cena, 'escudos-do-guerreiro', new THREE.PlaneGeometry(1, 1, 12, 8), materialMarcial(relogio, VERTICE, FRAGMENTO),
      { centro: 4, porte: 4, estado: 4, forma: 4 }, LIMITE, 5);
  }

  por(e: Escudo): void {
    if (e.alfa <= 0.01) return;
    this.lote.juntar(e.x, e.y, e.z, e.alfa, e.largura, e.altura, e.rumo, e.deita ?? 0, indiceDaMateria(e.materia), e.semente, 0, 0,
      Math.max(0.05, e.curva ?? 0.7), e.formado ?? 1, e.clarao ?? 0, 0);
  }

  quadro(): void {
    this.lote.terminar();
  }

  destruir(): void {
    this.lote.destruir();
  }
}
