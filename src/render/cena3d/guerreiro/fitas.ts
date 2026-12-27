// O rastro que sai do corpo e fica no ar (26/12/2026, D-254): cada osso do Guerreiro puxa uma fita de matéria; a fita nasce
// presa a ele, fica parada na altura em que nasceu, se retorce, abre e se desfaz sozinha. Uma malha só para todos: cada cópia é
// o trecho entre duas passadas, e o shader cuida do que acontece depois. O chão não entra nesta conta.

import * as THREE from 'three';
import { direcaoDaCamera } from '../escala';
import { Lote } from './lote';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const LIMITE = 7168;
/** Entre duas passadas da fita (células) e o salto que a parte (o piscar, a troca de lugar). */
const PASSO = 0.13;
const SALTO = 1.3;

const VERTICE = `
  attribute vec4 pontoA, pontoB, ladoA, ladoB, feitio;
  attribute vec2 trama;
  varying vec3 vP;
  varying vec3 vM;
  varying vec2 vR;
  void main() {
    float v = uv.y, x = uv.x * 2.0 - 1.0;
    vec3 p = mix(pontoA.xyz, pontoB.xyz, v), lado = mix(ladoA.xyz, ladoB.xyz, v);
    float dist = mix(ladoA.w, ladoB.w, v), idade = uT - mix(pontoA.w, pontoB.w, v), f = clamp(idade / feitio.w, 0.0, 1.0);
    float s = feitio.z * 31.0, solta = 1.0 - exp(-idade * 1.4);
    // Presa ao corpo no começo; depois o ar a torce e abre.
    p.y += solta * (.10 * sin(dist * 2.3 + s + uT * .7) + .05 * sin(dist * 5.1 - uT * 1.1 + s)) + .055 * idade;
    vec3 lateral = vec3(lado.z, 0.0, -lado.x);
    p += solta * .075 * sin(dist * 3.4 + s * 1.7 - uT * .9) * lateral;
    float largura = feitio.y * mix(.55, 1.0, smoothstep(0.0, .12, f)) * (1.0 + 1.25 * solta * f + .35 * sin(dist * 1.7 + s));
    vP = vec3(x, dist, f);
    vM = vec3(feitio.x, feitio.z, idade);
    vR = trama;
    gl_Position = idade > feitio.w ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(p + lado * x * largura, 1.0);
  }
`;

const FRAGMENTO = `
  varying vec3 vP;
  varying vec3 vM;
  varying vec2 vR;
  ${MATERIA}
  void main() {
    int m = int(vM.x + .5);
    float f = vP.z, beira = 1.0 - vP.x * vP.x;
    vec2 t = tecido(vec2(vP.x * .72, vP.y * .85 + vM.y * 9.0), m, vM.y);
    // Inteira ao sair do corpo, em farrapos depois, e comida até sumir.
    // A rala (vR.y) já nasce com vãos entre os fios.
    float vao = vR.y * .46 * (1.0 - .5 * f);
    float farrapo = smoothstep(-.12 + f * .82 + vao, .22 + f * .86 + vao, t.x * .72 + beira * .34);
    float forca = mix(1.0, .74, smoothstep(0.0, .25, f)) * (1.0 - smoothstep(.8, 1.0, f));
    float nasce = smoothstep(0.0, .05, vM.z);
    float quente = t.y * mix(1.02, .72, smoothstep(0.0, .5, f)) + .08 * beira * (1.0 - f);
    gl_FragColor = tinta(m, smoothstep(0.0, .5, beira) * (.3 + .7 * t.x) * farrapo * forca * nasce * vR.x, quente);
  }
`;

interface Fio {
  /** A última passada, o lado dela, o comprimento até aqui e a vaga do trecho que segue preso ao corpo. */
  p: THREE.Vector3;
  t: number;
  lado: THREE.Vector3;
  dist: number;
  vaga: number | null;
}

export class Fitas {
  private readonly lote: Lote;
  private readonly fios = new Map<string, Fio>();
  private readonly camera: THREE.Vector3;
  private readonly tangente = new THREE.Vector3();
  private readonly lado = new THREE.Vector3();

  constructor(cena: THREE.Object3D, private readonly relogio: Relogio) {
    const c = direcaoDaCamera();
    this.camera = new THREE.Vector3(c.x, c.y, c.z);
    this.lote = new Lote(cena, 'fitas-do-guerreiro', new THREE.PlaneGeometry(1, 1), materialMarcial(relogio, `uniform float uT;${VERTICE}`, FRAGMENTO),
      { pontoA: 4, pontoB: 4, ladoA: 4, ladoB: 4, feitio: 4, trama: 2 }, LIMITE, 4);
  }

  /** O osso passou por `p`: a fita `chave` segue até ele. `alfa`: a opacidade; `rala`: quanto o tecido dela tem de vão (0 a 1). */
  puxar(chave: string, p: THREE.Vector3, materia: MateriaMarcial, largura: number, vidaMs: number, semente: number, alfa = 1, rala = 0): void {
    const agora = this.relogio.uT.value, fio = this.fios.get(chave);
    if (!fio || fio.p.distanceTo(p) > SALTO || agora - fio.t > 0.6) {
      this.fios.set(chave, { p: p.clone(), t: agora, lado: new THREE.Vector3(0, 1, 0), dist: semente * 7, vaga: null });
      return;
    }
    const d = fio.p.distanceTo(p);
    if (d < 0.012) return;
    this.tangente.subVectors(p, fio.p);
    this.lado.crossVectors(this.tangente, this.camera);
    if (this.lado.lengthSq() < 1e-6) this.lado.copy(fio.lado);
    else this.lado.normalize();
    if (fio.vaga === null) fio.lado.copy(this.lado);
    const vida = vidaMs / 1000, a = fio.p, l = fio.lado, k = this.lado;
    fio.vaga = this.lote.gravar(agora + vida, [a.x, a.y, a.z, fio.t, p.x, p.y, p.z, agora, l.x, l.y, l.z, fio.dist, k.x, k.y, k.z, fio.dist + d,
      indiceDaMateria(materia), largura, semente, vida, alfa, rala], fio.vaga ?? undefined);
    if (d < PASSO) return;
    // A passada fecha: o próximo trecho começa aqui, com o mesmo lado, sem emenda. A vaga nova não apaga o lado.
    fio.p.copy(p);
    fio.t = agora;
    fio.lado.copy(k);
    fio.dist += d;
    fio.vaga = this.lote.reservar();
  }

  /** O corpo largou a fita: o que já está no ar continua. */
  largar(prefixo: string): void {
    for (const chave of this.fios.keys()) if (chave.startsWith(prefixo)) this.fios.delete(chave);
  }

  quadro(): void {
    this.lote.rodar(this.relogio.uT.value);
  }

  destruir(): void {
    this.lote.destruir();
    this.fios.clear();
  }
}
