import * as THREE from 'three';
import { PACOTE } from './fila-de-programas';
import { Passada, ProgramasDoAtor, type Estreias, type Presente } from './programas-fora';

// 24/12/2026 (D-240): a luz do sol era um SpotLight, e uma luz a mais muda o programa de todos os materiais iluminados
// da cena: a vila inteira recompilava no quadro em que o emissário aparecia (5,6 s). A mesma conta (o cone, a queda com
// a distância e o ângulo da superfície) agora é um material que clareia o que já está desenhado: o banho, por cima do
// traje, e a poça no chão. O resultado é o desenho vezes (1 + a luz do sol sobre a luz do lugar).
const LUZ = new THREE.Vector3(0.24, 2.05, 0.28);
/** Quanto a luz do lugar pesa na conta, de dia e com a noite fechada (a de luz3d.ts, em média). */
const LUZ_DO_DIA = 0.9, LUZ_DA_NOITE = 0.16;

function materialDoBanho(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uOrigem: { value: new THREE.Vector3() }, uLuz: { value: LUZ }, uCor: { value: new THREE.Color(0xffdf95) }, uForca: { value: 0 } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vPonto;
      varying vec3 vFace;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vPonto = (modelMatrix * vec4(transformed, 1.)).xyz;
        vFace = inverseTransformDirection(transformedNormal, viewMatrix);
      }`,
    fragmentShader: `
      uniform vec3 uOrigem, uLuz, uCor;
      uniform float uForca;
      varying vec3 vPonto;
      varying vec3 vFace;
      void main() {
        vec3 d = uOrigem + uLuz - vPonto;
        float r = length(d);
        d /= r;
        float cone = smoothstep(cos(.49), cos(.49 * .15), dot(d, normalize(uLuz)));
        float corte = clamp(1. - pow(r / 3.2, 4.), 0., 1.);
        float luz = uForca * cone * pow(r, -1.5) * corte * corte * max(dot(normalize(vFace), d), 0.);
        gl_FragColor = vec4(pow(1. + luz * uCor, vec3(1. / 2.2)) - 1., 0.);
      }`,
  });
}

/** Sol suspenso sobre a coroa. A luz atinge o traje e o chão sem cobrir o corpo. */
export class LuzAlvorada extends THREE.Group {
  /** A luz do sol no traje: a passada desenhada por cima do emissário (vivos3d.ts). */
  readonly banho: Passada<THREE.ShaderMaterial>;
  private readonly poca: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly programas: ProgramasDoAtor;
  private readonly sol = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), new THREE.MeshBasicMaterial({ color: 0xfffbee }));
  private readonly raios = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
    color: 0xffdb73, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }), 24);
  private readonly brilho = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 ponto;
      void main() {
        ponto = uv * 2. - 1.;
        vec4 centro = modelViewMatrix * vec4(0., 0., 0., 1.);
        centro.xy += position.xy;
        gl_Position = projectionMatrix * centro;
      }`,
    fragmentShader: `
      varying vec2 ponto;
      void main() {
        float r = length(ponto);
        float eixo = min(abs(ponto.x), abs(ponto.y));
        float estrela = exp(-eixo * 58.) * (1. - smoothstep(.08, .92, r));
        float intensidade = pow(max(0., 1. - r), 3.) + estrela * .65;
        gl_FragColor = vec4(1., .68, .24, intensidade);
      }`,
  }));
  private readonly matriz = new THREE.Matrix4();

  /** Quem espera na fila dos programas (D-244). */
  readonly quem: Presente = { raiz: this, distancia: 0 };

  constructor(estreias: Estreias) {
    super();
    this.banho = new Passada(estreias, materialDoBanho());
    this.programas = new ProgramasDoAtor(estreias, this.quem, () => PACOTE.detalhe);
    this.poca = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8).rotateX(-Math.PI / 2), this.banho.material);
    this.poca.position.y = 0.015;
    this.add(this.poca, this.sol, this.raios, this.brilho);
    this.raios.frustumCulled = false;
    this.visible = false;
  }

  /** `escuro`: 0 de dia, 1 com a noite fechada (a mesma luz do sol aparece mais onde há menos luz). */
  atualizar(origem: THREE.Vector3, ms: number, escuro: number): void {
    this.position.copy(origem);
    this.programas.conferir('sol');
    this.visible = !this.programas.incompleto;
    const t = ms / 1000;
    const u = this.banho.material.uniforms;
    (u.uOrigem?.value as THREE.Vector3).copy(origem);
    if (u.uForca) u.uForca.value = (4 + 0.45 * Math.sin(t * 3)) / Math.PI / (LUZ_DO_DIA + (LUZ_DA_NOITE - LUZ_DO_DIA) * escuro);
    this.sol.position.y = 1.68 + 0.035 * Math.sin(t * 2);
    this.brilho.position.copy(this.sol.position);
    this.sol.rotation.y = t;
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 6 + t * 0.32;
      const f = (i * 0.618 + t * 0.45) % 1;
      const raio = i < 12 ? 0.21 : 0.19 + 0.29 * f;
      const largura = i < 12 ? 0.018 : 0.015 * Math.sin(f * Math.PI);
      const h = i < 12 ? (i % 2 ? 0.045 : 0.09) : largura * 4;
      this.matriz.makeScale(largura, h, largura);
      this.matriz.setPosition(Math.cos(a) * raio, this.sol.position.y - (i < 12 ? 0 : f * 1.44), Math.sin(a) * raio);
      this.raios.setMatrixAt(i, this.matriz);
    }
    this.raios.instanceMatrix.needsUpdate = true;
  }

  destruir(): void {
    this.removeFromParent();
    this.banho.destruir();
    this.poca.geometry.dispose();
    this.raios.dispose();
    for (const m of [this.sol, this.raios, this.brilho]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
