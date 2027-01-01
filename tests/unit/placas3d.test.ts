import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Texture } from 'pixi.js';
import { Placas3d, type PedidoDaPlaca } from '../../src/render/cena3d/placas3d';

function preparar() {
  const drawImage = vi.fn();
  class Imagem { readonly width = 4096; }
  vi.stubGlobal('HTMLImageElement', Imagem);
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage, clearRect: vi.fn(), fillRect: vi.fn() }) }),
  });
  const cena = new THREE.Scene();
  const placas = new Placas3d(cena, new THREE.OrthographicCamera(), () => 0);
  const source = { resource: new Imagem(), resolution: 2 };
  const pedido = (x: number, tamanho = 32): PedidoDaPlaca => ({
    textura: { source, frame: { x, y: 16, width: tamanho, height: tamanho } } as unknown as Texture,
    ancoraX: 0.5, ancoraY: 1, escala: 1, x: 0, y: 0, alturaPx: 0, tinta: 0xffffff, alfa: 1,
  });
  const mapa = (i: number) => (cena.children[i] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>).material.map;
  function espionarDescarte(i: number) {
    const atual = mapa(i);
    if (!atual) throw new Error('Faltou a textura da placa');
    return vi.spyOn(atual, 'dispose');
  }
  return { placas, pedido, mapa, drawImage, source, espionarDescarte };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('recortes de criaturas no mundo 3D', () => {
  it('recorta na resolução da fonte e compartilha o quadro entre criaturas e ciclos da animação', () => {
    const { placas, pedido, mapa, drawImage, source, espionarDescarte } = preparar();
    const a = pedido(48);
    const b = pedido(80);
    placas.pedir('a', a);
    placas.pedir('b', a);
    placas.antesDoQuadro();
    const inicial = mapa(0);
    expect(inicial).toBeInstanceOf(THREE.CanvasTexture);
    expect(mapa(1)).toBe(inicial);
    expect(drawImage).toHaveBeenCalledExactlyOnceWith(source.resource, 96, 32, 64, 64, 0, 0, 64, 64);
    const liberar = espionarDescarte(0);
    placas.pedir('a', b);
    placas.antesDoQuadro();
    expect(mapa(0)).not.toBe(inicial);
    expect(mapa(1)).toBeNull();
    placas.pedir('a', a);
    placas.antesDoQuadro();
    expect(mapa(0)).toBe(inicial);
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(liberar).not.toHaveBeenCalled();
    placas.destruir();
    expect(liberar).toHaveBeenCalledTimes(1);
  });

  it('separa as trevas do recorte comum e troca a borda sem trocar a pose', () => {
    const { placas, pedido, mapa, drawImage } = preparar();
    const comum = pedido(48);
    const aliado = { ...comum, trevas: true };
    placas.pedir('orc', comum);
    placas.pedir('morto', aliado);
    const semBorda = mapa(0), comBorda = mapa(1);
    expect(comBorda).toBeInstanceOf(THREE.CanvasTexture);
    expect(comBorda).not.toBe(semBorda);
    drawImage.mockClear();
    placas.pedir('morto', comum);
    expect(mapa(1)).toBe(semBorda);
    placas.pedir('morto', aliado);
    expect(mapa(1)).toBe(comBorda);
    expect(drawImage).not.toHaveBeenCalled();
    placas.destruir();
  });

  it('sob pressão de memória só descarta recortes fora do desenho atual', () => {
    const { placas, pedido, espionarDescarte } = preparar();
    const a = pedido(0, 1024);
    const b = pedido(1024, 1024);
    placas.pedir('a', a);
    placas.pedir('b', b);
    const liberarA = espionarDescarte(0);
    const liberarB = espionarDescarte(1);
    placas.antesDoQuadro();
    expect(liberarA).not.toHaveBeenCalled();
    expect(liberarB).not.toHaveBeenCalled();
    placas.pedir('a', a);
    placas.antesDoQuadro();
    expect(liberarA).not.toHaveBeenCalled();
    expect(liberarB).toHaveBeenCalledTimes(1);
    placas.destruir();
    expect(liberarA).toHaveBeenCalledTimes(1);
    expect(liberarB).toHaveBeenCalledTimes(1);
  });
});
