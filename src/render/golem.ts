import type { Golem } from '../combat/mago';
import type { Celula } from '../core/comandos';
import { msDe } from '../core/tempo';
import { montarMineral } from './corpos-minerais';
import { ouro } from './selos-mago';

// Compartilhado pelas camadas do corpo e dos efeitos sem gravar estado visual na simulação.
const quadros = new WeakMap<Golem, { tick: number; oculto: boolean }>();
export function marcarCorpo(g: Golem, tick: number, oculto = false) { quadros.set(g,{tick,oculto}); }
export function corpoVivo(g: Golem, tick: number) {
  const q = quadros.get(g);
  return q?.tick === tick && !q.oculto;
}
export function corpoOculto(g: Golem, tick: number) {
  const q = quadros.get(g);
  return q?.tick === tick && q.oculto;
}

// O mesmo modelo articulado nos dois palcos. Em coordenadas do corpo, +y é para cima,
// +z para a frente e os raios são semieixos. A inclinação positiva aponta para a direita.
export type FormaDoGolem = 'rocha' | 'aco' | 'luz' | 'chama' | 'gelo' | 'veu' | 'vulto';
export type PecaDoGolem = (forma: FormaDoGolem, cor: number, x: number, y: number, z: number,
  rx: number, ry: number, rz: number, inclinacao?: number, avanco?: number) => void;

const lados = [-1,1];
const faisca = 0xffee79;
const sombra = 0x130c21;
const arco = 0x9df5ff;

interface Pose {
  p: PecaDoGolem;
  t: number;
  flutua: number;
  passo: number;
  golpe: number;
}

// Aparição sem esqueleto. A massa escura se afunila atrás do núcleo, e os
// filamentos passam pela névoa ao se enrolarem e se abrirem para o golpe.
function sombrio({ p, t, golpe }: Pose) {
  const y = .69+.026*Math.sin(3*t);
  for (let i=0; i<13; i++) {
    const u = i/13, a = t*3+u*4;
    const r = .172*(1-.84*u);
    p('vulto',i%3 ? 0x090414 : 0x230c3d,.042*Math.sin(a),y*(1-u),-.73*u**3,r,r*1.6,r,.24*Math.cos(a));
  }
  for (const s of lados) {
    for (let i=0;i<15;i++) {
      const u = i/14, a = u*2.95, r = .067*(1-.96*u);
      const x = s*(.083+(.153+golpe*.08)*Math.sin(a)+.097*u);
      const z = -.026+.115*Math.sin(t*3+4*u+s)+golpe*u*.52;
      p('vulto',i<10 ? sombra : 0x421767,x,y-.11+.35*u+.039*Math.sin(4*u+t*3),z,r,r+.027,r,-s*Math.cos(a));
    }
    p('luz',0xc76aff,s*.052,y,.15,.038,.011,.018,s*.34);
    p('luz',0xffeaff,s*.051,y,.167,.017,.008,.011,s*.34);
  }
}

function serafim({ p, flutua: v, t, golpe }: Pose, apenasAdornos: boolean) {
  // Manto azul-claro, estola dourada, capuz em ponta e pingente do kit arcano do Mago.
  // O véu termina com alfa zero. Não há uma peça sólida para os pés.
  const marfim = 0xfff6d2, azul = 0xb3ddff;
  for (const s of lados) {
    for (let i=0; i<8; i++) {
      const u = i/7, a = .72+1.38*u+.094*Math.sin(4*t);
      const d = .64-.26*u, x = s*(.215+d*Math.sin(a)), y = 1.27+v+d*Math.cos(a);
      p('luz',i%2 ? marfim : 0xffdb79,x,y,-.173-.23*u,.096,d,.051,s*a,-.19);
      p('vulto',marfim,x*.9,y,-.216-.23*u,.139,d,.071,s*a,-.19);
    }
    if (!apenasAdornos) p('veu',marfim,s*.104,.533+v,-.044,.1,.472,.12,-s*.054,.085);
  }
  if (apenasAdornos) return;
  p('veu',azul,0,.687+v,-.063,.293,.386,.216);
  p('vulto',azul,0,1.157+v,0,.247,.369,.171);
  p('vulto',marfim,0,1.636+v,0,.193,.237,.194,.063,-.115);
  p('vulto',0x5872aa,0,1.621+v,.126,.148,.171,.113);
  p('luz',ouro,0,.965+v,.012,.222,.04,.164);
  for (const s of lados) {
    const corte = s > 0 ? golpe : 0;
    p('luz',marfim,s*.061,1.634+v,.232,.04,.021,.015);
    p('luz',ouro,s*.107,1.309+v,.153,.031,.157,.026,s*.68);
    p('vulto',azul,s*.254,1.274+v,0,.097,.228,.112,s*.236,-corte*.738);
    p('vulto',marfim,s*(.315-.183*corte),1.022+v+.135*corte,.113+.372*corte,.088,.214,.096,s*.24,-.33-corte);
  }
  p('luz',0xb4f5ff,0,1.21+v,.201,.061,.089,.035);

  // Empunhadura, guarda e lâmina giram sobre a mão. A ponta descreve um arco para a frente.
  const a = .77-golpe*1.69, b = .26+golpe*1.32;
  const dx = Math.sin(a), dy = Math.cos(a)*Math.cos(b), dz = Math.cos(a)*Math.sin(b);
  const x = .36-.255*golpe, y = .89+v+.28*golpe, z = .19+golpe*.457;
  p('luz',ouro,x,y,z,.04,.182,.04,a,b);
  p('luz',ouro,x+dx*.142,y+dy*.142,z+dz*.142,.051,.223,.047,a+Math.PI/2,b);
  p('luz',0xffcf5a,x+dx*.6,y+dy*.6,z+dz*.6,.091,.546,.064,a,b);
  p('luz',0xfffff3,x+dx*.66,y+dy*.66,z+dz*.66,.05,.514,.066,a,b);
}

export function montarGolem(g: Golem, tick: number, t: number, reduzido: boolean, p: PecaDoGolem, apenasAdornos = false) {
  const tempo = t+g.id*.353;
  const corre = !reduzido && g.movimento != null && msDe(tick-g.movimento) < 180;
  const passo = corre ? Math.sin(tempo*(g.elemento === 'raio' ? 22 : 13)) : 0;
  const u = !reduzido && g.ataque != null ? Math.max(0,msDe(tick-g.ataque)/375) : 1;
  const golpe = u < 1 ? Math.sin(Math.PI*Math.sqrt(u)) : 0;
  const pose = { p, t: tempo, flutua: .04*Math.sin(tempo*3)+Math.abs(passo)*.043, passo, golpe };
  if (g.elemento === 'trevas') sombrio(pose);
  else if (g.elemento === 'sagrado') serafim(pose,apenasAdornos);
  else if (g.elemento === 'terra' || g.elemento === 'gelo') {
    montarMineral(g,tick,t,reduzido,(forma,cor,x,y,z,rx,ry,rz,_giro,a=0,b=0) => {
      p(forma,cor,x,y,z,rx,ry,rz,-a,b);
    });
  } else if (g.elemento !== 'fogo' && g.elemento !== 'raio') {
    // Demais infusões da ultimate.
    sombrio(pose);
  }
}

type TracoEletrico = (x: number, y: number, X: number, Y: number, altura: number, raio: number, cor: number) => void;

// Pontos da simulação, inclusive o último salto que já pode estar atrás do golem.
export function raiosDoGolem(g: Golem, tick: number, reduzido: boolean, linha: TracoEletrico) {
  if (g.elemento !== 'raio') return;
  const ligar = (de: Celula, ate: Celula, altura: number, idade: number) => {
    if (idade < 0 || idade >= 1) return;
    const dx = ate.x-de.x, dy = ate.y-de.y;
    const n = Math.min(22,Math.ceil(Math.hypot(dx,dy)*5));
    let x = de.x, y = de.y;
    for (let i=1; i<=n; i++) {
      const oscilacao = i === n || reduzido ? 0 : .038*Math.sin(i*13.7+Math.floor(tick/3));
      const X = de.x+dx*i/n-dy*oscilacao, Y = de.y+dy*i/n+dx*oscilacao;
      linha(x,y,X,Y,altura,(1-idade)*.052,i%2 ? arco : faisca);
      x = X; y = Y;
    }
  };
  if (g.dash) ligar(g.dash,g,.26,msDe(tick-g.dash.tick)/390);
  if (g.cadeia && g.ataque != null) {
    let de: Celula = g;
    for (const ate of g.cadeia) {
      ligar(de,ate,.84,msDe(tick-g.ataque)/320);
      de = ate;
    }
  }
}
