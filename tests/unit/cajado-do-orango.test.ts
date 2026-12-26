// O manejo do cajado do Orango em humano (26/12/2026, D-248): o gesto muda com a arma equipada, o golpe não dá saltos no
// tempo e as mãos chegam ao cajado.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AparenciaEquipada } from '../../src/entities/aparencia-equipada';
import type { PedidoVivo } from '../../src/render/vivos/classes-vivas';
import { golpearComCajado, repousarCajado, type CajadoEmPe } from '../../src/render/vivos/druida/orango/golpe-do-cajado';
import { instanteDoCajado, manejoDoCajado, pesoDoCajado, poseNoInstante, POSES_DO_CAJADO, type Manejo } from '../../src/render/vivos/druida/orango/manejo';
import { pedidoVivo } from '../../src/render/vivos/pedido-vivo';
import type { EstadoPersonagem } from '../../src/render/quadros-personagem';

type Golpe = NonNullable<PedidoVivo['golpe']>;
const golpe = (o: Partial<Golpe> = {}): Golpe => ({ preparo: null, desdeMs: null, comPreparo: true, variacao: 0, conjuraMs: 500, ...o });
const MANEJOS = Object.keys(POSES_DO_CAJADO) as Manejo[];

describe('o gesto do cajado pela arma', () => {
  it.each([
    ['espada', 'golpeCorte', 'basico_espada', 'varrer'], ['machado', 'golpePesado', 'basico_machado', 'malhar'], ['lanca', 'golpeEstocada', 'basico_lanca', 'estocar'],
    ['arco', 'golpeDisparo', 'basico_arco', 'lancar'], ['adaga', 'golpeArremesso', 'basico_adaga', 'lancar'],
    ['tomo', 'golpe', 'basico_tomo', 'conjurar'], ['cajado', 'conjurar', 'basico_cajado', 'fincar'], ['foice', 'golpeCorte', 'basico_foice', 'fincar'],
  ] as [string, EstadoPersonagem, string, Manejo][])('%s: %s vira %s', (arma, estado, habilidade, manejo) => {
    expect(manejoDoCajado(estado, arma, golpe({ habilidade }))).toBe(manejo);
  });

  it('o básico da outra mão segue a arma dela, e a skill de magia só muda com o cajado', () => {
    expect(manejoDoCajado('golpeDisparo', 'espada', golpe({ habilidade: 'basico_arco' }))).toBe('lancar');
    expect(manejoDoCajado('conjurar', 'garras', golpe({ habilidade: 'uma_magia' }))).toBe('conjurar');
    expect(manejoDoCajado('conjurar', 'cajado', golpe({ habilidade: 'uma_magia' }))).toBe('fincar');
  });

  it('de perto, alterna o lado; fora do golpe, não há manejo', () => {
    expect(manejoDoCajado('golpeCorte', 'garras', golpe({ variacao: 1 }))).toBe('revidar');
    for (const estado of ['parado', 'andar', 'correr', 'montar', 'morte'] as const) expect(manejoDoCajado(estado, 'espada', golpe())).toBeNull();
  });

  it('só o Orango em humano leva o manejo', () => {
    const arco = { arma: 'arco' } as AparenciaEquipada;
    const pedido = (modelo: string) => pedidoVivo('a', modelo, arco, null, 'golpeDisparo', 0, 0.5, 0, golpe({ desdeMs: 10 }));
    expect(pedido('skin:aventureiro-orango').manejo).toBe('lancar');
    for (const modelo of ['skin:aventureiro-magico', 'forma:urso:orango']) expect(pedido(modelo).manejo ?? null).toBeNull();
  });
});

describe('o tempo do golpe do cajado', () => {
  it('vai da guarda à guarda sem saltos, e o impacto cai no lançamento', () => {
    for (const comPreparo of [true, false]) {
      const instantes: number[] = [];
      if (comPreparo) for (let t = 0; t <= 1; t += 0.02) instantes.push(instanteDoCajado({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ preparo: t }) }));
      for (let ms = 0; ms <= 1500; ms += 8) instantes.push(instanteDoCajado({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ desdeMs: ms, comPreparo }) }));
      expect(instantes[0]).toBeCloseTo(0);
      expect(instantes.at(-1)).toBeCloseTo(4);
      for (let i = 1; i < instantes.length; i++) {
        const passo = (instantes[i] ?? 0) - (instantes[i - 1] ?? 0);
        expect(passo).toBeGreaterThanOrEqual(-1e-6);
        expect(passo).toBeLessThan(0.2);
      }
    }
    expect(instanteDoCajado({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ desdeMs: 0 }) })).toBeCloseTo(2);
    expect([pesoDoCajado(0), pesoDoCajado(2), pesoDoCajado(4)]).toEqual([0, 1, 0]);
  });

  it('segura no impacto enquanto a magia vive', () => {
    expect(instanteDoCajado({ estado: 'conjurar', fracao: 0, golpe: golpe() })).toBe(2);
  });

  it.each(MANEJOS)('%s: a pose é contínua e o cajado aponta sempre para algum lugar', (m) => {
    let antes = poseNoInstante(m, 0);
    for (let k = 0.02; k <= 4; k += 0.02) {
      const p = poseNoInstante(m, k);
      expect(Math.hypot(...p.eixo)).toBeCloseTo(1);
      expect(Math.hypot(...p.mao.map((x, i) => x - (antes.mao[i] ?? 0)))).toBeLessThan(0.05);
      antes = p;
    }
  });
});

/** Um esqueleto de gente com as medidas do Orango, em T, de frente para +z. */
function boneco(): { raiz: THREE.Object3D; esqueleto: THREE.Skeleton; emPe: CajadoEmPe[] } {
  const raiz = new THREE.Object3D(), ossos: THREE.Bone[] = [];
  const osso = (nome: string, pai: THREE.Object3D, x: number, y: number, z = 0) => {
    const b = new THREE.Bone();
    b.name = nome;
    b.position.set(x, y, z);
    pai.add(b);
    ossos.push(b);
    return b;
  };
  const bacia = osso('pelvis', osso('root', raiz, 0, 0), 0, 0.42);
  const peito = osso('spine_03', osso('spine_02', osso('spine_01', bacia, 0, 0.12), 0, 0.12), 0, 0.14);
  osso('Head', osso('neck_01', peito, 0, 0.16), 0, 0.08);
  for (const [s, l] of [['r', -1], ['l', 1]] as const) {
    osso(`hand_${s}`, osso(`lowerarm_${s}`, osso(`upperarm_${s}`, peito, l * 0.19, 0.08), l * 0.287, 0), l * 0.286, 0);
    osso(`foot_${s}`, osso(`calf_${s}`, osso(`thigh_${s}`, bacia, l * 0.08, 0), 0, -0.19, 0.01), 0, -0.18, -0.01);
  }
  raiz.scale.setScalar(0.8559);
  for (const b of ossos) b.position.divideScalar(0.8559);
  raiz.updateMatrixWorld(true);
  const g = new THREE.Group();
  raiz.getObjectByName('hand_r')?.add(g);
  return { raiz, esqueleto: new THREE.Skeleton(ossos), emPe: [{ g, giro: new THREE.Quaternion() }] };
}
const pedido = (manejo: Manejo, k: number): PedidoVivo => ({ id: 'a', modelo: 'skin:aventureiro-orango', pecas: {}, arma: null, secundaria: null, estado: 'golpe', tempoMs: 0, fracao: k / 4, angulo: 0, manejo });
const onde = (a: ReturnType<typeof boneco>, nome: string) => a.esqueleto.getBoneByName(nome)?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(NaN);

describe('o corpo no golpe do cajado', () => {
  it.each(MANEJOS)('%s: no impacto, a direita está no cajado, a esquerda também quando segura, e os pés no chão', (m) => {
    const a = boneco(), chao = onde(a, 'foot_r').y, p = poseNoInstante(m, 2);
    golpearComCajado(a, pedido(m, 2), false);
    const mao = new THREE.Vector3(...p.mao), eixo = new THREE.Vector3(...p.eixo);
    expect(onde(a, 'hand_r').distanceTo(mao)).toBeLessThan(0.07);
    if (p.apoio > 0.99) expect(onde(a, 'hand_l').distanceTo(mao.clone().addScaledVector(eixo, p.naVara))).toBeLessThan(0.1);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(a.emPe[0]?.golpe ?? new THREE.Quaternion()).angleTo(eixo)).toBeLessThan(0.02);
    for (const s of ['r', 'l']) expect(Math.abs(onde(a, `foot_${s}`).y - chao)).toBeLessThan(0.03);
  });

  it('na guarda, nada se mexe; depois do golpe, o cajado volta à mão', () => {
    const a = boneco(), antes = a.esqueleto.bones.map((b) => b.quaternion.clone());
    golpearComCajado(a, pedido('malhar', 0), false);
    for (const [i, b] of a.esqueleto.bones.entries()) expect(b.quaternion.angleTo(antes[i] ?? new THREE.Quaternion())).toBeLessThan(1e-4);
    golpearComCajado(a, pedido('malhar', 2), false);
    repousarCajado(a);
    expect(a.emPe[0]?.golpe).toBeNull();
    expect(a.emPe[0]?.g.position.length()).toBe(0);
  });
});
