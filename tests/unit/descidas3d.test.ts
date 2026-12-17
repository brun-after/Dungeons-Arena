import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { criarDescidas3d } from '../../src/render/cena3d/descidas3d';
import type { FonteDeLuz } from '../../src/render/cena3d/luz3d';
import type { Escadaria } from '../../src/world/escadaria';

vi.mock('../../src/render/descidas-iso', () => ({ temPeca: () => true }));

it('monta uma escadaria próxima por vez, sem repetir luzes e sem montar as distantes', () => {
  const pai = new THREE.Group();
  const escadarias: Escadaria[] = [150, 20, 30].map(x => ({
    papel: 'descida', forma: 'degraus', x, y: 10, dx: 0, dy: 1, comprimento: 5, largura: 3, chao: 0, fim: -4,
  }));
  const descidas = criarDescidas3d(pai, { escadarias }, 10, false, 6);
  if (!descidas) throw new Error('Faltam as escadarias');
  const luzes: FonteDeLuz[] = [];
  const mover = (x: number) => descidas.atualizar([x, 0, x + 20, 20], luzes, 400, 800);
  expect(mover(70)).toBe(false);
  expect(luzes).toHaveLength(0);
  expect(mover(15)).toBe(true);
  const n = luzes.length;
  expect(n).toBeGreaterThan(0);
  expect(luzes.every(l => l.x > 400 && l.x < 440 && l.y > 800)).toBe(true);
  expect(mover(15)).toBe(true);
  expect(mover(15)).toBe(false);
  expect(luzes).toHaveLength(n * 2);
  expect(mover(145)).toBe(true);
  expect(mover(15)).toBe(false);
  expect(luzes).toHaveLength(n * 3);
  descidas.destruir();
  expect(pai.children).toHaveLength(0);
});
