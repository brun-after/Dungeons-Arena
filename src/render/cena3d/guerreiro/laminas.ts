// A lâmina tomada pelo elemento (26/12/2026, D-254): a própria peça que está na mão, coberta por uma pele de matéria que
// corre do cabo para a ponta. A mesma pele faz a espada suspensa do Decreto de Morte, que não tem ferro por dentro.

import * as THREE from 'three';
import { ARMAS_3D, Kit } from '../../vivos/armas3d';
import { pecaInteira } from '../aura-da-arma3d';
import { laminaDe } from '../rastro-da-lamina';
import { Lote } from './lote';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const NO_LOTE = 24;
/** A espada do Decreto é de carrasco: a folha (de pé no eixo y da peça) bem mais larga que a da mão. */
const LARGA = 1.9;

const VERTICE = `
  attribute vec4 linhaA, linhaB, linhaC, daBase, daPonta, estado;
  varying vec3 vN;
  varying vec3 vL;
  varying vec4 vE;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 mundo = vec3(dot(linhaA, p), dot(linhaB, p), dot(linhaC, p));
    vec3 n = normalize(vec3(dot(linhaA.xyz, normal), dot(linhaB.xyz, normal), dot(linhaC.xyz, normal)));
    vec3 eixo = daPonta.xyz - daBase.xyz;
    float e = dot(position - daBase.xyz, eixo) / max(1e-6, dot(eixo, eixo));
    mundo += n * daBase.w * (.55 + .45 * smoothstep(-.1, .6, e));
    vN = normalize(normalMatrix * n);
    vL = vec3(e, dot(position, normalize(cross(eixo, vec3(.31, .2, .93)))) / max(1e-4, length(eixo)), length(position - daBase.xyz - eixo * e) / max(1e-4, length(eixo)));
    vE = vec4(estado.x, estado.y, estado.z, estado.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(mundo, 1.0);
  }
`;

const FRAGMENTO = `
  varying vec3 vN;
  varying vec3 vL;
  varying vec4 vE;
  ${MATERIA}
  void main() {
    int m = int(vE.x + .5);
    float inteira = vE.w;
    float onde = mix(smoothstep(-.12, .12, vL.x), 1.0, inteira);
    vec2 t = tecido(vec2(vL.y * 5.0 + vL.z * 3.0, vL.x * 2.4), m, vE.z);
    float rasante = pow(1.0 - min(1.0, abs(normalize(vN).z)), 1.5);
    float ponta = smoothstep(.2, 1.05, vL.x);
    float quanto = (.4 + .6 * t.x + .5 * rasante + .22 * ponta) * onde;
    gl_FragColor = tinta(m, quanto * mix(1.0, .82, inteira), t.y * .75 + rasante * .62 + ponta * .26) * vE.y;
  }
`;

export interface LaminaNoMundo { base: THREE.Vector3; ponta: THREE.Vector3 }

export class Laminas {
  private readonly lotes = new Map<string, Lote | null>();
  private readonly preparo: Lote;
  private readonly espada = new THREE.Object3D();
  private readonly saida: LaminaNoMundo = { base: new THREE.Vector3(), ponta: new THREE.Vector3() };

  constructor(private readonly cena: THREE.Object3D, private readonly relogio: Relogio) {
    const kit = new Kit(0, 0x9a9a9a);
    ARMAS_3D.espada?.(kit);
    this.espada.add(kit.g);
    // A espada do Decreto já existe ao entrar: o programa dela é o de todas.
    this.preparo = this.lote('decreto', this.espada) ?? new Lote(cena, 'lamina-tomada', new THREE.PlaneGeometry(), materialMarcial(this.relogio, VERTICE, FRAGMENTO), {}, 1, 5);
  }

  private lote(chave: string, arma: THREE.Object3D): Lote | null {
    const pronto = this.lotes.get(chave);
    if (pronto !== undefined) return pronto;
    const g = pecaInteira(arma);
    const lote = g && new Lote(this.cena, 'lamina-tomada', g, materialMarcial(this.relogio, VERTICE, FRAGMENTO), { linhaA: 4, linhaB: 4, linhaC: 4, daBase: 4, daPonta: 4, estado: 4 }, NO_LOTE, 5);
    this.lotes.set(chave, lote);
    return lote;
  }

  private por(lote: Lote, arma: THREE.Object3D, matriz: THREE.Matrix4, materia: MateriaMarcial, alfa: number, semente: number, folga: number, inteira: boolean): boolean {
    const l = laminaDe(arma);
    if (!l) return false;
    const e = matriz.elements as readonly number[], n = (i: number) => e[i] ?? 0;
    lote.juntar(n(0), n(4), n(8), n(12), n(1), n(5), n(9), n(13), n(2), n(6), n(10), n(14), l.base.x, l.base.y, l.base.z, folga,
      l.ponta.x, l.ponta.y, l.ponta.z, 0, indiceDaMateria(materia), alfa, semente, Number(inteira));
    return true;
  }

  /** Cobre a arma da mão; devolve o fio dela no mundo, para o que se solta nascer nele. */
  cobrir(chave: string, arma: THREE.Object3D, materia: MateriaMarcial, alfa: number, semente: number): LaminaNoMundo | null {
    arma.updateWorldMatrix(true, false);
    const lote = this.lote(chave, arma), l = laminaDe(arma);
    if (!lote || !l || !this.por(lote, arma, arma.matrixWorld, materia, alfa, semente, 0.034, false)) return null;
    this.saida.base.copy(l.base).applyMatrix4(arma.matrixWorld);
    this.saida.ponta.copy(l.ponta).applyMatrix4(arma.matrixWorld);
    return this.saida;
  }

  /** A espada que pende sobre o condenado: a ponta em (x, y, z), para baixo, com `tamanho` células. */
  suspender(x: number, y: number, z: number, giro: number, tamanho: number, materia: MateriaMarcial, alfa: number, semente: number): void {
    const l = laminaDe(this.espada);
    if (!l) return;
    const eixo = l.ponta.clone().sub(l.base), comprimento = Math.max(0.01, eixo.length()) / 0.72;
    const vira = new THREE.Quaternion().setFromUnitVectors(eixo.normalize(), new THREE.Vector3(0, -1, 0));
    vira.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro));
    const k = tamanho / comprimento, ponta = l.ponta.clone().multiply(new THREE.Vector3(k * LARGA, k, k * LARGA)).applyQuaternion(vira);
    this.por(this.preparo, this.espada, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).sub(ponta), vira, new THREE.Vector3(k * LARGA, k, k * LARGA)), materia, alfa, semente, 0.012, true);
  }

  quadro(): void {
    for (const l of this.lotes.values()) l?.terminar();
  }

  destruir(): void {
    for (const l of this.lotes.values()) l?.destruir();
    this.lotes.clear();
  }
}
