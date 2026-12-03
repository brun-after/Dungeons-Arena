import { Container, defaultFilterVert, Filter, GlProgram, Graphics, UniformGroup } from 'pixi.js';
import { janelasDaPostura } from '../combat/posturas-elementais';
import type { EfeitoAtivo } from '../entities/entidade';

type Efeito = Pick<EfeitoAtivo, 'tipo' | 'habilidadeId' | 'posturasAte' | 'valor' | 'ateTick'>;
export const SINAL = { fogo: 1, couraca: 2, botas: 4, marcha: 8, punhos: 16, manto: 32 } as const;

export function sinaisDasPosturas(efeitos: readonly Efeito[], tick: number): number {
  let sinais = 0;
  for (const e of efeitos) {
    if (e.ateTick <= tick) continue;
    const j = janelasDaPostura(e);
    if (!j) continue;
    if ((j.postura_fogo ?? 0) > tick && e.tipo === 'bonus_dano') sinais |= SINAL.fogo;
    if ((j.postura_terra ?? 0) > tick) {
      if (e.tipo === 'escudo' && e.valor > 0) sinais |= SINAL.couraca;
      if (e.tipo === 'atolado') sinais |= SINAL.botas;
    }
    if ((j.postura_raio ?? 0) > tick) {
      if (e.tipo === 'acelerado') sinais |= SINAL.marcha;
      if (e.tipo === 'ab_recarga') sinais |= SINAL.punhos;
    }
    if ((j.postura_sagrado ?? 0) > tick && (e.tipo === 'bonus_dano' || e.tipo === 'cura_periodica')) sinais |= SINAL.manto;
  }
  return sinais;
}

// O recorte alfa é o da pose equipada. O fogo atinge as mãos e a borda da arma disponível,
// e a couraça mineral preserva o relevo do rosto e as peças de equipamento.
const FRAGMENTO = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform vec4 uInputClamp;
uniform vec4 uMateria;
uniform float uTempo;
uniform float uPunhos;
void main() {
    vec2 uv = vTextureCoord;
    vec4 corpo = texture(uTexture, uv);
    vec2 q = (uv-uInputClamp.xy) / max(vec2(0.001), uInputClamp.zw-uInputClamp.xy);
    vec3 pigmento = corpo.rgb / max(corpo.a, 0.001);
    float luz = dot(pigmento, vec3(0.26, 0.58, 0.16));
    float lado = abs(q.x - 0.5);
    vec2 placa = q * vec2(6.0, 9.0);
    placa.x += mod(floor(placa.y), 2.0) * 0.48 + placa.y * 0.22;
    vec2 junta = abs(fract(placa) - 0.5);
    float veio = smoothstep(0.42, 0.50, max(junta.x, junta.y));
    float relevo = smoothstep(0.05, 0.78, luz);
    vec3 granito = mix(vec3(0.14,0.19,0.25), vec3(0.87,0.90,0.86), relevo);
    granito -= veio * 0.19;
    float quina = max(0.0, corpo.a - texture(uTexture, clamp(uv-uInputSize.zw*1.45, uInputClamp.xy, uInputClamp.zw)).a);
    granito = mix(granito, vec3(0.86,0.91,1.0), quina * 0.83);
    float botas = smoothstep(0.55, 0.66, q.y) * uMateria.z;
    pigmento = mix(pigmento, granito, max(uMateria.y * 0.87, botas));
    // Duas nervuras talhadas em cada caneleira, acima do aro de equipe e recortadas à perna.
    float canela = smoothstep(0.53,0.60,q.y) * (1.0-smoothstep(0.83,0.89,q.y)) * botas;
    float nivel = q.y - min(0.12,lado) * 0.45;
    float crista = max(1.0-smoothstep(0.006,0.018,abs(nivel-0.62)),1.0-smoothstep(0.006,0.018,abs(nivel-0.72)));
    pigmento = mix(pigmento, vec3(0.89,0.86,0.69), canela * crista);
    float pulso = 0.75 + 0.25 * sin(uTempo * 4.2 + q.y * 12.0);
    float manga = smoothstep(0.12, 0.32, lado) * (1.0-smoothstep(0.17, 0.39, abs(q.y-0.52)));
    float calor = manga * uMateria.x;
    vec3 brasa = mix(vec3(0.73,0.15,0.035), vec3(1.0,0.86,0.36), min(1.0, luz*1.3 + pulso*0.22));
    pigmento = mix(pigmento, brasa, calor);
    // Ramos curtos do esterno até os punhos. O circuito não sai em direção a uma vítima.
    float circuito = 0.23 + lado * 0.62 + abs(fract(lado * 10.0) - 0.5) * 0.047;
    float trecho = 1.0-smoothstep(0.20,0.35,abs(lado-0.16)*8.0);
    float pulsos = smoothstep(0.27,0.31,lado);
    float esterno = 1.0-smoothstep(0.055,0.09,lado);
    float fio = (1.0-smoothstep(0.005, 0.019, abs(q.y-circuito))) * max(esterno,max(trecho,pulsos)) * uPunhos;
    pigmento = mix(pigmento, vec3(1.0,0.94,0.59), fio);
    float calcanhar = smoothstep(0.76, 0.9, q.y) * uMateria.w;
    pigmento = mix(pigmento, vec3(0.84,0.96,1.0), calcanhar*0.62);
    // Uma língua cresce da borda de cada mão ou arma desenhada naquele quadro.
    vec2 acima = vec2(sin(q.x*68.0+uTempo*4.0)*1.3, 2.6+pulso*1.8) * uInputSize.zw;
    float lingua = max(0.0, texture(uTexture, clamp(uv+acima,uInputClamp.xy,uInputClamp.zw)).a-corpo.a) * calor;
    finalColor = vec4(pigmento*corpo.a + vec3(1.0,0.50,0.075)*lingua, corpo.a+lingua);
}`;

function criarMaterial() {
  const grupo = new UniformGroup({
    uMateria: { value: new Float32Array(4), type: 'vec4<f32>' },
    uTempo: { value: 0, type: 'f32' }, uPunhos: { value: 0, type: 'f32' },
  });
  const filtro = new Filter({ glProgram: GlProgram.from({ name: 'posturas-elementais', vertex: defaultFilterVert, fragment: FRAGMENTO }),
    resources: { postura: grupo }, resolution: 'inherit', padding: 4 });
  return { filtro, u: grupo.uniforms };
}

// O getter do Pixi é indefinido até o primeiro filtro, apesar da assinatura de Container.
function filtrosDo(corpo: { readonly filters?: readonly Filter[] }): readonly Filter[] {
  return corpo.filters ?? [];
}

/** Camadas do próprio ator, acompanhando a câmera, a visibilidade e o tamanho do corpo. */
export class PosturasElementais {
  private material: ReturnType<typeof criarMaterial> | undefined;
  private desenho: Graphics | undefined;

  constructor(private readonly corpo: Container, private readonly palco: Container) {}

  atualizar(efeitos: readonly Efeito[], tick: number, topo: number, andando: boolean, reduzido: boolean, agora: number): void {
    const sinais = sinaisDasPosturas(efeitos, tick);
    const materia = sinais & ~SINAL.manto;
    if (materia) {
      if (!this.material) {
        this.material = criarMaterial();
        this.corpo.filters = [...filtrosDo(this.corpo), this.material.filtro];
      }
      const u = this.material.u;
      u.uMateria.set([sinais & SINAL.fogo ? 1 : 0, sinais & SINAL.couraca ? 1 : 0,
        sinais & SINAL.botas ? 1 : 0, sinais & SINAL.marcha ? 1 : 0]);
      u.uPunhos = sinais & SINAL.punhos ? 1 : 0;
      u.uTempo = reduzido ? 0 : (agora % 10000) / 1000;
    } else if (this.material) this.retirarMaterial();
    const manto = !!(sinais & SINAL.manto);
    const rastro = !!(sinais & SINAL.marcha) && andando;
    if (!manto && !rastro) {
      if (this.desenho) this.desenho.visible = false;
      return;
    }
    if (!this.desenho) {
      this.desenho = new Graphics();
      this.palco.addChildAt(this.desenho, this.palco.getChildIndex(this.corpo));
    }
    const g = this.desenho;
    g.visible = true;
    g.clear();
    const h = Math.max(12, -topo);
    g.scale.set(h / 40);
    const brisa = reduzido ? 0 : Math.sin(agora / 480) * 1.2;
    for (const lado of [-1, 1]) {
      if (manto) {
        const ponta = lado * (15 + brisa);
        g.poly([lado*3,-29,lado*9,-27,ponta,-15,ponta+lado*2,-7,lado*8,-11,lado*3,-20]).fill({color:0xdc8e3f,alpha:.86});
        g.poly([lado*5,-28,lado*9,-26,ponta,-12,lado*10,-16]).fill({color:0xffe598,alpha:.95});
        g.moveTo(lado*6,-26).lineTo(lado*10,-17).lineTo(ponta,-7).stroke({color:0xffedaf,width:1.15});
      }
      if (rastro) g.moveTo(lado*5,-4).lineTo(lado*8,0).lineTo(lado*10,-2).lineTo(lado*13,1)
        .stroke({color:0xffea87,width:1.2,alpha:.86});
    }
  }

  private retirarMaterial(): void {
    if (!this.material) return;
    const filtro = this.material.filtro;
    this.corpo.filters = filtrosDo(this.corpo).filter(f => f !== filtro);
    filtro.destroy();
    this.material = undefined;
  }

  destruir(): void {
    this.retirarMaterial();
    this.desenho?.destroy();
    this.desenho = undefined;
  }
}
