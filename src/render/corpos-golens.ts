import { Container, defaultFilterVert, Filter, GlProgram, Graphics, Sprite, UniformGroup } from 'pixi.js';
import type { Golem } from '../combat/mago';
import type { EstadoJogo } from '../core/estado';
import { CELULA_PX } from './camera-calculo';
import { COS_ELEVACAO } from './cena3d/escala';
import { marcarCorpo } from './golem';
import { maoNoQuadro, type AtlasDePersonagens } from './personagens-3d';
import { centroDaCelula, type Projecao } from './projecao';
import { direcaoDoAngulo, quadroDoEstado } from './quadros-personagem';
import { tempoDoEncanto } from './selos-mago';
import { pedidoDoGolem } from './vivos/golem-vivo';
import { alturaDoGolem } from './altura-golem';
import { fios2d } from './golem2d';
import type { PalcoDosVivos } from './vivos/palco-vivo';

// No Pixi o pavio desenhado a cada quadro alimenta o filtro de fogo.
// Só o anjo usa o atlas animado do Mago, com a luz se apagando nas pernas.
const fragmento = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
uniform vec3 uCorpo;
uniform float uTempo;

float semente(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x+q.y)*q.z);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f*(3.-2.*f);
  return mix(mix(semente(i),semente(i+vec2(1,0)),f.x),
             mix(semente(i+vec2(0,1)),semente(i+vec2(1,1)),f.x),f.y);
}

// A silhueta animada alimenta o fogo. Cada fragmento procura brasas abaixo
// de si, com turbulência crescente à medida que se afasta do corpo.
vec4 queimar(float a, float h) {
  vec2 uv = vTextureCoord/uInputClamp.zw;
  vec2 p = vec2(uv.x*13.,h*5.-uTempo*4.5);
  float n = .69*ruido(p)+.31*ruido(p*2.4+3.);
  float calor = a*.79;
  for (int i=0; i<7; ++i) {
    float u = float(i)/6.;
    float vento = (ruido(p+u)-.5)*(.09+.26*u);
    vec2 base = uv + vec2(vento, (.008+u*.4)/uCorpo.y);
    float combustivel = texture(uTexture,clamp(base*uInputClamp.zw,uInputClamp.xy,uInputClamp.zw)).a;
    calor = max(calor, combustivel*(1.-.82*u));
  }
  for (int lado=-1; lado<=1; lado+=2) {
    vec2 borda = uv + vec2(float(lado)*(.022+.055*n),.046/uCorpo.y);
    calor = max(calor, .93*texture(uTexture,clamp(borda*uInputClamp.zw,uInputClamp.xy,uInputClamp.zw)).a);
  }
  float intensidade = max(0., calor*(.57+n) - .08);
  float chama = smoothstep(.09,.58,intensidade);
  vec3 fogo = mix(vec3(.85,.035,.002),vec3(1.,.39,.01),smoothstep(.19,.8,intensidade));
  fogo = mix(fogo,vec3(1.,.95,.45),smoothstep(.72,1.19,intensidade));
  vec3 carvao = vec3(.016,.006,.004);
  float frente = a*(1.-smoothstep(.38,.77,n));
  return vec4(carvao*frente + fogo*chama*(1.-frente), frente+chama*(1.-frente));
}
void main() {
  vec4 original = texture(uTexture, vTextureCoord);
  float l = dot(original.rgb, vec3(.26,.57,.17)) / max(.001,original.a);
  float h = (uCorpo.x - vTextureCoord.y / uInputClamp.w) * uCorpo.y;
  float a = original.a;
  if (uCorpo.z == 0.) {
    finalColor = queimar(a,h);
    return;
  }
  a *= .73 * smoothstep(.14,.62,h);
  vec3 cor = mix(vec3(.61,.74,.94),vec3(1.,.96,.73),min(1.,l*2.));
  finalColor = vec4(cor*a,a);
}
`;

function criar(g: Golem, camada: Container, ancora: number, alturas: number) {
  const fogo = g.elemento === 'fogo';
  const grupo = new UniformGroup({
    uTempo: { value: 0, type:'f32' },
    uCorpo: { value: new Float32Array([ancora,alturas,fogo ? 0 : 6]), type:'vec3<f32>' },
  });
  const filtro = new Filter({ glProgram:GlProgram.from({name:'golem',vertex:defaultFilterVert,fragment:fragmento}),
    resources:{ forja:grupo }, resolution:'inherit' });
  const raiz = camada.addChild(new Container());
  const ator = raiz.addChild(new Sprite());
  const pavio = fogo ? raiz.addChild(new Graphics()) : null;
  (pavio ?? ator).filters = [filtro];
  const espada = g.elemento === 'sagrado' ? raiz.addChild(new Graphics()
    .poly([-3,0,-3,-34,0,-44,3,-34,3,0]).fill(0xffcf5a)
    .poly([-1.5,0,-1.5,-34,0,-44,1.5,-34,1.5,0]).fill(0xffffed)
    .moveTo(-7,-4).lineTo(7,-4).stroke({width:2.5,color:0xffdc68})) : null;
  return { raiz, ator, espada, pavio, filtro, uniformes:grupo.uniforms };
}

export class CorposDosGolens {
  private readonly figuras = new Map<string, ReturnType<typeof criar>>();

  desenhar(estado: EstadoJogo, camada: Container, proj: Projecao, reduzido: boolean, vivos?: PalcoDosVivos | null,
    atlas?: AtlasDePersonagens | null, oculto?: (x:number,y:number)=>boolean) {
    if (!estado.encantos && !this.figuras.size) return;
    for (const f of this.figuras.values()) f.raiz.visible = false;
    for (const g of estado.encantos ?? []) {
      if (g.tipo !== 'golem' || g.ateTick <= estado.tick) continue;
      if (oculto?.(g.x,g.y)) { marcarCorpo(g,estado.tick,true); continue; }
      const pedido = pedidoDoGolem(g,estado.tick,reduzido);
      const { t, alfa } = tempoDoEncanto(g,estado.tick,reduzido);
      if (!pedido) {
        if (g.elemento === 'fogo' && !vivos?.aparencia) {
          const centro = centroDaCelula(g.x,g.y);
          const pt = proj.projetar(centro.x,centro.y);
          let f = this.figuras.get(g.corpoId);
          if (!f) {
            f = criar(g,camada,1.1/1.5,1.5);
            this.figuras.set(g.corpoId,f);
          }
          if (!f.pavio) continue;
          const k = alturaDoGolem(g)*CELULA_PX*COS_ELEVACAO;
          f.uniformes.uTempo = reduzido ? .35 : t+g.id%17;
          f.raiz.visible = true;
          f.raiz.alpha = alfa;
          f.raiz.position.set(pt.x,pt.y);
          f.raiz.zIndex = pt.z;
          // A folga ao redor dos fios recebe as línguas de fogo.
          f.pavio.clear().rect(-k*.55,-1.4*k,k*1.1,k*1.5).fill({alpha:0});
          fios2d(f.pavio,g,estado.tick,t,reduzido,0,0,k,1);
          marcarCorpo(g,estado.tick);
        }
        continue;
      }
      if (vivos?.aparencia) {
        const alturaPx = reduzido ? 0 : -1.4*alturaDoGolem(g)*CELULA_PX*COS_ELEVACAO*Math.max(0,1-t*2.8);
        if (vivos.pedir(pedido,{ x:g.x, y:g.y, escala:1, alturaPx })) marcarCorpo(g,estado.tick);
        continue;
      }
      if (!atlas || proj.visao !== 'iso') continue;
      const { modelo, estado: pose, angulo, tempoMs, fracao } = pedido;
      const dir = direcaoDoAngulo(angulo);
      const i = quadroDoEstado(pose,atlas.quadrosDe(modelo,pose),tempoMs,fracao);
      const textura = atlas.quadro(modelo,pose,dir,i);
      const m = atlas.medidas(modelo);
      if (!textura || !m) continue;
      let f = this.figuras.get(g.corpoId);
      if (!f) {
        f = criar(g,camada,m.ancoraY,textura.height*m.escala/m.topo);
        this.figuras.set(g.corpoId,f);
      }
      const centro = centroDaCelula(g.x,g.y);
      const pt = proj.projetar(centro.x,centro.y);
      const altura = alturaDoGolem(g);
      const k = m.escala*altura*CELULA_PX/m.topo;
      f.uniformes.uTempo = reduzido ? .35 : t + g.id%17;
      f.raiz.visible = true;
      f.raiz.alpha = alfa;
      f.raiz.position.set(pt.x,pt.y);
      f.raiz.zIndex = pt.z;
      f.ator.texture = textura;
      f.ator.anchor.set(m.ancoraX,m.ancoraY);
      f.ator.scale.set(k);
      if (f.espada) {
        const mao = maoNoQuadro(modelo,'d',dir,atlas.coluna(modelo,pose,i));
        f.espada.visible = !!mao;
        if (mao) {
          f.espada.position.set((mao.x-m.ancoraPxX)*k,(mao.y-m.ancoraPxY)*k);
          f.espada.rotation = mao.angulo;
          f.espada.scale.set(altura/1.57,mao.encurta*altura/1.57);
        }
      }
      marcarCorpo(g,estado.tick);
    }
    for (const [id,f] of this.figuras) if (!f.raiz.visible) this.remover(id,f);
  }

  private remover(id: string, f: ReturnType<typeof criar>) {
    f.filtro.destroy();
    f.raiz.destroy({ children:true });
    this.figuras.delete(id);
  }

  destruir() {
    for (const [id,f] of this.figuras) this.remover(id,f);
  }
}
