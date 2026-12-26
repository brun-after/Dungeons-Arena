// O esqueleto das formas do Orango (26/12/2026, D-248): pivôs `f_*`, como os das outras feras, com braços e pernas de
// dois ossos. As poses dizem onde estão a bacia, as mãos e os pés; o cotovelo e o joelho se acham sozinhos (`alcancar`).
// Assim a mão que apoia o corpo de quatro fica de fato no chão, e o golpe se desenha pela mão, não pelo ombro.

import * as THREE from 'three';
import { ancaDoOrango, bracoDoOrango, antebracoDoOrango, cabecaDoOrango, canelaDoOrango, coxaDoOrango, folhaDaCapa, maoDoOrango, peDoOrango, troncoDoOrango } from './corpo';
import { MEDIDAS } from './medidas';
import { mantoDoOrango, tabardoDoOrango } from './roupas';
import { pivo } from '../../feras-vivas';

export type V3 = readonly [number, number, number];

/** A pose inteira. As mãos (o pulso) e os pés (o tornozelo) são pontos no espaço do corpo, com o chão em y = 0. */
export interface Pose {
  bacia: V3;
  giro: V3;
  tronco: V3;
  cabeca: V3;
  boca: number;
  /** [x < 0, x > 0]: o ponto e o giro de cada mão (0: os dedos para baixo; -π/2 em x: para a frente, a palma no chão). */
  maos: readonly [V3, V3];
  punhos: readonly [V3, V3];
  pes: readonly [V3, V3];
  solas: readonly [V3, V3];
  /** O quanto a barra da capa se ergue atrás. */
  capa: number;
  /** A escala de cada peça de aura (sem entrada: apagada) e o giro das que giram. */
  aura: Readonly<Record<string, number>>;
  giros: Readonly<Record<string, V3>>;
}

interface Membro { alto: THREE.Group; baixo: THREE.Group; ponta: THREE.Group; l1: number; l2: number }

const E = ['E', 'D'] as const;

export class Esqueleto {
  readonly grupo = new THREE.Group();
  readonly raiz = pivo('raiz', this.grupo);
  /** Tudo o que é corpo: a fumaça do corvo o encolhe inteiro. */
  readonly corpo = pivo('corpo', this.raiz);
  readonly bacia = pivo('bacia', this.corpo);
  readonly tronco = pivo('tronco', this.bacia, 0, 0.02, 0);
  readonly cabeca = pivo('cabeca', this.tronco, 0, MEDIDAS.tronco + 0.02, 0.05);
  readonly queixo = pivo('queixo', this.cabeca, 0, 0.07, 0.06);
  readonly barra: THREE.Group;
  readonly ponta: THREE.Group;
  readonly saia = pivo('saia', this.bacia, 0, 0.02, 0.17);
  readonly bracos: readonly [Membro, Membro];
  readonly pernas: readonly [Membro, Membro];
  readonly pecas = new Map<string, THREE.Group>();

  constructor() {
    ancaDoOrango(this.bacia);
    troncoDoOrango(this.tronco);
    mantoDoOrango(this.tronco);
    tabardoDoOrango(this.saia);
    cabecaDoOrango(this.cabeca, this.queixo);
    const h = MEDIDAS.tronco;
    // A capa em três folhas que se dobram: os ombros, as costas e a barra, que passa da anca.
    this.tronco.add(folhaDaCapa(h + 0.05, h - 0.17, 0, 0.25, 0.2, 0.3, -0.16, -0.245));
    this.barra = pivo('barra', this.tronco, 0, h - 0.17, -0.245);
    this.barra.add(folhaDaCapa(0, -0.29, 0.25, 0.58, 0.3, 0.34, 0, -0.015));
    this.ponta = pivo('barra2', this.barra, 0, -0.29, -0.015);
    this.ponta.add(folhaDaCapa(0, -0.37, 0.58, 1, 0.34, 0.36, 0, 0.01));
    const braco = (i: 0 | 1): Membro => {
      const lado = i ? 1 : -1;
      const m = this.membro(`braco${E[i]}`, this.tronco, lado * MEDIDAS.ombro, h - 0.02, MEDIDAS.braco, MEDIDAS.antebraco);
      bracoDoOrango(m.alto, lado);
      antebracoDoOrango(m.baixo);
      maoDoOrango(m.ponta, lado);
      return m;
    };
    const perna = (i: 0 | 1): Membro => {
      const lado = i ? 1 : -1;
      const m = this.membro(`perna${E[i]}`, this.bacia, lado * 0.128, -0.02, MEDIDAS.coxa, MEDIDAS.canela);
      coxaDoOrango(m.alto, lado);
      canelaDoOrango(m.baixo, lado);
      peDoOrango(m.ponta, lado);
      return m;
    };
    this.bracos = [braco(0), braco(1)];
    this.pernas = [perna(0), perna(1)];
  }

  private membro(nome: string, pai: THREE.Object3D, x: number, y: number, l1: number, l2: number): Membro {
    const alto = pivo(nome, pai, x, y, 0), baixo = pivo(`${nome}2`, alto, 0, -l1, 0);
    return { alto, baixo, ponta: pivo(`${nome}3`, baixo, 0, -l2, 0), l1, l2 };
  }

  /** Um pivô de aura preso em `pai`: a pose lhe dá a escala (e o giro) pelo nome. */
  peca(nome: string, pai: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
    const g = pivo(`aura_${nome}`, pai, x, y, z);
    this.pecas.set(nome, g);
    return g;
  }

  aplicar(p: Pose): void {
    this.bacia.position.set(...p.bacia);
    this.bacia.rotation.set(...p.giro);
    this.tronco.rotation.set(...p.tronco);
    this.cabeca.rotation.set(...p.cabeca);
    this.queixo.rotation.set(p.boca, 0, 0);
    // A capa e as tiras caem por seu peso: desfazem a inclinação do corpo, menos o que o vento ergue.
    const inclina = p.tronco[0] + p.giro[0];
    const cai = Math.max(0, Math.min(1.1, inclina)), ergue = Math.max(-0.1, Math.min(1.4, p.capa));
    this.barra.rotation.set(ergue * 0.35 + cai * 0.06, 0, 0);
    this.ponta.rotation.set(ergue * 0.75 - cai * 0.62, 0, 0);
    this.saia.rotation.set(-p.giro[0] - 0.25 * Math.max(0, p.tronco[0]), 0, 0);
    for (const [nome, g] of this.pecas) {
      g.scale.setScalar(Math.max(0.0001, p.aura[nome] ?? 0));
      g.rotation.set(...(p.giros[nome] ?? [0, 0, 0]));
    }
    this.grupo.updateMatrixWorld(true);
    for (const i of [0, 1] as const) {
      this.alcancar(this.bracos[i], p.maos[i], [i ? 0.75 : -0.75, 0.1, -1], p.punhos[i]);
      this.alcancar(this.pernas[i], p.pes[i], [i ? 0.35 : -0.35, 0, 1], p.solas[i]);
    }
  }

  /** Leva a ponta do membro até `alvo`, dobrando a junta do meio para o lado de `polo`; `giro` é o da mão no corpo. */
  private alcancar(m: Membro, alvo: V3, polo: V3, giro: V3): void {
    const pai = m.alto.parent as THREE.Object3D;
    const doCorpo = this.corpo.matrixWorld, paraOPai = new THREE.Matrix4().copy(pai.matrixWorld).invert().multiply(doCorpo);
    const d = new THREE.Vector3(...alvo).applyMatrix4(paraOPai).sub(m.alto.position);
    const L = Math.min(m.l1 + m.l2 - 0.002, Math.max(Math.abs(m.l1 - m.l2) + 0.03, d.length()));
    const rumo = d.normalize();
    const dobra = new THREE.Vector3(...polo).transformDirection(paraOPai);
    dobra.addScaledVector(rumo, -dobra.dot(rumo)).normalize();
    const c = (m.l1 * m.l1 + L * L - m.l2 * m.l2) / (2 * m.l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c));
    const de = rumo.clone().multiplyScalar(c).addScaledVector(dobra, s);
    const ate = rumo.clone().multiplyScalar(L).addScaledVector(de, -m.l1).normalize();
    // O osso de cima corre em -y; o eixo x é o da dobradiça, então o de baixo só gira em x.
    const x = new THREE.Vector3().crossVectors(rumo, dobra).normalize();
    const y = de.clone().negate(), z = new THREE.Vector3().crossVectors(x, y);
    m.alto.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    m.baixo.rotation.set(Math.atan2(-ate.dot(z), ate.dot(de)), 0, 0);
    const q = pai.getWorldQuaternion(new THREE.Quaternion()).multiply(m.alto.quaternion).multiply(m.baixo.quaternion).invert();
    m.ponta.quaternion.copy(q.multiply(this.corpo.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro))));
  }
}
