import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Contorno3d } from '../../src/render/cena3d/contorno3d';
import { FilaDeProgramas, type Renderizador } from '../../src/render/cena3d/fila-de-programas';
import { Estreias } from '../../src/render/cena3d/programas-fora';

// 26/12/2026 (D-249): o contorno do jogador só onde outra coisa o cobre, uma vez por pixel.
function montar(comEstencil = true) {
  let prontos = false;
  const programas = new Map<THREE.Material, Map<string, { id: number; isReady: () => boolean }>>();
  const renderer = {
    compile: (raiz: THREE.Object3D) => { raiz.traverse((o) => { if (o instanceof THREE.Mesh) programas.set(o.material as THREE.Material, new Map([['p', { id: 1, isReady: () => prontos }]])); }); },
    properties: { get: (m: THREE.Material) => ({ programs: programas.get(m) }) },
  } as unknown as Renderizador;
  const cena = new THREE.Scene();
  const estreias = new Estreias(new FilaDeProgramas(renderer, new THREE.Camera(), cena));
  return { cena, estreias, contorno: new Contorno3d(estreias, cena, comEstencil), terminar: () => { prontos = true; } };
}

const camera = () => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160);
const retangulo = (c: Contorno3d) => (c.tela.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>).material;

/** Um pixel, com as contas do WebGL: as camadas do corpo (a profundidade de cada uma) contra a que o quadro deixou. */
function pinta(corpo: THREE.Material, tela: THREE.Material, camadas: readonly number[], cena: number): boolean {
  let s = 0;
  const op = (o: THREE.StencilOp) => {
    if (o === THREE.ReplaceStencilOp) s = corpo.stencilRef;
    else if (o === THREE.DecrementWrapStencilOp) s = (s + 255) % 256;
    else expect(o).toBe(THREE.KeepStencilOp);
  };
  expect(corpo.stencilFunc).toBe(THREE.NotEqualStencilFunc);
  expect(corpo.depthFunc).toBe(THREE.LessEqualDepth);
  for (const z of camadas) {
    if (s === corpo.stencilRef) op(corpo.stencilFail);
    else op(z <= cena ? corpo.stencilZPass : corpo.stencilZFail);
  }
  expect(tela.stencilFunc).toBe(THREE.LessStencilFunc);
  return tela.stencilRef < s;
}

describe('o contorno do jogador atrás do que o cobre', () => {
  it('pinta só o pixel em que todas as camadas do corpo estão cobertas, em qualquer ordem', () => {
    const { contorno } = montar();
    const corpo = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
    contorno.comMarca([corpo], camera(), () => {
      const pixel = (camadas: number[], cena: number) => pinta(corpo.material, retangulo(contorno), camadas, cena);
      // À vista: a pele da frente é a profundidade do quadro, e as camadas de dentro estão atrás dela.
      expect(pixel([0.5, 0.6, 0.7, 0.8], 0.5)).toBe(false);
      expect(pixel([0.8, 0.7, 0.6, 0.5], 0.5)).toBe(false);
      expect(pixel([0.7, 0.5, 0.8, 0.6], 0.5)).toBe(false);
      // Um muro na frente de tudo; e nada onde o corpo não está.
      expect(pixel([0.5], 0.2)).toBe(true);
      expect(pixel([0.8, 0.5, 0.7, 0.6], 0.2)).toBe(true);
      expect(pixel([], 0.2)).toBe(false);
    });
    contorno.destruir();
  });

  it('empresta os materiais do corpo sem pintar e os devolve como estavam, mesmo se o desenho falha', () => {
    const { contorno, cena } = montar();
    const pele = new THREE.MeshStandardMaterial(), brilho = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    // Um molde: não se vê, mas escreve profundidade, com outra mistura. Fora da marca, cobriria o próprio dono.
    const oculto = new THREE.MeshBasicMaterial({ colorWrite: false, blending: THREE.CustomBlending });
    const g = new THREE.PlaneGeometry();
    // A mesma pele em duas malhas: a segunda não pode guardar o valor já trocado.
    const malhas = [new THREE.Mesh(g, pele), new THREE.Mesh(g, [pele, brilho]), new THREE.Mesh(g, oculto)] as THREE.Mesh[];
    const versoes = [pele, brilho, oculto].map((m) => m.version);
    const cam = camera(), projecao = cam.projectionMatrix.clone();
    const ponto = new THREE.Vector3(0, 0, -20), antes = ponto.clone().applyMatrix4(cam.projectionMatrix).z;
    expect(() => {
      contorno.comMarca(malhas, cam, () => {
        expect(contorno.tela.visible).toBe(true);
        expect([pele.colorWrite, brilho.colorWrite]).toEqual([false, false]);
        expect([pele.stencilWrite, brilho.stencilWrite, oculto.stencilWrite]).toEqual([true, false, true]);
        // A folga: a sola que afunda no chão não conta como coberta.
        expect(ponto.clone().applyMatrix4(cam.projectionMatrix).z).toBeLessThan(antes);
        throw new Error('contexto perdido');
      });
    }).toThrow('contexto perdido');
    expect([pele, brilho, oculto].map((m) => [m.colorWrite, m.stencilWrite])).toEqual([[true, false], [true, false], [false, false]]);
    // Nenhum material muda de programa.
    expect([pele, brilho, oculto].map((m) => m.version)).toEqual(versoes);
    expect(cam.projectionMatrix.equals(projecao)).toBe(true);
    expect(contorno.tela.visible).toBe(false);
    contorno.destruir();
    expect(cena.children).toHaveLength(0);
  });

  it('espera o programa do retângulo, e sem estêncil no contexto nunca é desenhado', () => {
    const { contorno, estreias, terminar } = montar();
    expect(contorno.compilado()).toBe(false);
    expect(contorno.pronto()).toBe(false);
    terminar();
    expect(contorno.compilado()).toBe(true);
    expect(contorno.pronto()).toBe(false); // falta a estreia, com o grupo fora do desenho principal
    expect(estreias.proxima()).not.toBeNull();
    expect(contorno.pronto()).toBe(true);

    const sem = montar(false);
    sem.terminar();
    expect(sem.contorno.compilado()).toBe(true); // não segura a entrada de ninguém
    expect(sem.contorno.pronto()).toBe(false);
    expect(readFileSync('src/render/cena3d/palco3d.ts', 'utf8')).toMatch(/WebGLRenderer\(\{[^}]*stencil: true/);
  });
});
