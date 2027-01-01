// O peso das skins no jogo (26/12/2026, D-250): no detalhe do jogo, a veste inteira cabe perto das classes com armadura
// (34 a 51 mil triângulos), e o retrato dos menus segue com o cabelo mecha por mecha.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { concluir } from '../../src/render/vivos/montagem-em-fatias';
import { corpoDoVazio } from '../../src/render/vivos/vazio/corpo';
import * as THREE from 'three';
import { vesteDaSombraRubra } from '../../src/render/vivos/skin-mago';
import { vesteDaMuseElf } from '../../src/render/vivos/skin-muse-elf';
import { definirDetalhe, type Ossos, type Veste } from '../../src/render/vivos/sombrio-base';

/** Um pincel que aceita tudo e não pinta nada: aqui só interessa a geometria. */
function pincel(): unknown {
  const canvas = { width: 0, height: 0 };
  return new Proxy<Record<string, unknown>>({ canvas }, {
    get: (alvo, nome: string) => alvo[nome] ?? (nome.startsWith('create') && nome.endsWith('Gradient')
      ? () => ({ addColorStop: () => undefined })
      : nome.endsWith('ImageData') ? () => ({ data: new Uint8ClampedArray(512 * 512 * 4) }) : () => undefined),
  });
}

/** Um esqueleto em pé com as juntas nos lugares de um adulto (metros), o bastante para a régua das skins. */
function esqueleto(): Ossos {
  const juntas: Record<string, readonly [number, number, number]> = {
    pelvis: [0, 0.92, 0], spine_01: [0, 1.02, 0], spine_02: [0, 1.16, 0], spine_03: [0, 1.3, 0], neck_01: [0, 1.49, 0], Head: [0, 1.6, 0.02],
  };
  for (const [lado, s] of [['l', 1], ['r', -1]] as const) {
    const braco: [string, number, number, number][] = [['clavicle', 0.05, 1.44, 0], ['upperarm', 0.17, 1.42, 0], ['lowerarm', 0.24, 1.17, 0], ['hand', 0.28, 0.93, 0.03]];
    const perna: [string, number, number, number][] = [['thigh', 0.1, 0.9, 0], ['calf', 0.11, 0.5, 0], ['foot', 0.11, 0.09, -0.02], ['ball', 0.12, 0.02, 0.12]];
    const dedos = ['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((d, i) => [1, 2, 3, 4].map((k): [string, number, number, number] => [`${d}_0${String(k)}${k === 4 ? '_leaf' : ''}`, 0.27 + i * 0.012, 0.9 - k * 0.025, 0.05 - i * 0.012]));
    for (const [nome, x, y, z] of [...braco, ...perna, ...dedos]) juntas[`${nome}_${lado}`] = [x * s, y, z];
  }
  const raiz = new THREE.Group(), ossos = new Map<string, THREE.Bone>();
  for (const [nome, lugar] of Object.entries(juntas)) {
    const osso = new THREE.Bone();
    osso.name = nome;
    osso.position.set(...lugar);
    raiz.add(osso);
    ossos.set(nome, osso);
  }
  raiz.updateMatrixWorld(true);
  return ossos;
}

function triangulos(veste: Veste, detalhe: number): number {
  definirDetalhe(detalhe);
  const pronta = veste(esqueleto());
  const corpo = 'extras' in pronta ? pronta : concluir(pronta);
  let total = 0;
  for (const peca of corpo.extras) peca.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    total += (g.index ?? g.getAttribute('position')).count / 3;
  });
  return total;
}

describe('o peso das skins no jogo', () => {
  beforeEach(() => { vi.stubGlobal('document', { createElement: () => { const g = pincel() as { canvas: object }; return Object.assign(g.canvas, { getContext: () => g }); } }); });
  afterEach(() => { definirDetalhe(1); vi.unstubAllGlobals(); });

  it('Espetro mantém mãos articuladas nos dois níveis de detalhe', () => {
    const jogo = triangulos(corpoDoVazio, .4);
    expect(jogo).toBeLessThan(40_000);
    expect(triangulos(corpoDoVazio, 1)).toBeGreaterThan(jogo*3);
  });

  it.each([['Sombra Rubra', vesteDaSombraRubra], ['Muse Elf', vesteDaMuseElf]] as const)('%s: menos de 40 mil triângulos no jogo e detalhe completo no retrato', (_nome, veste) => {
    expect(triangulos(veste, 0.4)).toBeLessThan(40_000);
    expect(triangulos(veste, 1)).toBeGreaterThan(120_000);
  });
});
