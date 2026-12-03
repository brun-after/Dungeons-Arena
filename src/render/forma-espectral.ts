import { type Container, defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';
import { msDe } from '../core/tempo';
import type { EfeitoAtivo } from '../entities/entidade';

type Portador = {
  morto: boolean;
  efeitos: readonly Pick<EfeitoAtivo, 'tipo' | 'habilidadeId' | 'inicioTick' | 'ateTick' | 'formaEspectral'>[];
};

function efeitoDaForma(portador: Portador, tick: number) {
  if (portador.morto) return undefined;
  for (const e of portador.efeitos) {
    if (e.tipo !== 'fantasma' || e.ateTick <= tick) continue;
    // O mesmo status pode ser renovado por outra magia. A janela da postura continua sendo a sua.
    const janela = e.formaEspectral ?? (e.habilidadeId === 'postura_trevas' ? e : undefined);
    if (janela && janela.inicioTick <= tick && tick < janela.ateTick) {
      return { inicioTick: janela.inicioTick, ateTick: Math.min(e.ateTick, janela.ateTick) };
    }
  }
  return undefined;
}

export function formaEspectralAtiva(portador: Portador, tick: number): boolean {
  return !!efeitoDaForma(portador, tick);
}

// O Pixi recebe o corpo inteiro sobre transparência, inclusive as mãos e armas. Os deslocamentos
// amostram o recorte da pose atual. O alfa pré-multiplicado mantém cabelo e bordas finas legíveis.
const FRAGMENTO = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
// O vertex padrão do Pixi compartilha esse uniform em highp. O WebGL exige precisão idêntica.
uniform highp vec4 uInputSize;
uniform vec4 uInputClamp;
uniform vec2 uEco;
uniform float uForca;

vec4 corpoEm(vec2 deslocamento) {
    vec2 uv = clamp(vTextureCoord - deslocamento * uInputSize.zw, uInputClamp.xy, uInputClamp.zw);
    return texture(uTexture, uv);
}

void main() {
    vec4 corpo = corpoEm(vec2(0.0));
    vec3 pigmento = corpo.rgb / max(corpo.a, 0.001);
    float luz = dot(pigmento, vec3(0.26, 0.57, 0.17));
    vec3 gelo = mix(vec3(0.13, 0.31, 0.47), vec3(0.83, 1.0, 1.0), luz);

    // Luz rasante na borda da própria malha, com um filete secundário do lado oposto.
    vec2 bisel = vec2(1.2, 1.4) * uForca;
    float recorte = max(0.0, corpo.a - corpoEm(bisel).a);
    vec3 superficie = mix(pigmento, gelo, uForca * 0.82);
    superficie = mix(superficie, vec3(0.80, 1.0, 1.0), recorte * uForca * 0.88);
    float a = corpo.a * (1.0 - 0.36 * uForca);
    vec4 frente = vec4(superficie * a, a);

    vec4 eco = corpoEm(uEco * uForca);
    float luzEco = dot(eco.rgb, vec3(0.26, 0.57, 0.17)) / max(eco.a, 0.001);
    vec3 violeta = mix(vec3(0.37, 0.45, 0.90), vec3(0.77, 0.91, 1.0), luzEco);
    float aEco = eco.a * uForca * 0.47;
    float filete = max(0.0, corpoEm(-bisel).a - corpo.a) * uForca * 0.64;
    vec4 fundo = vec4(vec3(0.52, 0.96, 1.0) * filete, filete);
    fundo += vec4(violeta * aEco, aEco) * (1.0 - filete);
    finalColor = frente + fundo * (1.0 - frente.a);
}
`;

function criarFiltro() {
  const grupo = new UniformGroup({
    uForca: { value: 1, type: 'f32' },
    uEco: { value: new Float32Array(2), type: 'vec2<f32>' },
  });
  const filtro = new Filter({
    glProgram: GlProgram.from({ name: 'forma-espectral', vertex: defaultFilterVert, fragment: FRAGMENTO }),
    resources: { espectro: grupo },
    resolution: 'inherit',
    padding: 12,
  });
  return { filtro, uniformes: grupo.uniforms };
}

// O getter do Pixi devolve undefined até a instalação do primeiro filtro.
function filtrosDo(corpo: { readonly filters?: readonly Filter[] }): readonly Filter[] {
  return corpo.filters ?? [];
}

/** Uma instância por corpo Pixi. A posição é a dos pés no mundo projetado, antes da câmera. */
export class FormaEspectral {
  private material: ReturnType<typeof criarFiltro> | undefined;
  private x = 0;
  private y = 0;
  private instante = -Infinity;

  constructor(private readonly corpo: Container) {}

  atualizar(portador: Portador, tickVisual: number, pos: { x: number; y: number }, agoraMs: number, movimentoReduzido: boolean): void {
    const efeito = efeitoDaForma(portador, tickVisual);
    if (!efeito) {
      if (this.material) this.destruir();
      return;
    }
    if (!this.material) {
      this.material = criarFiltro();
      this.corpo.filters = [...filtrosDo(this.corpo), this.material.filtro];
    }
    const u = this.material.uniformes;
    const intervalo = agoraMs - this.instante;
    this.instante = agoraMs;
    const distancia = Math.hypot(this.x - pos.x, this.y - pos.y);
    if (movimentoReduzido || intervalo < 0 || intervalo > 200 || distancia > 32) {
      // Um corte de câmera, teleporte ou reentrada não estica a figura através da tela.
      this.x = pos.x;
      this.y = pos.y;
    } else {
      const retencao = Math.exp(-intervalo / 64);
      const limite = retencao * Math.min(1, 7 / Math.max(1, distancia));
      this.x = pos.x + (this.x - pos.x) * limite;
      this.y = pos.y + (this.y - pos.y) * limite;
    }
    u.uEco[0] = (movimentoReduzido ? -1.8 : -3.1) + this.x - pos.x;
    u.uEco[1] = (movimentoReduzido ? -0.7 : -1.2) + this.y - pos.y;
    // A primeira e a última passagem de luz ocorrem dentro da janela do estado. Em movimento
    // reduzido o tratamento é estável até o último tick, inclusive quando o portador anda.
    const entrada = msDe(tickVisual - efeito.inicioTick) / 150;
    const saida = msDe(efeito.ateTick - tickVisual) / 220;
    u.uForca = movimentoReduzido ? 1 : Math.min(1, 0.28 + entrada, saida);
  }

  destruir(): void {
    if (!this.material) return;
    const { filtro } = this.material;
    this.corpo.filters = filtrosDo(this.corpo).filter(f => f !== filtro);
    filtro.destroy();
    this.material = undefined;
    this.instante = -Infinity;
  }
}
