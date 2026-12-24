import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Estreias, Passada, ProgramasDoAtor, type Renderizador } from '../../src/render/cena3d/programas-fora';
import { LuzAlvorada } from '../../src/render/cena3d/luz-alvorada';
import { AnimaisAstrais } from '../../src/render/cena3d/animais-astrais';
import { fundirPecas } from '../../src/render/vivos/fundir-pecas';

// 24/12/2026 (D-240): o caminho "ainda não está pronto". A placa de mentira compila só quando o teste manda.
function placa() {
  const programas = new Map<THREE.Material, Map<string, { id: number; isReady: () => boolean }>>();
  let prontos = false;
  let id = 0;
  const compilar = vi.fn((raiz: THREE.Object3D) => {
    raiz.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = o.material as THREE.Material | THREE.Material[];
      for (const m of Array.isArray(material) ? material : [material]) {
        if (!programas.has(m)) programas.set(m, new Map([['p', { id: ++id, isReady: () => prontos }]]));
      }
    });
  });
  const renderer = { properties: { get: (m: THREE.Material) => ({ programs: programas.get(m) }) } } as unknown as Renderizador;
  return { renderer, compilar, terminar: () => { prontos = true; } };
}

afterEach(() => { vi.unstubAllGlobals(); });

function pessoa() {
  const cena = new THREE.Scene();
  const raiz = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
  raiz.add(corpo);
  cena.add(raiz);
  return { raiz, corpo };
}

describe('a passada por cima do corpo (a transformação do Mago)', () => {
  it('não troca o material enquanto o programa compila, e veste depois da estreia', () => {
    const { renderer, compilar, terminar } = placa();
    const estreias = new Estreias(renderer);
    const { raiz, corpo } = pessoa();
    const doCorpo = corpo.material;
    const passada = new Passada(estreias, compilar, new THREE.ShaderMaterial({ uniforms: { uForca: { value: 1 } } }));

    expect(passada.vestir(raiz, [corpo])).toBe(false);
    expect(corpo.material).toBe(doCorpo);
    expect(passada.vestir(raiz, [corpo])).toBe(false);
    expect(compilar).toHaveBeenCalledTimes(1);
    expect(estreias.proxima()).toBeNull(); // nada se desenha, nem num recorte, antes de compilar

    terminar();
    expect(passada.vestir(raiz, [corpo])).toBe(false);
    expect(corpo.material).toBe(doCorpo);
    expect(estreias.proxima()?.malha).toBe(corpo);
    expect(passada.vestir(raiz, [corpo])).toBe(true);
    const vestido = corpo.material as unknown as THREE.ShaderMaterial;
    expect(vestido).toBeInstanceOf(THREE.ShaderMaterial);
    expect(vestido.uniforms).toBe(passada.material.uniforms); // os mesmos uniformes: o visual é o de sempre
    passada.despir();
    expect(corpo.material).toBe(doCorpo);
    passada.destruir();
  });

  it('no carregamento a estreia é na hora', () => {
    const { renderer, compilar, terminar } = placa();
    const estreias = new Estreias(renderer);
    const { raiz, corpo } = pessoa();
    const passada = new Passada(estreias, compilar, new THREE.MeshBasicMaterial());
    terminar();
    estreias.imediatas = true;
    expect(passada.vestir(raiz, [corpo])).toBe(true);
    passada.despir();
  });
});

describe('a roupa de quem chega', () => {
  it('espera compilar, estreia uma peça por vez e só pede de novo o que mudou', () => {
    const { renderer, compilar, terminar } = placa();
    const estreias = new Estreias(renderer);
    const { raiz, corpo } = pessoa();
    const capa = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
    raiz.add(capa);
    const programas = new ProgramasDoAtor(estreias, compilar);

    programas.conferir(raiz, 'capa');
    expect(programas.incompleto).toBe(true);
    terminar();
    programas.conferir(raiz, 'capa');
    expect(programas.incompleto).toBe(true);
    expect(estreias.proxima()?.malha).toBe(corpo);
    programas.conferir(raiz, 'capa');
    expect(programas.faltam).toEqual([capa]);
    expect(estreias.proxima()?.malha).toBe(capa);
    programas.conferir(raiz, 'capa');
    expect(programas.incompleto).toBe(false);
    expect(compilar).toHaveBeenCalledTimes(1);

    capa.material = new THREE.MeshStandardMaterial({ alphaTest: 0.5 });
    programas.conferir(raiz, 'capa');
    expect(compilar).toHaveBeenCalledTimes(2);
    expect(programas.faltam).toEqual([capa]); // o corpo, já visto, não some
  });

  it('a peça que a roupa esconde não segura ninguém, e quem saiu da cena perde a vez', () => {
    const { renderer, compilar, terminar } = placa();
    const estreias = new Estreias(renderer);
    const { raiz, corpo } = pessoa();
    terminar();
    corpo.visible = false;
    const programas = new ProgramasDoAtor(estreias, compilar);
    programas.conferir(raiz, '');
    expect(programas.incompleto).toBe(false);
    expect(estreias.proxima()).toBeNull();
    corpo.visible = true;
    programas.conferir(raiz, '');
    raiz.removeFromParent();
    expect(estreias.proxima()).toBeNull();
  });
});

it('a alvorada espera os programas e não muda as luzes da cena (que recompilariam tudo)', () => {
  const { renderer, compilar, terminar } = placa();
  const estreias = new Estreias(renderer);
  const luz = new LuzAlvorada(estreias, compilar);
  const cena = new THREE.Scene();
  cena.add(luz);
  luz.atualizar(new THREE.Vector3(), 1000, 0);
  expect(luz.visible).toBe(false);
  terminar();
  for (let i = 0; i < 20 && !luz.visible; i++) {
    estreias.proxima();
    luz.atualizar(new THREE.Vector3(), 1000, 0);
  }
  expect(luz.visible).toBe(true);
  luz.traverse((o) => { expect(o).not.toBeInstanceOf(THREE.Light); });
  luz.destruir();
});

it('o animal astral só se mostra depois de compilado', async () => {
  let concluir!: () => void;
  const renderer = { compileAsync: () => new Promise<void>((ok) => { concluir = ok; }) } as unknown as THREE.WebGLRenderer;
  const pacote = Uint8Array.from(readFileSync('src/assets/animais-astrais.bin')).buffer;
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(pacote) }));
  const astrais = new AnimaisAstrais(new THREE.Scene());
  const pedido = astrais.preparar(renderer, new THREE.Camera());
  const mostrar = () => astrais.mostrar('lobo', new THREE.Vector3(), 0, 1, 0);
  await vi.waitFor(() => { expect(concluir).toBeTypeOf('function'); });
  expect(astrais.preparando).toBe(true);
  expect(mostrar()).toBe(false); // até lá, o Druida continua no próprio corpo
  concluir();
  await pedido;
  expect(astrais.preparando).toBe(false);
  expect(mostrar()).toBe(true);
  astrais.destruir();
});

it('a fusão do pano leva cada vértice aos ossos da tabela dele', () => {
  const osso = new THREE.Bone();
  osso.name = 'b';
  const g = new THREE.PlaneGeometry();
  g.setAttribute('sa', new THREE.Float32BufferAttribute([0, 1, 2, 1], 1));
  g.setAttribute('sb', new THREE.Float32BufferAttribute([1, 2, 0, 1], 1));
  g.setAttribute('sw', new THREE.Float32BufferAttribute([1, 0.25, 0.5, 0.75], 1));
  const pano = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
  pano.userData.tabela = ['b', 'c', 'fora do esqueleto'];
  osso.add(pano);
  const [fundida] = fundirPecas([pano], ['a', 'b', 'c'], new THREE.Matrix4());
  const [si, sw] = ['skinIndex', 'skinWeight'].map((n) => fundida?.geometria.getAttribute(n));
  // O plano indexado vira dois triângulos: vértices 0 2 1 e 2 3 1.
  const ossos = [0, 1, 2, 3, 4, 5].map((k) => [si?.getX(k), si?.getY(k), sw?.getX(k)]);
  expect(ossos).toEqual([[1, 2, 1], [0, 1, 0.5], [2, 0, 0.25], [0, 1, 0.5], [2, 2, 0.75], [2, 0, 0.25]]);
});
