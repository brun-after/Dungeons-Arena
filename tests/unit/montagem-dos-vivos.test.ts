// A montagem dos modelos em fatias (24/12/2026, D-241): o que ela faz mais depressa tem de dar o mesmo resultado.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { fundirEmEtapas, fundirPecas } from '../../src/render/vivos/fundir-pecas';
import { medirModelo } from '../../src/render/vivos/medida-da-pele';
import { ModelosGlb } from '../../src/render/vivos/modelos-glb';
import { materiaisDoCeifador } from '../../src/render/vivos/skin-ceifador-texturas';
import { superficie } from '../../src/render/vivos/skin-pano';

const ler = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>());
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({ GLTFLoader: class { loadAsync = ler; register = vi.fn(); } }));

/** Uma pessoa de dois ossos dobrada, com a raiz girada e escalada, e uma caixa sem pele na mão. */
function pessoa() {
  const raiz = new THREE.Group();
  const quadril = new THREE.Bone(), tronco = new THREE.Bone();
  quadril.name = 'quadril';
  tronco.name = 'tronco';
  tronco.position.y = 1;
  quadril.add(tronco);
  const g = new THREE.CylinderGeometry(0.3, 0.5, 2, 12, 6);
  g.translate(0, 1, 0);
  const pos = g.getAttribute('position'), ossos: number[] = [], pesos: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const w = Math.min(1, Math.max(0, pos.getY(i) / 2));
    ossos.push(0, 1, 0, 0);
    pesos.push(1 - w, w, 0, 0);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ossos, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pesos, 4));
  const corpo = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
  corpo.position.set(0.1, 0, 0.2);
  raiz.add(quadril, corpo);
  raiz.updateMatrixWorld(true);
  corpo.bind(new THREE.Skeleton([quadril, tronco]));
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial());
  caixa.position.set(0.9, 0.4, 0);
  tronco.add(caixa);
  tronco.rotation.z = 0.8;
  raiz.rotation.y = 0.6;
  raiz.scale.setScalar(1.3);
  raiz.updateMatrixWorld(true);
  return { raiz, corpo };
}

it('a medida do modelo é a do three: a mesma caixa e a mesma esfera', () => {
  const { raiz, corpo } = pessoa();
  const doThree = new THREE.Box3().setFromObject(raiz, true);
  corpo.computeBoundingSphere();
  const esfera = corpo.boundingSphere?.clone();
  corpo.boundingSphere = null;
  const caixa = medirModelo(raiz);
  for (const [a, b] of [[caixa.min, doThree.min], [caixa.max, doThree.max], [corpo.boundingSphere, esfera].map((e) => (e as unknown as THREE.Sphere | undefined)?.center)]) {
    expect(a?.distanceTo(b as THREE.Vector3)).toBeLessThan(1e-6);
  }
  expect((corpo.boundingSphere as unknown as THREE.Sphere).radius).toBeCloseTo(esfera?.radius ?? 0, 6);
});

describe('a fusão com índices', () => {
  const pecas = () => {
    const osso = new THREE.Bone();
    osso.name = 'a';
    const pano = new THREE.MeshStandardMaterial(), metal = new THREE.MeshStandardMaterial();
    const lista = Array.from({ length: 12 }, (_, k) => {
      const g = new THREE.SphereGeometry(0.2 + k * 0.01, 32, 24);
      const m = new THREE.Mesh(k % 4 === 3 ? g.toNonIndexed() : g, k % 3 ? pano : metal);
      m.position.set(k * 0.1, 1, 0);
      osso.add(m);
      return m;
    });
    return { lista, pano, metal };
  };
  /** Os cantos dos triângulos, na ordem em que a placa os desenha. */
  const cantos = (g: THREE.BufferGeometry) => Array.from((g.index ? g.toNonIndexed() : g).getAttribute('position').array);

  it('desenha os mesmos triângulos, na mesma ordem, com menos vértices', () => {
    const { lista, pano } = pecas();
    const fundida = fundirPecas(lista, ['a'], new THREE.Matrix4()).find((m) => m.material === pano)?.geometria;
    if (!fundida) throw new Error('faltou o pano');
    const esperados = lista.filter((m) => m.material === pano).flatMap((m) => cantos(m.geometry.clone().applyMatrix4(m.matrixWorld)));
    const vistos = cantos(fundida);
    expect(vistos).toHaveLength(esperados.length);
    expect(vistos.every((v, i) => Math.abs(v - (esperados[i] ?? NaN)) < 1e-6)).toBe(true);
    expect(fundida.getAttribute('position').count).toBeLessThan(esperados.length / 3 / 2);
  });

  it('guarda a esfera do three na ordem dos triângulos, que decide a ordem dos transparentes', () => {
    const { lista, pano } = pecas();
    const g = fundirPecas(lista, ['a'], new THREE.Matrix4()).find((m) => m.material === pano)?.geometria;
    if (!g?.boundingSphere) throw new Error('faltou a esfera');
    const doThree = new THREE.Sphere().makeEmpty(), p = new THREE.Vector3(), todos = cantos(g);
    for (let i = 0; i < todos.length; i += 3) doThree.expandByPoint(p.fromArray(todos, i));
    expect(g.boundingSphere.center.distanceTo(doThree.center)).toBeLessThan(1e-6);
    expect(g.boundingSphere.radius).toBeCloseTo(doThree.radius, 6);
  });

  it('para entre os materiais e a cada punhado de vértices, para um quadro passar', () => {
    const etapas = fundirEmEtapas(pecas().lista, ['a'], new THREE.Matrix4());
    let paradas = 0;
    while (!etapas.next().done) paradas++;
    expect(paradas).toBeGreaterThanOrEqual(3); // dois materiais e mais de quatro mil vértices
  });
});

it('a superfície chama o `solto` sorteado o mesmo número de vezes em cima dos anéis desenhados', () => {
  const V = (y: number) => new THREE.Vector3(0, y, 0);
  const solto = vi.fn(() => 0.5), ruga = vi.fn(() => 0.5);
  superficie({
    aneis: [0, 1, 2].map((y) => ({ c: V(y), rx: 1, rz: 1 })), colunas: 4, pesos: () => ['a', 'b', 1], solto, ruga,
  } as unknown as Parameters<typeof superficie>[0], new THREE.MeshBasicMaterial());
  expect(solto.mock.calls.length % 4).toBe(0);
  expect(ruga.mock.calls.length).toBeLessThan(solto.mock.calls.length);
});

describe('o arquivo do modelo', () => {
  beforeEach(() => { ler.mockReset(); });
  const glb = () => Promise.resolve({ scene: pessoa().raiz, animations: [new THREE.AnimationClip('Idle', 1, [])] });

  it('é lido uma vez para dois modelos, cada um com o próprio esqueleto', async () => {
    ler.mockImplementation(glb);
    const modelos = new ModelosGlb();
    const [a, b] = await Promise.all([modelos.ler('necromante.glb', false), modelos.ler('necromante.glb', false)]);
    expect(ler).toHaveBeenCalledTimes(1);
    expect(a.cena).not.toBe(b.cena);
    expect(a.cena.getObjectByName('tronco')).not.toBe(b.cena.getObjectByName('tronco'));
    expect(a.animacoes).toBe(b.animacoes);
  });

  it('pede de novo depois de uma falha de rede', async () => {
    ler.mockRejectedValueOnce(new Error('sem rede')).mockImplementation(glb);
    const modelos = new ModelosGlb();
    await expect(modelos.ler('x.glb', true)).rejects.toThrow('sem rede');
    await expect(modelos.ler('x.glb', true)).resolves.toHaveProperty('cena');
  });
});

it('os materiais do Ceifador só nascem quando uma peça os pede, e uma vez só', () => {
  // Sem `document`, pintar qualquer tela estouraria: o que ninguém pediu não pode nem tentar.
  const m = materiaisDoCeifador([]);
  expect(m.couro).toBe(m.couro);
  expect(() => m.casaco).toThrow();
});

describe('a vez de cada montagem', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); });
  afterEach(() => { vi.useRealTimers(); });

  it('duas montagens não trabalham no mesmo intervalo entre quadros', async () => {
    const { respirar } = await import('../../src/render/vivos/montagem-em-fatias');
    vi.advanceTimersByTime(1000);
    const seguiu: string[] = [];
    void respirar().then(() => { seguiu.push('servo'); });
    void respirar().then(() => { seguiu.push('necromante'); });
    await Promise.resolve();
    expect(seguiu).toEqual([]);
    await vi.advanceTimersToNextTimerAsync();
    expect(seguiu).toEqual(['servo']);
    await respirar(); // dentro da fatia, quem está na vez não espera
    await vi.advanceTimersToNextTimerAsync();
    expect(seguiu).toEqual(['servo', 'necromante']);
  });
});
