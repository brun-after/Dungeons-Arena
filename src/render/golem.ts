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
const faisca = 0xffe02d;
const sombra = 0x0d071a;
const penumbra = 0x29113e;
const violeta = 0xa959f9;
const arco = 0xffc313;

interface Pose {
  p: PecaDoGolem;
  t: number;
  flutua: number;
  passo: number;
  golpe: number;
}

// O eco de Umbrália conserva o olho e a névoa do golem, sem braços nem lâminas.
export const ALTURA_FANTASMA = 1.12;
export function montarFantasma(t: number, p: PecaDoGolem) {
  sombrio({ p, t, flutua: 0, passo: 0, golpe: 0 }, true);
}

// Aparição de um olho só. Duas lâminas crescem da névoa e se fecham em
// tesoura à frente do olho. O dorso ondula e a extremidade da cauda vem depois.
function sombrio({ p, t, passo, golpe }: Pose, fantasma = false) {
  const y = .669+.028*Math.sin(3*t)+.021*passo-.07*golpe;
  const z = .056+.029*Math.cos(3*t)+.18*golpe;
  const deriva = .034*Math.sin(2.34*t)+.036*passo;
  const pulso = .5+.5*Math.sin(4.6*t);
  // Só os vultos emitem fumaça. A parte densa fica atrás do olho e das garras.
  for (let i=0; i<16; i++) {
    const u = i/16, a = 3*t-6*u;
    const r = .137*(1-.82*u);
    const lateral = deriva*(1-u)+(.046+.123*u)*Math.sin(a)*u;
    const h = .093+(y-.15)*(1-u)**2+.052*u*Math.sin(a+.8);
    const d = -.08-(fantasma ? .32 : .786)*u**2-.14*u*passo;
    p('vulto',i%3 ? sombra : penumbra,lateral,h,d,r,r*1.32,r*1.35,.25*Math.sin(a));
    if (i%2) p('vulto',0x4b1b79,lateral+r*Math.cos(a),h+.042,d-.045,r*.47,r*.78,r*.48);
  }

  // O eixo de cada lasca une as extremidades do arco, inclusive nas
  // investidas em profundidade. A sobreposição mantém contínuo o fio da lâmina.
  const lasca = (cor: number, x: number, h: number, d: number, X: number, H: number, D: number,
    largura: number, espessura: number, comprimento = .91) => {
    // Orientar o eixo para cima preserva a largura também na projeção 2D.
    const sentido = H<h ? -1 : 1;
    const dx = (X-x)*sentido, dy = (H-h)*sentido, dz = (D-d)*sentido;
    p('luz',cor,(x+X)/2,(h+H)/2,(d+D)/2,largura,comprimento*Math.hypot(dx,dy,dz),espessura,
      Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(dz,dy));
  };
  if (!fantasma) for (const s of lados) {
    const ondula = .036*Math.sin(3.4*t+s)+.039*s*passo;
    const fecha = s > 0 ? golpe : golpe*golpe;
    const cotovelo = deriva+s*(.382-.117*fecha);
    const alto = y+.013+ondula+.082*fecha;
    const adiante = z-.084+.254*fecha;
    // Barbas de sombra arrepiadas na borda dos braços.
    for (let i=0; i<4; i++) {
      const u = i/4;
      const x = deriva+s*(.125+.23*u), h = y+.035+ondula*u;
      const d = z-.13-.027*u;
      p('vulto',i%2 ? sombra : penumbra,x,h,d,.061,.097-.042*u,.076,s*.46,-.47);
      lasca(i%2 ? penumbra : sombra,x,h,d,x+s*(.052+.111*u),h+.168-.07*u,d-.11,.048,.047,.64);
    }
    lasca(sombra,deriva+s*.069,y+.018,z,cotovelo,alto,adiante,.132,.117,.8);
    lasca(sombra,cotovelo-s*.104,alto-.046,adiante,cotovelo+s*.088,alto+.008,adiante+.046,.086,.074,.72);
    lasca(0x462365,deriva+s*.155,y+.051,z+.022,cotovelo,alto+.028,adiante+.04,.027,.024,.62);

    // Uma foice negra de dorso espesso e bordo violeta. A ponta entra em
    // direção ao centro e cruza o eixo do corpo na parte final do ataque.
    // O dorso e o fio seguem a mesma curva. Desenhar o fio inteiro por último
    // evita que a raiz de uma lasca escura cubra o brilho da anterior.
    for (let faixa=0; faixa<2; faixa++) {
      let x = cotovelo, h = alto, d = adiante;
      for (let i=1; i<=12; i++) {
        const u = i/12, curva = Math.sin(Math.PI*u);
        const X = cotovelo+s*(.192*curva+.041*u-fecha*(.39*u+.073*curva));
        const H = alto-.347*u+.037*curva+(.185+.072*s)*u*fecha;
        const D = adiante+.302*u+.183*curva+.264*fecha*u;
        const r = .075*(1-u*u)+.006, ponta = Math.min(1.93,12.56-i);
        if (!faixa) {
          lasca(i<4 ? 0x1b0d31 : sombra,x,h,d,X,H,D,r,r*.8,ponta);
        } else {
          const cor = i<4 ? 0x8e46e5 : i<9 ? 0xc789ff : 0xf9dfff;
          const k = .012+.041*r;
          lasca(cor,x,h-.43*r,d+.54*r,X,H-.42*r,D+.54*r,k,k*.86,Math.min(1.41,ponta));
        }
        x = X; h = H; d = D;
      }
    }
    for (let i=0; i<3; i++) {
      const u = (t*.72+i*.34+.19*s+1)%1;
      const r = .014*(1-u);
      p('luz',violeta,cotovelo+s*(.06+.072*u),alto+.184*u,adiante-.126*u,r,.041*(1-u),r,-s*.51);
    }
  }

  // Olho vertical encastrado numa coroa vazada de obsidiana. A pupila se
  // contrai antes do corte e a luz atravessa as três fendas inferiores.
  p('rocha',sombra,deriva,y-.035,z,.193,.185,.148,.084,-.31);
  p('luz',sombra,deriva,y+.037,z+.019,.145,.233,.135,.018,-.35);
  for (const s of lados) {
    p('luz',penumbra,deriva+s*.095,y+.069,z+.076,.067,.158,.051,s*.46,-.42);
    p('luz',sombra,deriva+s*.106,y-.051,z+.067,.062,.158,.062,s*.52,.25);
    p('luz',0x6d2b92,deriva+s*.083,y-.104,z+.118,.014,.088,.016,s*.52,.18);
  }
  p('luz',0x54248a,deriva,y+.043,z+.139,.11,.145,.037,.01,.27);
  p('luz',0xde93ff,deriva,y+.044,z+.16,.083,.096,.031,.01,.27);
  p('luz',sombra,deriva,y+.047,z+.179,.026-.012*golpe,.083,.016,0,.27);
  p('luz',0xfff2ff,deriva,y+.053,z+.19,.008,.031+.017*pulso,.01,0,.27);
  p('luz',violeta,deriva,y-.13,z+.142,.017,.061,.016);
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

type TracoEletrico = (x: number, y: number, X: number, Y: number, altura: number, raio: number, cor: number, alturaFim: number) => void;

// Pontos da simulação, inclusive o último salto que já pode estar atrás do golem.
export function raiosDoGolem(g: Golem, tick: number, reduzido: boolean, linha: TracoEletrico) {
  if (g.elemento !== 'raio') return;
  const ligar = (de: Celula, ate: Celula, altura: number, idade: number, ramo = 0) => {
    if (idade < 0 || idade >= 1) return;
    const dx = ate.x-de.x, dy = ate.y-de.y;
    const n = Math.max(4,Math.min(22,Math.ceil(Math.hypot(dx,dy)*5)));
    const fase = reduzido ? 0 : Math.floor(tick/3)*1.7+ramo*2.2;
    let x = de.x, y = de.y, h = altura;
    for (let i=1; i<=n; i++) {
      const u = i/n;
      const oscilacao = i === n || reduzido ? 0 : .038*Math.sin(i*2.63+fase);
      const X = de.x+dx*i/n-dy*oscilacao, Y = de.y+dy*i/n+dx*oscilacao;
      const H = altura+(.46-altura)*u+(i === n ? 0 : .085*Math.sin(fase+i*2.68)+ramo*.19*Math.sin(u*Math.PI));
      linha(x,y,X,Y,h,(1-idade)*(ramo ? .021 : .046),i%2 ? arco : faisca,H);
      x = X; y = Y; h = H;
    }
  };
  if (g.dash && tick >= g.dash.tick) {
    const idade = Math.max(0,msDe(tick-g.dash.ateTick)/225);
    const fim = tick < g.dash.ateTick ? g : { x:g.dash.fimX, y:g.dash.fimY };
    ligar(g.dash,fim,.55,idade);
    if (!reduzido) for (const s of lados) ligar(g.dash,fim,.55,idade,s);
  }
  if (g.cadeia && g.ataque != null) {
    let de: Celula = g;
    for (const [i,ate] of g.cadeia.entries()) {
      const direto = i < (g.diretos ?? 1);
      ligar(direto ? g : de,ate,direto ? .91 : .46,msDe(tick-g.ataque)/320);
      de = ate;
    }
  }
}
