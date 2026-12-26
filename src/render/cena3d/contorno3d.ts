// O contorno do jogador atrás de parede, telhado ou árvore (26/12/2026, D-249). Antes, o corpo era desenhado de novo com
// um material azul e o teste de profundidade invertido, contra o mesmo buffer em que ele já estava: as costas e as
// camadas de dentro ficam mais longe que a pele da frente, passavam no teste e somavam a tinta uma por cima da outra. O
// personagem à vista ficava azulado, e o urso do Druida, quase branco.
// Aqui o corpo responde primeiro, pixel a pixel, se alguma parte dele está à vista. Ele é desenhado mais uma vez, sem
// pintar nada, com os próprios materiais (os mesmos programas do quadro: nada compila, e a capa que o vento leva cai no
// mesmo lugar), e só anota no estêncil:
//   - VISTO: alguma camada passou no teste de profundidade; dali o pixel não sai mais, em qualquer ordem de desenho;
//   - acima de VISTO: o corpo está ali, e todas as camadas dele têm outra coisa na frente;
//   - zero: o corpo não está ali (o quadro começa assim).
// Depois, no mesmo desenho, um retângulo do tamanho da tela pinta só os cobertos, uma vez cada um.

import * as THREE from 'three';
import { daMalha, PACOTE } from './fila-de-programas';
import type { Estreias, Presente } from './programas-fora';

const VISTO = 1;
const COR = 0x9fc8ff;
/** A média do que as camadas do corpo humano somavam (0,38 cada uma): o contorno se lê no muro claro de dia. */
const OPACIDADE = 0.48;
/** Quanto (unidades) o corpo se adianta para a câmera na marca: a sola que afunda no chão não está coberta por ele. */
const FOLGA = 0.15;

/**
 * Tudo o que o ator escreve na profundidade entra na marca, qualquer que seja a mistura: fora dela, cobriria o próprio dono.
 * O brilho, o vidro e a fumaça não escrevem, e o contorno não os desenha.
 */
const ehCorpo = (m: THREE.Material): boolean => m.depthWrite;

export class Contorno3d {
  /** O retângulo, na cena e fora do desenho principal. O grupo o põe depois de tudo o que o ator tem. */
  readonly tela = new THREE.Group();
  private readonly malha: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly quem: Presente = { raiz: this.tela, distancia: 0 };
  /** Os materiais emprestados do ator, com o `colorWrite` de cada um. */
  private readonly emprestados = new Map<THREE.Material, boolean>();

  /** `comEstencil`: o contexto tem o buffer. Sem ele todo teste passa, e o retângulo pintaria a tela inteira. */
  constructor(private readonly estreias: Estreias, cena: THREE.Scene, private readonly comEstencil: boolean) {
    this.malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      // O teste do WebGL é "referência < estêncil".
      stencilWrite: true, stencilFunc: THREE.LessStencilFunc, stencilRef: VISTO,
      uniforms: { uCor: { value: new THREE.Color(COR) }, uOpacidade: { value: OPACIDADE } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform vec3 uCor;
        uniform float uOpacidade;
        void main() {
          gl_FragColor = vec4(uCor, uOpacidade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.malha.frustumCulled = false;
    this.tela.renderOrder = 1e6;
    this.tela.visible = false;
    this.tela.add(this.malha);
    cena.add(this.tela);
  }

  /** O programa do retângulo já compilou? Se não, entra na fila, sem esperar. */
  compilado(): boolean {
    if (!this.comEstencil) return true;
    const { programas } = this.estreias;
    if (programas.pronto(this.malha, this.malha.material)) return true;
    programas.pedir(this.quem, this.malha, this.malha.material, PACOTE.detalhe);
    return false;
  }

  /** O retângulo já pode ser desenhado sem parar a página? */
  pronto(): boolean {
    return this.comEstencil && this.estreias.pronta(this.quem, this.malha, PACOTE.detalhe);
  }

  /**
   * Com `malhas` (o ator inteiro) emprestando os materiais para a marca, `desenhar` as desenha junto com `tela`, pela
   * mesma `camera` (ortográfica). As peças que não são corpo também não pintam: já foram desenhadas no quadro.
   */
  comMarca(malhas: readonly THREE.Mesh[], camera: THREE.Camera, desenhar: () => void): void {
    for (const malha of malhas) {
      for (const m of daMalha(malha)) {
        if (this.emprestados.has(m)) continue;
        this.emprestados.set(m, m.colorWrite);
        m.colorWrite = false;
        if (!ehCorpo(m)) continue;
        m.stencilWrite = true;
        m.stencilFunc = THREE.NotEqualStencilFunc;
        m.stencilRef = VISTO;
        m.stencilZPass = THREE.ReplaceStencilOp;
        // De zero para 255, 254...: nunca chega a VISTO.
        m.stencilZFail = THREE.DecrementWrapStencilOp;
      }
    }
    const projecao = camera.projectionMatrix.elements, fundo = projecao[14];
    projecao[14] += projecao[10] * FOLGA;
    this.tela.visible = true;
    try {
      desenhar();
    } finally {
      projecao[14] = fundo;
      this.tela.visible = false;
      for (const [m, pinta] of this.emprestados) {
        m.colorWrite = pinta;
        m.stencilWrite = false;
      }
      this.emprestados.clear();
    }
  }

  destruir(): void {
    this.tela.removeFromParent();
    this.malha.geometry.dispose();
    this.malha.material.dispose();
  }
}
