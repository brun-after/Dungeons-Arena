// Os cortes, as espirais e as cristas de choque do Guerreiro (26/12/2026, D-254): uma lâmina de matéria curva, com fio na
// beira de fora e cauda que se rasga. Deitada em volta dele, de pé na frente ou fechada em anel, é sempre a mesma peça: o
// que muda são o plano, os raios e as alturas da cauda à ponta.

import * as THREE from 'three';
import { Lote } from './lote';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const LIMITE = 128;
const PASSOS = 56;

export interface Arco {
  /** O centro, no mundo. */
  x: number; y: number; z: number;
  materia: MateriaMarcial;
  semente: number;
  /** Onde a cauda começa e quanto o arco anda até a ponta (radianos, com sinal). */
  de: number; abre: number;
  raioCauda: number; raioPonta: number;
  /** A espessura no meio e quanto a beira de fora sobe (a lâmina em concha) ou, no anel, a altura da crista. */
  largura: number; ergue: number;
  altoCauda?: number; altoPonta?: number;
  alfa: number;
  /** 0: acabou de nascer; 1: desfeito. */
  fase: number;
  /** A crista de um choque: fechada em volta, ou só o trecho do arco (some nas pontas). */
  anel?: boolean | 'trecho';
  calor?: number;
  /** O plano, quando não é o do chão. */
  eixoA?: THREE.Vector3; eixoB?: THREE.Vector3;
}

const VERTICE = `
  attribute vec4 centro, planoA, planoB, volta, porte, estado;
  varying vec4 vP;
  varying vec4 vE;
  varying float vTrecho;
  void main() {
    vTrecho = step(1.5, estado.y);
    float u = uv.x, v = uv.y, anel = min(1.0, estado.y), a = volta.x + volta.y * u;
    vec3 A = planoA.xyz, B = planoB.xyz, C = cross(B, A);
    // A lâmina é fina na cauda, cheia perto da ponta e fecha em bico.
    float corpo = mix(pow(u, .7) * pow(max(0.0, 1.0 - pow(u, 7.0)), .6), 1.0, anel);
    float dente = anel * (.18 * sin(a * 7.0 + planoB.w * 40.0) + .12 * sin(a * 17.0 - planoB.w * 23.0));
    float r = mix(volta.z, volta.w, u) + porte.x * corpo * (v - .72) + anel * porte.y * v * .35;
    float h = mix(porte.z, porte.w, u) + porte.y * mix(v, v * (1.0 + dente), anel) * mix(corpo, 1.0, anel);
    vP = vec4(mix(u, -1.0 - u, anel), v, estado.z, a);
    vE = vec4(planoA.w, planoB.w, estado.x, centro.w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(centro.xyz + (A * cos(a) + B * sin(a)) * r + C * h, 1.0);
  }
`;

const FRAGMENTO = `
  varying vec4 vP;
  varying vec4 vE;
  varying float vTrecho;
  ${MATERIA}
  void main() {
    int m = int(vE.x + .5);
    float f = vE.z, v = vP.y, s = vE.y;
    if (vP.x < 0.0) {
      // A crista: densa no pé, em línguas no alto.
      vec2 q = vec2(cos(vP.w), sin(vP.w)) * 2.3;
      vec2 t = tecido(vec2(q.x + q.y * .6, v * 1.25 + q.y - f * 1.4), m, s);
      float lingua = 1.0 - smoothstep(.15, .95, v + (.5 - t.x) * .75 + f * .5);
      float pe = smoothstep(0.0, .1, v);
      float u = -1.0 - vP.x;
      float quanto = mix(1.0, smoothstep(0.0, .38, u) * (1.0 - smoothstep(.62, 1.0, u)), vTrecho) * lingua * pe * (.35 + .65 * t.x) * (1.0 - smoothstep(.55, 1.0, f));
      gl_FragColor = tinta(m, quanto * vE.w, t.y * vP.z + .35 * (1.0 - v) * (1.0 - f));
      return;
    }
    float u = vP.x;
    vec2 t = tecido(vec2(v * 1.15, u * 2.6 - f * 1.5), m, s);
    // O fio: aceso na beira de fora, mais perto da ponta. Atrás dele, a matéria arrancada.
    float fio = smoothstep(.5, .84, v) * (1.0 - smoothstep(.93, 1.0, v));
    float dentro = smoothstep(0.0, .5, v) * (1.0 - smoothstep(.9, 1.0, v));
    float rasga = smoothstep(.62 - u * .95 + f * .9, 1.02 - u * .8 + f * .9, t.x * .75 + .38);
    float quanto = max(fio * smoothstep(.12, .7, u) * (1.0 - smoothstep(.35, .85, f)), dentro * rasga * (.3 + .7 * t.x));
    quanto *= smoothstep(0.0, .1, u) * (1.0 - smoothstep(.7, 1.0, f));
    gl_FragColor = tinta(m, quanto * vE.w, max(t.y * vP.z * (.55 + .5 * u), fio * fio * (1.1 - f * .6)));
  }
`;

export class Arcos {
  private readonly lote: Lote;

  constructor(cena: THREE.Object3D, relogio: Relogio) {
    this.lote = new Lote(cena, 'cortes-do-guerreiro', new THREE.PlaneGeometry(1, 1, PASSOS, 5), materialMarcial(relogio, VERTICE, FRAGMENTO),
      { centro: 4, planoA: 4, planoB: 4, volta: 4, porte: 4, estado: 4 }, LIMITE, 6);
  }

  por(a: Arco): void {
    if (a.alfa <= 0.01 || a.fase >= 1) return;
    const A = a.eixoA, B = a.eixoB;
    this.lote.juntar(a.x, a.y, a.z, a.alfa, A?.x ?? 1, A?.y ?? 0, A?.z ?? 0, indiceDaMateria(a.materia), B?.x ?? 0, B?.y ?? 0, B?.z ?? 1, a.semente,
      a.de, a.abre, a.raioCauda, a.raioPonta, a.largura, a.ergue, a.altoCauda ?? 0, a.altoPonta ?? 0, Math.max(0, a.fase), a.anel === 'trecho' ? 2 : a.anel ? 1 : 0, a.calor ?? 1, 0);
  }

  /** A crista de choque que corre pelo chão, em volta de (x, z). */
  crista(x: number, y: number, z: number, raio: number, altura: number, materia: MateriaMarcial, alfa: number, fase: number, semente: number): void {
    this.por({ x, y, z, materia, semente, de: 0, abre: Math.PI * 2, raioCauda: raio, raioPonta: raio, largura: 0.12, ergue: altura, alfa, fase, anel: true });
  }

  quadro(): void {
    this.lote.terminar();
  }

  destruir(): void {
    this.lote.destruir();
  }
}
