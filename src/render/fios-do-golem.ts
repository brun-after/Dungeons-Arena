import type { Golem } from '../combat/mago';
import { msDe } from '../core/tempo';

// Espaço local do golem, do chão (0) ao alto da cabeça (1), com +z para a frente.
type Segmento = (tipo: 'metal' | 'pavio' | 'arco', cor: number, x: number, y: number, z: number,
  X: number, Y: number, Z: number, raio: number) => void;
type Foco = (x: number, y: number, z: number, raio: number) => void;
const lados = [-1,1];

function eletrico(linha: Segmento, fase: number, marcha: number, golpe: number, dash: number, reduzido: boolean) {
  const passo = Math.sin(fase)*marcha;
  const levanta = Math.cos(fase)*marcha;
  const balanco = .012*Math.sin(fase*.39)+.018*passo;
  const h = .698+.017*Math.abs(passo)-.044*dash-.026*golpe;
  const frente = .055+.064*marcha+.125*dash+.083*golpe;
  const peito = h-.105;
  const pulso = Math.sin(fase*1.37);
  const fio = 0xd1e6ff;
  const azul = 0x73cfff;
  const branco = 0xfaffff;
  const ouro = 0xffe768;

  // A ponta de um pé é o início do fio. Cada curva começa exatamente no fim da
  // anterior, inclusive nas dobras que voltam do punho e na alça da cabeça.
  const peE = .016+Math.max(0,-levanta)*.115;
  let x = -.116, y = peE, z = .07-.167*passo;
  function ate(X: number, Y: number, Z: number) {
    linha('metal',fio,x,y,z,X,Y,Z,.012);
    x = X; y = Y; z = Z;
  }
  function curva(n: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number,
    X: number, Y: number, Z: number) {
    const x0 = x, y0 = y, z0 = z;
    for (let i=1; i<=n; i++) {
      const u = i/n, v = 1-u, a = v*v*v, b = 3*v*v*u, c = 3*v*u*u, d = u*u*u;
      ate(a*x0+b*ax+c*bx+d*X,a*y0+b*ay+c*by+d*Y,a*z0+b*az+c*bz+d*Z);
    }
  }
  curva(3,-.136,peE,.017-.17*passo,-.133,peE,-.08-.17*passo,-.12,peE+.064,-.063-.17*passo);
  curva(4,-.096,.21,-.018-.147*passo,-.136,.237,.11-.1*passo,-.08,.309,.046-.08*passo);
  curva(4,-.052,.37,-.008,-.083,.417,-.083,-.029,.453,-.041);
  // Uma espira aberta conduz a carga ao redor do núcleo suspenso.
  for (let i=0; i<=14; i++) {
    const u = i/14, a = u*2*Math.PI-Math.PI, r = .05+.048*Math.sin(u*Math.PI);
    ate(balanco*u+r*Math.cos(a),.48+(h-.493)*u,frente*u+r*Math.sin(a));
  }
  const faisca = Math.floor(fase*.77);
  function raio(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, cor: number) {
    let px = x0, py = y0, pz = z0;
    for (let i=1; i<=4; i++) {
      const u = i/4, ruido = i === 4 ? 0 : .042*Math.sin(faisca*1.71+i*2.55+dx*3);
      const X = x0+u*dx+ruido*.42, Y = y0+u*dy+ruido, Z = z0+u*dz-ruido*.47;
      linha('arco',i === 2 ? branco : cor,px,py,pz,X,Y,Z,.014-.0017*i);
      px = X; py = Y; pz = Z;
    }
  }
  for (const s of lados) {
    const soco = s > 0 ? golpe : 0;
    const maoX = balanco+s*(.237-.19*soco+.017*pulso);
    const maoY = h-.296+.288*soco+.021*s*passo;
    const maoZ = frente+.062-.12*s*passo+.407*soco-.213*dash;
    const cotovelo = balanco+s*(.288-.196*soco);
    curva(5,balanco+s*.195,h+.066,frente-.035,cotovelo,h-.13+.12*soco,frente-.077+.216*soco,
      maoX,maoY,maoZ);
    raio(maoX,maoY,maoZ,s*.157,.133*Math.sin(faisca+s),.09+.106*soco,s>0 ? ouro : azul);
    if (!reduzido) raio(maoX,maoY,maoZ,-s*.07,-.143,.064,azul);
    curva(3,maoX-s*.013,maoY-.05,maoZ+.033,maoX-s*.051,maoY-.026,maoZ+.04,maoX-s*.038,maoY+.027,maoZ+.025);
    curva(5,cotovelo-s*.047,h-.127+.11*soco,frente+.224*soco,balanco+s*.142,h-.012,frente+.036,
      balanco+s*.046,h+.008,frente+.024);
    if (s < 0) {
      const cabeca = frente+.056+.055*dash;
      curva(3,balanco-.018,h+.032,frente+.011,balanco+.012,h+.067,cabeca-.036,balanco-.017,h+.089,cabeca);
      for (let i=1; i<=12; i++) {
        const a = Math.PI*2*i/12;
        ate(balanco+.071*Math.sin(a)+.017*(i/6-1),h+.177-.088*Math.cos(a),cabeca+.04*Math.sin(2*a));
      }
      curva(3,balanco-.01,h+.063,cabeca+.015,balanco+.02,h+.043,frente,balanco+.061,h-.011,frente);
    }
  }
  curva(6,balanco+.134,peito,frente-.046,.014,.527,-.099,.048,.427,-.03);
  const peD = .016+Math.max(0,levanta)*.115;
  curva(4,.074,.384,-.024,.15,.291,.109+.09*passo,.119,.243,.069+.093*passo);
  curva(4,.102,.207,.032+.142*passo,.147,peD+.063,-.09+.17*passo,.121,peD+.019,-.047+.17*passo);
  curva(3,.109,peD,-.024+.17*passo,.138,peD,.013+.17*passo,.131,peD,.074+.17*passo);

  const carga = .025+.005*pulso+.009*golpe;
  linha('arco',azul,balanco,peito-.035,frente,balanco,peito+.035,frente,carga);
  linha('arco',branco,balanco,peito-.026,frente+carga,balanco,peito+.026,frente+carga,carga*.55);
  raio(balanco,peito,frente,.149,.084,.021,ouro);
  raio(balanco,peito,frente,-.132,-.072,.01,azul);
  if (!reduzido) {
    const s = Math.sin(faisca) > 0 ? 1 : -1;
    raio(balanco,h+.15,frente+.1,.169*s,.078,.07,azul);
    raio(-.12*s,.16,.01,-.197*s,.137,.008,ouro);
  }
}

function pavio(linha: Segmento, fogo: Foco, fase: number, marcha: number, golpe: number) {
  const passo = Math.sin(fase)*marcha;
  const levanta = Math.cos(fase)*marcha;
  const caimbra = .023*Math.sin(2.9*fase)*Math.max(0,Math.cos(fase*.31))**8;
  const curva = .02*Math.sin(fase*.27)+caimbra;
  const altura = .727+.015*Math.abs(passo)-.043*golpe+caimbra*.45;
  const arco = .046*marcha+.088*golpe;
  const carvao = 0x090607;
  let x = 0, y = .421, z = -.055;
  // As chamas nascem sempre nos mesmos nós do pavio. A ordem não depende da pose.
  function ramo(X: number, Y: number, Z: number, espessura: number, chama: number) {
    linha('pavio',carvao,x,y,z,X,Y,Z,espessura);
    fogo(X,Y,Z,chama);
    x = X; y = Y; z = Z;
  }
  fogo(x,y,z,.12);
  ramo(-.018,.493,-.062,.037,.125);
  ramo(.012+curva,.556,-.093+arco*.33,.042,.126);
  ramo(-.014+curva,.619,-.088+arco*.57,.047,.144);
  ramo(curva,.677,-.067+arco*.78,.052,.145);
  ramo(curva,altura,-.01+arco,.056,.15);
  ramo(curva+.021,altura+.078,.038+arco,.041,.126);
  ramo(curva+.018,altura+.131,.104+arco,.056,.145);
  ramo(curva-.005,altura+.176,.143+arco,.05,.119);
  for (const s of lados) {
    x = 0; y = .421; z = -.055;
    const d = s*passo, sobe = Math.max(0,s*levanta)*.122;
    ramo(s*.067,.355,-.061+.052*d,.031,.114);
    ramo(s*.116,.245+sobe*.51,.035+.107*d,.024,.106);
    ramo(s*.107,.157+sobe*.72,-.034+.119*d,.022,.095);
    ramo(s*.14,.047+sobe,-.038+.161*d,.018,.092);
    ramo(s*.158,.012+sobe,.042+.17*d,.013,.09);
    x = curva; y = altura; z = -.01+arco;
    const golpeLado = s > 0 ? golpe : 0;
    const ponta = s*(.249-.195*golpeLado)+caimbra;
    const fim = altura-.404+.346*golpeLado+.038*d;
    const avanco = .146-.138*d+.402*golpeLado;
    ramo(curva+s*.091,altura+.01,-.014+arco,.034,.13);
    ramo(curva+s*.164,altura-.056,.016+arco+.032*golpeLado,.027,.114);
    ramo(s*(.214-.043*golpeLado),altura-.164+.131*golpeLado,-.064-.079*d+.28*golpeLado,.024,.118);
    ramo((ponta+s*.245)*.5,fim+.14-.091*golpeLado,avanco-.136,.022,.102);
    ramo(ponta-s*.014,fim+.059-.032*golpeLado,avanco-.07,.016,.095);
    ramo(ponta,fim,avanco,.012,.095);
  }
}

export function desenharFios(g: Golem, tick: number, t: number, reduzido: boolean, segmento: Segmento, foco: Foco) {
  const carga = g.elemento === 'raio';
  const fase = (reduzido ? 0 : t)*(carga ? 20 : 12)+g.id*2.4;
  const marcha = reduzido || g.movimento == null ? 0 : Math.max(0,1-msDe(Math.max(0,tick-g.movimento))/180);
  const u = reduzido || g.ataque == null ? 1 : Math.max(0,msDe(tick-g.ataque)/(carga ? 270 : 435));
  const golpe = u < 1 ? Math.sin(Math.PI*Math.sqrt(u)) : 0;
  if (carga) {
    const dash = reduzido || !g.dash ? 0 : Math.max(0,1-msDe(Math.max(0,tick-g.dash.tick))/240);
    eletrico(segmento,fase,marcha,golpe,dash,reduzido);
  } else if (g.elemento === 'fogo') {
    pavio(segmento,foco,fase,marcha,golpe);
  }
}
