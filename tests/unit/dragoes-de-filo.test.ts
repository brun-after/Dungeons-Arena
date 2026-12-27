// Os dragões de Filo refeitos (27/12/2026, D-256): o peso no detalhe do jogo e o esqueleto que segura a pele. A mandíbula
// chegou a se soltar da cabeça quando o pescoço dobrava, porque as inversas saíam antes das posições do molde.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import * as dragoes from '../../src/render/vivos/filo/dragoes';
import type { Fera } from '../../src/render/vivos/filo/kit';
import { definirDetalhe } from '../../src/render/vivos/sombrio-base';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { porteDoDragao } from '../../src/world/porte-dragoes';

/** Um pincel que aceita tudo e não pinta nada: aqui só interessa a geometria. */
function pincel(): unknown {
  return new Proxy<Record<string, unknown>>({ canvas: { width: 0, height: 0 } }, {
    get: (alvo, nome: string) => alvo[nome] ?? (nome.startsWith('create') && nome.endsWith('Gradient')
      ? () => ({ addColorStop: () => undefined })
      : nome.endsWith('ImageData') ? () => ({ data: new Uint8ClampedArray(1024 * 1024 * 4) }) : () => undefined),
  });
}

const peles = (f: Fera): THREE.SkinnedMesh[] => {
  const l: THREE.SkinnedMesh[] = [];
  f.grupo.traverse((o) => { if (o instanceof THREE.SkinnedMesh) l.push(o as THREE.SkinnedMesh); });
  return l;
};

/** O ponto mais baixo e o mais alto do corpo na pose. */
function altura(f: Fera): { chao: number; topo: number } {
  f.grupo.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  let chao = Infinity, topo = -Infinity;
  for (const m of peles(f)) {
    m.skeleton.update();
    const n = m.geometry.getAttribute('position').count;
    for (let i = 0; i < n; i += 3) { m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld); chao = Math.min(chao, p.y); topo = Math.max(topo, p.y); }
  }
  return { chao, topo };
}

describe('os dragões de Filo', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: () => { const g = pincel() as { canvas: object }; return Object.assign(g.canvas, { getContext: () => g }); } });
    definirDetalhe(0.4);
  });
  afterEach(() => { definirDetalhe(1); vi.unstubAllGlobals(); });

  it.each(Object.entries(dragoes))('%s: leve no jogo, com a pele presa ao esqueleto e as patas no chão', (_nome, criar) => {
    const f = criar(), malhas = peles(f);
    const triangulos = malhas.reduce((n, m) => n + (m.geometry.index ?? m.geometry.getAttribute('position')).count / 3, 0);
    expect(triangulos).toBeLessThan(25_000);
    // a inversa de um osso é o lugar dele no molde: presa na origem, a peça se solta quando a junta dobra
    const { bones, boneInverses } = malhas[0]?.skeleton ?? { bones: [], boneInverses: [] };
    for (const nome of ['f_cabeca', 'f_mandibula']) {
      const inversa = boneInverses[bones.findIndex((o) => o.name === nome)];
      if (!inversa) throw new Error(`sem o osso ${nome}`);
      expect(new THREE.Vector3().setFromMatrixPosition(inversa.clone().invert()).y).toBeGreaterThan(1);
    }
    f.animar('parado', 0);
    const { chao, topo } = altura(f);
    expect(Math.abs(chao)).toBeLessThan(0.12);
    expect(topo).toBeGreaterThan(1.8);
  });

  it('o menor dragão tem mais de duas vezes a altura de quem o enfrenta', () => {
    expect(porteDoDragao(1, BALANCE_PADRAO).altura).toBeGreaterThan(2 * 1.14);
    expect(porteDoDragao(100, BALANCE_PADRAO).altura).toBeGreaterThan(porteDoDragao(1, BALANCE_PADRAO).altura);
  });
});
