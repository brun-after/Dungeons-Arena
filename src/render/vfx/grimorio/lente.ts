import { type Container, defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';
import { espacoDo, projetarLente, REFRACAO } from './espaco';

// O getter do Pixi pode retornar undefined até a primeira atribuição.
function filtros(atuais: readonly Filter[] | undefined): readonly Filter[] {
  return atuais ?? [];
}

function criar() {
  const grupo = new UniformGroup({
    uVortices: { value: new Float32Array(3), type: 'vec3<f32>' },
    uA: { value: new Float32Array(4), type: 'vec4<f32>' },
    uB: { value: new Float32Array(4), type: 'vec4<f32>' },
    uC: { value: new Float32Array(4), type: 'vec4<f32>' },
  });
  const fragment = `
    in vec2 vTextureCoord;
    uniform sampler2D uTexture;
    uniform highp vec4 uInputSize;
    uniform highp vec4 uOutputFrame;
    uniform vec4 uInputClamp;
    uniform vec4 uA;
    uniform vec4 uB;
    uniform vec4 uC;
    out vec4 finalColor;
    ${REFRACAO}
    void main() {
      vec2 p = vTextureCoord * uInputSize.xy + uOutputFrame.xy;
      vec4 luz;
      vec2 uv = vTextureCoord + dobra(p, uA, uB, uC, luz) * uInputSize.zw;
      finalColor = refratar(texture(uTexture, clamp(uv, uInputClamp.xy, uInputClamp.zw)), luz);
    }`;
  const filtro = new Filter({
    glProgram: GlProgram.from({ name: 'lente-psiquica', vertex: defaultFilterVert, fragment }),
    resources: { lentes: grupo }, resolution: 'inherit',
  });
  return { filtro, u: grupo.uniforms };
}

export class LenteDoPalco {
  private material?: ReturnType<typeof criar>;
  private ligada = false;

  constructor(private readonly mundo: Container, private readonly cenario: Container) {}

  quadro(): void {
    const lentes = espacoDo(this.mundo).lentes;
    if (!lentes.length) { this.retirar(); return; }
    const { filtro, u } = this.material ??= criar();
    for (let i = 0; i < 3; i++) u.uVortices[i] = lentes[i]?.vortice ?? 0;
    projetarLente(this.mundo, lentes[0], u.uA);
    projetarLente(this.mundo, lentes[1], u.uB);
    projetarLente(this.mundo, lentes[2], u.uC);
    if (!this.ligada) {
      this.cenario.filters = [...filtros(this.cenario.filters), filtro];
      this.ligada = true;
    }
  }

  private retirar(): void {
    if (!this.ligada) return;
    this.cenario.filters = filtros(this.cenario.filters).filter(f => f !== this.material?.filtro);
    this.ligada = false;
  }

  destruir(): void {
    this.retirar();
    this.material?.filtro.destroy();
  }
}
