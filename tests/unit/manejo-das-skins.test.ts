// O manejo da arma das skins (26/12/2026, D-248 e D-252): o gesto muda com a arma equipada, o golpe não dá saltos no
// tempo, as mãos chegam à arma e cada skin tem o jeito dela.

import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AparenciaEquipada } from '../../src/entities/aparencia-equipada';
import type { PedidoVivo } from '../../src/render/vivos/classes-vivas';
import { animarEmpunhadura } from '../../src/render/vivos/gesto-da-arma';
import { golpearComArma, repousarArma, type ArmaEmPe } from '../../src/render/vivos/manejo/golpe-com-a-arma';
import { instanteDoGolpe, manejoDaArma, pesoDoGolpe, poseNoInstante, type EstiloDeManejo, type Manejo } from '../../src/render/vivos/manejo/manejo';
import { pedidoVivo } from '../../src/render/vivos/pedido-vivo';
import { SKINS_VIVAS } from '../../src/render/vivos/skins-vivas';
import type { EstadoPersonagem } from '../../src/render/quadros-personagem';

type Golpe = NonNullable<PedidoVivo['golpe']>;
const golpe = (o: Partial<Golpe> = {}): Golpe => ({ preparo: null, desdeMs: null, comPreparo: true, variacao: 0, conjuraMs: 500, ...o });
const MANEJOS: readonly Manejo[] = ['varrer', 'revidar', 'malhar', 'estocar', 'girar', 'lancar', 'conjurar', 'fincar'];
const ESTILOS = Object.entries(SKINS_VIVAS).flatMap(([id, s]) => s.arma ? [[id, s.manejo] as const] : []);
const CASOS = ESTILOS.flatMap(([id, estilo]) => MANEJOS.map((m) => [id, m, estilo] as [string, Manejo, EstiloDeManejo]));

afterEach(() => { vi.unstubAllGlobals(); });

describe('o gesto pela arma', () => {
  it.each([
    ['espada', 'golpeCorte', 'basico_espada', 'varrer'], ['machado', 'golpePesado', 'basico_machado', 'malhar'], ['lanca', 'golpeEstocada', 'basico_lanca', 'estocar'],
    ['arco', 'golpeDisparo', 'basico_arco', 'lancar'], ['adaga', 'golpeArremesso', 'basico_adaga', 'lancar'],
    ['tomo', 'golpe', 'basico_tomo', 'conjurar'], ['cajado', 'conjurar', 'basico_cajado', 'fincar'], ['foice', 'golpeCorte', 'basico_foice', 'fincar'],
  ] as [string, EstadoPersonagem, string, Manejo][])('%s: %s vira %s', (arma, estado, habilidade, manejo) => {
    expect(manejoDaArma(estado, arma, golpe({ habilidade }))).toBe(manejo);
  });

  it('o básico da outra mão segue a arma dela, e a skill de magia só muda com o cajado', () => {
    expect(manejoDaArma('golpeDisparo', 'espada', golpe({ habilidade: 'basico_arco' }))).toBe('lancar');
    expect(manejoDaArma('conjurar', 'garras', golpe({ habilidade: 'uma_magia' }))).toBe('conjurar');
    expect(manejoDaArma('conjurar', 'cajado', golpe({ habilidade: 'uma_magia' }))).toBe('fincar');
  });

  it('de perto, alterna o lado; fora do golpe, não há manejo', () => {
    expect(manejoDaArma('golpeCorte', 'garras', golpe({ variacao: 1 }))).toBe('revidar');
    for (const estado of ['parado', 'andar', 'correr', 'montar', 'morte'] as const) expect(manejoDaArma(estado, 'espada', golpe())).toBeNull();
  });

  it('as skins com arma própria usam o manejo e o Guia segue o mago', () => {
    vi.stubGlobal('location', { search: '' }); // o pedido das classes lê o endereço no servidor de desenvolvimento
    const arco = { arma: 'arco' } as AparenciaEquipada;
    const pedido = (modelo: string) => pedidoVivo('a', modelo, arco, null, 'golpeDisparo', 0, 0.5, 0, golpe({ desdeMs: 10 }));
    for (const [id] of ESTILOS) expect(pedido(`skin:${id}`).manejo, id).toBe('lancar');
    for (const modelo of ['forma:urso:orango', 'arqueiro', 'skin:mago-guia']) expect(pedido(modelo).manejo ?? null, modelo).toBeNull();
  });
});

describe('o tempo do golpe', () => {
  it('vai da guarda à guarda sem saltos, e o impacto cai no lançamento', () => {
    for (const comPreparo of [true, false]) {
      const instantes: number[] = [];
      if (comPreparo) for (let t = 0; t <= 1; t += 0.02) instantes.push(instanteDoGolpe({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ preparo: t }) }, 'aventureiro'));
      for (let ms = 0; ms <= 1500; ms += 8) instantes.push(instanteDoGolpe({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ desdeMs: ms, comPreparo }) }, 'aventureiro'));
      expect(instantes[0]).toBeCloseTo(0);
      expect(instantes.at(-1)).toBeCloseTo(4);
      for (let i = 1; i < instantes.length; i++) {
        const passo = (instantes[i] ?? 0) - (instantes[i - 1] ?? 0);
        expect(passo).toBeGreaterThanOrEqual(-1e-6);
        expect(passo).toBeLessThan(0.2);
      }
    }
    expect(instanteDoGolpe({ estado: 'golpeCorte', fracao: 0, golpe: golpe({ desdeMs: 0 }) }, 'mago')).toBeCloseTo(2);
    expect([pesoDoGolpe(0), pesoDoGolpe(2), pesoDoGolpe(4)]).toEqual([0, 1, 0]);
  });

  it('segura no impacto enquanto a magia vive', () => {
    expect(instanteDoGolpe({ estado: 'conjurar', fracao: 0, golpe: golpe() }, 'mago')).toBe(2);
  });
});

describe('as poses de cada skin', () => {
  it.each(CASOS)('%s, %s: a pose é contínua, e a arma aponta sempre para algum lugar', (_id, m, estilo) => {
    const lista = estilo.poses[m];
    // O giro segura a mesma pose enquanto o corpo roda; nos outros, há uma pose no impacto.
    if (m !== 'girar') expect(lista.some((p) => p.k === 2)).toBe(true);
    let antes = poseNoInstante(lista, 0);
    for (let k = 0.02; k <= 4; k += 0.02) {
      const p = poseNoInstante(lista, k);
      expect(Math.hypot(...p.eixo)).toBeCloseTo(1);
      expect(Math.hypot(...p.mao.map((x, i) => x - (antes.mao[i] ?? 0))) * estilo.unidade).toBeLessThan(0.07);
      // A arma com gume não pode ter o gume ao longo dela: não haveria para que lado virar.
      const fio = Math.hypot(...p.fio);
      if (estilo.rolagem === undefined) expect(Math.abs(p.fio.reduce((s, x, i) => s + x * (p.eixo[i] ?? 0), 0)) / fio).toBeLessThan(0.97);
      antes = p;
    }
  });

  it('cada skin ataca do jeito dela: nenhuma repete as poses de outra', () => {
    for (const m of MANEJOS) expect(new Set(ESTILOS.map(([, e]) => JSON.stringify(poseNoInstante(e.poses[m], 2)))).size, m).toBe(ESTILOS.length);
  });

  it('na mesma skin, de perto, projétil, magia e área são gestos diferentes', () => {
    for (const [id, e] of ESTILOS) expect(new Set((['varrer', 'lancar', 'conjurar', 'fincar'] as const).map((m) => JSON.stringify(e.poses[m]))).size, id).toBe(4);
  });
});

/** O Orango tem as proporções dele; as outras skins, as do esqueleto humano (na medida dele, com a raiz em escala 1). */
const MEDIDAS = {
  orango: { escala: 0.8559, bacia: 0.42, coluna: [0.12, 0.12, 0.14, 0.16, 0.08], ombro: [0.19, 0.08], braco: [0.287, 0.286], perna: [0.08, 0.19, 0.18] },
  gente: { escala: 0.6, bacia: 0.87, coluna: [0.13, 0.13, 0.15, 0.18, 0.08], ombro: [0.17, 0.12], braco: [0.27, 0.27], perna: [0.09, 0.42, 0.4] },
} as const;

/** Um esqueleto em T, de frente para +z, com a arma na mão direita. */
function boneco(quem: keyof typeof MEDIDAS): { raiz: THREE.Object3D; esqueleto: THREE.Skeleton; emPe: ArmaEmPe[]; escala: number } {
  const { escala, bacia: altura, coluna, ombro, braco, perna } = MEDIDAS[quem], raiz = new THREE.Object3D(), ossos: THREE.Bone[] = [];
  const osso = (nome: string, pai: THREE.Object3D, x: number, y: number, z = 0) => {
    const b = new THREE.Bone();
    b.name = nome;
    b.position.set(x, y, z);
    pai.add(b);
    ossos.push(b);
    return b;
  };
  const bacia = osso('pelvis', osso('root', raiz, 0, 0), 0, altura);
  const peito = osso('spine_03', osso('spine_02', osso('spine_01', bacia, 0, coluna[0]), 0, coluna[1]), 0, coluna[2]);
  osso('Head', osso('neck_01', peito, 0, coluna[3]), 0, coluna[4]);
  for (const [s, l] of [['r', -1], ['l', 1]] as const) {
    osso(`hand_${s}`, osso(`lowerarm_${s}`, osso(`upperarm_${s}`, peito, l * ombro[0], ombro[1]), l * braco[0], 0), l * braco[1], 0);
    osso(`foot_${s}`, osso(`calf_${s}`, osso(`thigh_${s}`, bacia, l * perna[0], 0), 0, -perna[1], 0.01), 0, -perna[2], -0.01);
  }
  raiz.scale.setScalar(escala);
  if (quem === 'orango') for (const b of ossos) b.position.divideScalar(escala); // as medidas dele são em células
  raiz.updateMatrixWorld(true);
  const g = new THREE.Group();
  raiz.getObjectByName('hand_r')?.add(g);
  return { raiz, esqueleto: new THREE.Skeleton(ossos), emPe: [{ g, giro: new THREE.Quaternion() }], escala };
}
const quemE = (id: string) => (id === 'aventureiro-orango' ? 'orango' : 'gente');
const pedido = (id: string, manejo: Manejo, k: number): PedidoVivo => ({ id: 'a', modelo: `skin:${id}`, pecas: {}, arma: null, secundaria: null, estado: 'golpe', tempoMs: 0, fracao: k / 4, angulo: 0, manejo });
const onde = (a: ReturnType<typeof boneco>, nome: string) => a.esqueleto.getBoneByName(nome)?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(NaN);

describe('o corpo no golpe', () => {
  it.each(CASOS)('%s, %s: no impacto, as mãos estão onde a pose manda, a arma aponta para o alvo dela e quem pisa não sai do chão', (id, m, estilo) => {
    const a = boneco(quemE(id)), chao = onde(a, 'foot_r').y, p = poseNoInstante(estilo.poses[m], 2), u = a.escala / estilo.unidade;
    golpearComArma(a, pedido(id, m, 2), estilo, 'aventureiro', false);
    const mao = new THREE.Vector3(...p.mao).multiplyScalar(u), eixo = new THREE.Vector3(...p.eixo);
    if (p.solta < 0.01) expect(onde(a, 'hand_r').distanceTo(mao) / u).toBeLessThan(0.12);
    if (p.apoio > 0.99 && !estilo.corda?.[m]) expect(onde(a, 'hand_l').distanceTo(mao.clone().addScaledVector(eixo, p.naVara * u)) / u).toBeLessThan(0.16);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(a.emPe[0]?.golpe ?? new THREE.Quaternion()).angleTo(eixo)).toBeLessThan(0.02);
    if (!estilo.noAr) for (const s of ['r', 'l']) expect(Math.abs(onde(a, `foot_${s}`).y - chao) / u).toBeLessThan(0.05);
  });

  it('o Mágico só tem o acessório na mão durante o golpe, e um de cada vez', () => {
    const id = 'aventureiro-magico', estilo = SKINS_VIVAS[id]?.manejo, a = boneco('gente'), arma = a.emPe[0]?.g;
    if (!estilo?.pecas || !arma) throw new Error('o Mágico tem peças de palco');
    const modelo = new THREE.Group();
    arma.name = 'arma-equipada-r';
    for (const nome of new Set(Object.values(estilo.pecas))) modelo.add(Object.assign(new THREE.Group(), { name: nome }));
    arma.add(modelo);
    const aVista = () => (arma.visible && modelo.visible ? modelo.children.filter((x) => x.visible).map((x) => x.name) : []);
    /** Como em elenco-vivo.ts: parado, a empunhadura do jogo roda depois do repouso e religa a arma. */
    const parar = () => { repousarArma(a, estilo); animarEmpunhadura([arma], { ...pedido(id, 'varrer', 0), estado: 'parado' }, false); };
    parar();
    expect(aVista()).toEqual([]);
    for (const m of MANEJOS) {
      golpearComArma(a, pedido(id, m, 1.5), estilo, 'aventureiro', false);
      expect(aVista(), m).toEqual([estilo.pecas[m]]);
      parar();
      expect(aVista(), m).toEqual([]);
    }
    // A carta sai da mão no lançamento.
    golpearComArma(a, pedido(id, 'lancar', 2.1), estilo, 'aventureiro', false);
    expect(aVista()).toEqual([]);
  });

  it.each(ESTILOS)('%s: na guarda, nada se mexe; depois do golpe, a arma volta à mão', (id, estilo) => {
    const a = boneco(quemE(id)), antes = a.esqueleto.bones.map((b) => b.quaternion.clone());
    golpearComArma(a, pedido(id, 'malhar', 0), estilo, 'aventureiro', false);
    for (const [i, b] of a.esqueleto.bones.entries()) expect(b.quaternion.angleTo(antes[i] ?? new THREE.Quaternion())).toBeLessThan(1e-4);
    golpearComArma(a, pedido(id, 'conjurar', 2), estilo, 'aventureiro', false);
    repousarArma(a, estilo);
    expect(a.emPe[0]?.golpe).toBeNull();
    expect(a.emPe[0]?.g.position.length()).toBe(0);
  });
});
