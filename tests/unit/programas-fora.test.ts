import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FilaDeProgramas, PACOTE, type Renderizador } from '../../src/render/cena3d/fila-de-programas';
import { Estreias, Passada, ProgramasDoAtor } from '../../src/render/cena3d/programas-fora';
import { LuzAlvorada } from '../../src/render/cena3d/luz-alvorada';
import { AnimaisAstrais } from '../../src/render/cena3d/animais-astrais';
import { fundirPecas } from '../../src/render/vivos/fundir-pecas';

// 24/12/2026 (D-240 e D-244): o caminho "ainda não está pronto". A placa de mentira compila só quando o teste manda.
function placa(simultaneos = 99) {
  const programas = new Map<THREE.Material, Map<string, { id: number; isReady: () => boolean }>>();
  let prontos = false;
  let id = 0, agora = 0;
  const compilar = vi.fn((raiz: THREE.Object3D) => {
    raiz.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = o.material as THREE.Material | THREE.Material[];
      for (const m of Array.isArray(material) ? material : [material]) {
        if (!programas.has(m)) programas.set(m, new Map([['p', { id: ++id, isReady: () => prontos }]]));
      }
    });
  });
  const renderer = { compile: compilar, properties: { get: (m: THREE.Material) => ({ programs: programas.get(m) }) } } as unknown as Renderizador;
  const cena = new THREE.Scene();
  const fila = new FilaDeProgramas(renderer, new THREE.Camera(), cena, undefined, simultaneos);
  /** Quadros de jogo sem travada nenhuma: o suficiente para a fila andar. */
  const quadros = (n = 4) => { for (let i = 0; i < n; i++) fila.quadro(agora += 16); };
  return { fila, estreias: new Estreias(fila), cena, compilar, quadros, terminar: () => { prontos = true; } };
}

afterEach(() => { vi.unstubAllGlobals(); });

function pessoa(cena: THREE.Scene, distancia = 0) {
  const raiz = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
  raiz.add(corpo);
  cena.add(raiz);
  return { raiz, corpo, quem: { raiz, distancia } };
}

describe('a passada por cima do corpo (a transformação do Mago)', () => {
  it('não troca o material enquanto o programa compila, e veste depois da estreia', () => {
    const { estreias, cena, compilar, quadros, terminar } = placa();
    quadros();
    const { quem, corpo } = pessoa(cena);
    const doCorpo = corpo.material;
    const passada = new Passada(estreias, new THREE.ShaderMaterial({ uniforms: { uForca: { value: 1 } } }));

    expect(passada.vestir(quem, [corpo])).toBe(false);
    expect(corpo.material).toBe(doCorpo);
    quadros();
    expect(passada.vestir(quem, [corpo])).toBe(false);
    quadros();
    expect(compilar).toHaveBeenCalledTimes(1);
    expect(corpo.material).toBe(doCorpo); // o pedido troca o material só enquanto compila
    expect(estreias.proxima()).toBeNull(); // nada se desenha, nem num recorte, antes de compilar

    terminar();
    expect(passada.vestir(quem, [corpo])).toBe(false);
    expect(corpo.material).toBe(doCorpo);
    expect(estreias.proxima()?.malha).toBe(corpo);
    expect(passada.vestir(quem, [corpo])).toBe(true);
    const vestido = corpo.material as unknown as THREE.ShaderMaterial;
    expect(vestido).toBeInstanceOf(THREE.ShaderMaterial);
    expect(vestido.uniforms).toBe(passada.material.uniforms); // os mesmos uniformes: o visual é o de sempre
    passada.despir();
    expect(corpo.material).toBe(doCorpo);
    passada.destruir();
  });

  it('no carregamento o pedido e a estreia são na hora', () => {
    const { estreias, cena, terminar } = placa();
    const { quem, corpo } = pessoa(cena);
    const passada = new Passada(estreias, new THREE.MeshBasicMaterial());
    terminar();
    estreias.imediatas = true;
    passada.compilada(quem, [corpo]);
    expect(passada.vestir(quem, [corpo])).toBe(true);
    passada.despir();
  });
});

describe('a roupa de quem chega', () => {
  it('espera compilar, estreia uma peça por vez e só pede de novo o que mudou', () => {
    const { estreias, cena, compilar, quadros, terminar } = placa();
    quadros();
    const { raiz, quem, corpo } = pessoa(cena);
    const capa = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
    raiz.add(capa);
    const programas = new ProgramasDoAtor(estreias, quem);

    programas.conferir('capa');
    quadros();
    expect(programas.incompleto).toBe(true);
    terminar();
    programas.conferir('capa');
    expect(programas.incompleto).toBe(true);
    expect(estreias.proxima()?.malha).toBe(corpo);
    programas.conferir('capa');
    expect(programas.faltam).toEqual([capa]);
    expect(estreias.proxima()?.malha).toBe(capa);
    programas.conferir('capa');
    expect(programas.incompleto).toBe(false);
    expect(compilar).toHaveBeenCalledTimes(2);

    capa.material = new THREE.MeshStandardMaterial({ alphaTest: 0.5 });
    programas.conferir('capa');
    quadros();
    expect(compilar).toHaveBeenCalledTimes(3);
    expect(programas.faltam).toEqual([capa]); // o corpo, já visto, não some
  });

  it('o corpo fica à vista até a peça que o cobre chegar, e some no mesmo quadro', () => {
    const { estreias, cena, quadros, terminar } = placa();
    quadros();
    const { raiz, quem, corpo } = pessoa(cena);
    const manto = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
    raiz.add(manto);
    corpo.visible = false; // a roupa o esconde
    const programas = new ProgramasDoAtor(estreias, quem, (m) => (m === corpo ? PACOTE.corpo : PACOTE.roupa));
    const cobertas = new Map([[corpo, [manto]]]);
    programas.conferir('manto', 0, cobertas);
    expect(corpo.visible).toBe(true);
    expect(programas.semCorpo).toBe(true);
    quadros();
    terminar();
    quadros(); // a roupa só é pedida com o corpo pronto
    programas.conferir('manto', 0, cobertas);
    expect(estreias.proxima()?.malha).toBe(corpo); // o corpo estreia antes da roupa
    programas.conferir('manto', 0, cobertas);
    expect(programas.semCorpo).toBe(false);
    expect(programas.incompleto).toBe(true);
    expect(corpo.visible).toBe(true);
    expect(estreias.proxima()?.malha).toBe(manto);
    programas.conferir('manto', 0, cobertas);
    expect(corpo.visible).toBe(false);
    expect(programas.incompleto).toBe(false);
  });

  it('a peça que a roupa esconde não segura ninguém, e quem saiu da cena perde a vez', () => {
    const { estreias, cena, compilar, quadros, terminar } = placa();
    quadros();
    const { raiz, quem, corpo } = pessoa(cena);
    terminar();
    corpo.visible = false;
    const programas = new ProgramasDoAtor(estreias, quem);
    programas.conferir('');
    quadros();
    expect(programas.incompleto).toBe(false);
    expect(compilar).not.toHaveBeenCalled();
    corpo.visible = true;
    programas.conferir('');
    raiz.removeFromParent();
    quadros();
    expect(compilar).not.toHaveBeenCalled();
    expect(estreias.proxima()).toBeNull();
  });
});

it('a alvorada espera os programas e não muda as luzes da cena (que recompilariam tudo)', () => {
  const { estreias, cena, quadros, terminar } = placa();
  const luz = new LuzAlvorada(estreias);
  cena.add(luz);
  luz.atualizar(new THREE.Vector3(), 1000, 0);
  expect(luz.visible).toBe(false);
  terminar();
  for (let i = 0; i < 20 && !luz.visible; i++) {
    quadros();
    estreias.proxima();
    luz.atualizar(new THREE.Vector3(), 1000, 0);
  }
  expect(luz.visible).toBe(true);
  luz.traverse((o) => { expect(o).not.toBeInstanceOf(THREE.Light); });
  luz.destruir();
});

it('o animal astral só se mostra depois de compilado', async () => {
  let concluir!: () => void;
  const fila = { aquecer: () => new Promise<void>((ok) => { concluir = ok; }) };
  const pacote = Uint8Array.from(readFileSync('src/assets/animais-astrais.bin')).buffer;
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(pacote) }));
  const astrais = new AnimaisAstrais(new THREE.Scene());
  const pedido = astrais.preparar(fila);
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
  // D-241: os quatro vértices do plano seguem quatro, na mesma ordem.
  const ossos = [0, 1, 2, 3].map((k) => [si?.getX(k), si?.getY(k), sw?.getX(k)]);
  expect(ossos).toEqual([[1, 2, 1], [2, 0, 0.25], [0, 1, 0.5], [2, 2, 0.75]]);
});
