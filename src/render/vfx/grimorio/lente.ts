import { type Container, defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';
import { espacoDo, projetarLente, REFRACAO } from './espaco';

// O getter do Pixi pode retornar undefined até a primeira atribuição.
function filtros(atuais: readonly Filter[] | undefined): readonly Filter[] {
  return atuais ?? [];
}

function criar() {
  const grupo = new UniformGroup({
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
      vec2 uv = vTextureCoord + dobra(p, uA, uB, uC) * uInputSize.zw;
      finalColor = texture(uTexture, clamp(uv, uInputClamp.xy, uInputClamp.zw));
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

  constructor(private readonly mundo: Container) {}

  quadro(): void {
    const lentes = espacoDo(this.mundo).lentes;
    if (!lentes.length) { this.retirar(); return; }
    const { filtro, u } = this.material ??= criar();
    projetarLente(this.mundo, lentes[0], u.uA);
    projetarLente(this.mundo, lentes[1], u.uB);
    projetarLente(this.mundo, lentes[2], u.uC);
    if (!this.ligada) {
      this.mundo.filters = [...filtros(this.mundo.filters), filtro];
      this.ligada = true;
    }
  }

  private retirar(): void {
    if (!this.ligada) return;
    this.mundo.filters = filtros(this.mundo.filters).filter(f => f !== this.material?.filtro);
    this.ligada = false;
  }

  destruir(): void {
    this.retirar();
    this.material?.filtro.destroy();
  }
}
