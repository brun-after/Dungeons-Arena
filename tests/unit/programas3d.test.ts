import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ambiente3d, prepararAmbiente } from '../../src/render/cena3d/ambiente3d';
import { FRAGMENTO_DO_CHAO, VERTICE_DO_CHAO } from '../../src/render/cena3d/chao-elemental3d-shaders';
import { esperarGpu, prepararProgramas3d } from '../../src/render/cena3d/programas3d';

// O quadro das runas da tecnomagia (marco 63) é desenhado num canvas, que o Node não tem.
beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function simular() {
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    TIMEOUT_EXPIRED: 2,
    fenceSync: vi.fn(() => ({})),
    flush: vi.fn(),
    isContextLost: vi.fn(() => false),
    clientWaitSync: vi.fn(() => 3),
    deleteSync: vi.fn(),
  };
  const recorte = new THREE.Vector4(5, 7, 12, 18);
  const renderer = {
    getContext: () => gl,
    getSize: (v: THREE.Vector2) => v.set(100, 80),
    getScissor: (v: THREE.Vector4) => v.copy(recorte),
    getScissorTest: () => false,
    setScissor: vi.fn(),
    setScissorTest: vi.fn(),
    compileAsync: vi.fn((grupo: THREE.Group) => Promise.resolve(grupo)),
    render: vi.fn(),
  };
  return { gl, recorte, renderer, webgl: renderer as unknown as THREE.WebGLRenderer };
}

describe('preparação dos materiais do WebGL', () => {
  it('consulta a GPU sem bloquear e apaga a cerca ao terminar', async () => {
    vi.useFakeTimers();
    const { gl, webgl } = simular();
    gl.clientWaitSync.mockReturnValueOnce(gl.TIMEOUT_EXPIRED);
    const pronto = esperarGpu(webgl.getContext() as WebGL2RenderingContext);
    await vi.advanceTimersByTimeAsync(0);
    expect(gl.clientWaitSync).toHaveBeenCalledWith(gl.fenceSync.mock.results[0]?.value, 0, 0);
    expect(gl.deleteSync).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(16);
    await pronto;
    expect(gl.deleteSync).toHaveBeenCalledTimes(1);
  });

  it('compila com as luzes da cena, desenha só o recorte e libera os materiais ao sair', async () => {
    const { renderer, webgl, recorte } = simular();
    const cena = new THREE.Scene();
    const luz = new THREE.PointLight();
    cena.add(luz);
    const camera = new THREE.OrthographicCamera();
    const tarefa = prepararProgramas3d(webgl, cena, camera);
    const grupo = renderer.compileAsync.mock.calls[0]?.[0];
    if (!grupo) throw new Error('O grupo de preparação não foi compilado');
    expect(renderer.compileAsync).toHaveBeenCalledWith(grupo, camera, cena);
    expect(renderer.compileAsync).toHaveBeenCalledWith(cena, camera);
    const todos = grupo.children.slice();
    const desenhados: THREE.Object3D[] = [];
    renderer.render.mockImplementation(() => {
      const lote = grupo.children.filter(o => o.visible);
      expect(lote.length).toBeLessThanOrEqual(4);
      desenhados.push(...lote);
    });
    expect(grupo.children.some(o => o instanceof THREE.InstancedMesh)).toBe(true);
    const corpo = grupo.children.find(o => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
    const liberar = vi.spyOn(corpo.material as THREE.Material, 'dispose');
    const piso = grupo.children.find((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> =>
      o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial && o.material.fragmentShader === FRAGMENTO_DO_CHAO);
    if (!piso) throw new Error('Faltou a superfície do impacto elemental');
    expect(piso.material.vertexShader).toBe(VERTICE_DO_CHAO);
    expect(Object.keys(piso.geometry.attributes).sort()).toEqual(['local', 'position']);
    expect(piso.geometry.getAttribute('local').itemSize).toBe(2);
    const liberarGrade = vi.spyOn(piso.geometry, 'dispose');
    const liberarPiso = vi.spyOn(piso.material, 'dispose');
    expect(renderer.render).not.toHaveBeenCalled();
    await tarefa.pronto;
    expect(renderer.render.mock.calls.length).toBeGreaterThan(1);
    expect(desenhados.map(o => o.id)).toEqual(todos.map(o => o.id));
    expect(renderer.setScissor).toHaveBeenCalledWith(50, 40, 2, 2);
    expect(renderer.setScissor).toHaveBeenLastCalledWith(recorte);
    expect(renderer.setScissorTest).toHaveBeenLastCalledWith(false);
    expect(cena.children).toEqual([luz]);
    expect(grupo.children).toHaveLength(0);
    expect(liberar).not.toHaveBeenCalled();
    expect(liberarGrade).toHaveBeenCalledTimes(1);
    expect(liberarPiso).not.toHaveBeenCalled();
    tarefa.destruir();
    expect(liberar).toHaveBeenCalledTimes(1);
    expect(liberarPiso).toHaveBeenCalledTimes(1);
  });

  it('encerra a espera se o contexto for perdido e não desenha depois da saída', async () => {
    const { gl, renderer, webgl } = simular();
    gl.isContextLost.mockReturnValue(true);
    const preparar = () => prepararProgramas3d(webgl, new THREE.Scene(), new THREE.OrthographicCamera());
    const primeira = preparar();
    await primeira.pronto;
    expect(gl.deleteSync).toHaveBeenCalledTimes(1);
    primeira.destruir();
    gl.isContextLost.mockReturnValue(false);
    const segunda = preparar();
    segunda.destruir();
    await segunda.pronto;
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it('restaura a cena e permite continuar se o desenho de preparação falhar', async () => {
    const { renderer, webgl, recorte } = simular();
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderer.render.mockImplementation(() => { throw new Error('WebGL'); });
    const cena = new THREE.Scene();
    const tarefa = prepararProgramas3d(webgl, cena, new THREE.OrthographicCamera());
    await tarefa.pronto;
    expect(aviso).toHaveBeenCalledOnce();
    expect(cena.children).toHaveLength(0);
    expect(renderer.setScissor).toHaveBeenLastCalledWith(recorte);
    expect(renderer.setScissorTest).toHaveBeenLastCalledWith(false);
    tarefa.destruir();
  });

  it('descompacta o reflexo uma vez e dá uma textura independente a cada contexto', async () => {
    const bytes = new Uint8Array(readFileSync('src/render/cena3d/ambiente-pmrem.bin'));
    const buscar = vi.fn(() => Promise.resolve(new Response(bytes)));
    vi.stubGlobal('fetch', buscar);
    await Promise.all([prepararAmbiente(), prepararAmbiente()]);
    const a = ambiente3d(simular().webgl) as THREE.DataTexture;
    const b = ambiente3d(simular().webgl) as THREE.DataTexture;
    expect(buscar).toHaveBeenCalledTimes(1);
    // Comparar as referências sem passar os 3 milhões de componentes ao formatador do Vitest.
    expect(a === b).toBe(false);
    expect(a.image.data === b.image.data).toBe(true);
    expect(a.image.data instanceof Uint16Array).toBe(true);
    expect(a.image.data?.length).toBe(768 * 1024 * 4);
    expect(a.type).toBe(THREE.HalfFloatType);
    expect(a.mapping).toBe(THREE.CubeUVReflectionMapping);
    a.dispose();
    b.dispose();
  });
});
