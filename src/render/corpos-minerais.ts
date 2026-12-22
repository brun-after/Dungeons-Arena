import type { Golem } from '../combat/mago';
import { msDe } from '../core/tempo';

const volta = Math.PI*2;
const lados = [-1,1];
const ambar = 0xff9c22;
const ouro = 0xffde76;
const geada = 0xc8ffff;

export type PecaMineral = (forma: 'rocha' | 'gelo' | 'luz', cor: number, x: number, y: number, z: number,
  rx: number, ry: number, rz: number, giro?: number, inclinacao?: number, avanco?: number) => void;

// Modelo de altura unitária em coordenadas do corpo. A frente aponta no eixo +Z.
// A rotação da peça usa a ordem Y (giro), X (avanço), Z (inclinação).
export function montarMineral(g: Golem, tick: number, t: number, reduzido: boolean, p: PecaMineral) {
  const tempo = (reduzido ? .35 : t)+g.id*.357;
  const anda = !reduzido && g.movimento != null && msDe(tick-g.movimento)<180;
  const u = g.ataque != null && !reduzido ? Math.max(0,msDe(tick-g.ataque)/530) : 1;
  const golpe = u < 1 ? Math.sin(Math.PI*Math.sqrt(u)) : 0;
  if (g.elemento === 'terra') terrestre(p,tempo,anda ? Math.sin(tempo*9) : 0,golpe);
  if (g.elemento === 'gelo') glacial(p,tempo,anda,golpe);
}

function terrestre(p: PecaMineral, t: number, passo: number, golpe: number) {
  const h = .57+.011*Math.sin(2.7*t)+.031*Math.abs(passo)-.048*golpe;
  const frente = .083*golpe;
  // Uma abóbada baixa, com o peso sobre os quatro apoios. A couraça dorsal
  // passa por cima da cavidade do núcleo, sem pescoço, máscara ou cabeça.
  p('rocha',0x403c3c,0,h,-.052,.393,.351,.336,.23,passo*.08,.29);
  for (let i=0; i<7; i++) {
    const a = (i-3)*.381;
    p('rocha',i%2 ? 0x736453 : 0x897560,.328*Math.sin(a),h+.273*Math.cos(a),-.074,
      .145,.154,.282,.18*Math.sin(i),-a,.3);
    p('rocha',0x504941,.277*Math.sin(a),h+.21*Math.cos(a),-.25,
      .135,.139,.209,-.28*Math.sin(i),-a,.63);
  }
  for (const s of lados) {
    const d = s*passo, sobe = Math.max(0,d)*.071;
    p('rocha',0x645449,s*.186,.319+sobe,-.127+.087*d,.169,.23,.179,s*.31,s*.29,.41);
    p('rocha',0x494141,s*.208,.132+sobe,-.055+.143*d,.168,.153,.207,s*.26);
    for (let i=0; i<3; i++) {
      p('rocha',0x84705a,s*(.113+i*.078),.067+sobe,.09+.143*d,.061,.073,.111,s*i*.13,0,-.27);
    }
    // As placas se encaixam em torno das fissuras do núcleo.
    for (let i=0; i<4; i++) {
      const a = .54+i*.671, x = s*.184*Math.sin(a);
      const y = h+.019+.196*Math.cos(a);
      p('luz',ambar,x*.94,y,.226+frente,.071,.136,.026,0,s*a);
      p('rocha',i%2 ? 0x7c6853 : 0x5e534b,x,y,.232+frente,.113,.081,.091,s*.09,s*a);
    }
    // As garras suportam o tronco ao andar e varrem o chão no golpe.
    const soco = s > 0 ? golpe : 0;
    const X = s*(.458-.234*soco), Y = .237+.069*Math.max(0,-d)+.241*soco;
    const Z = .146-.101*d+.523*soco;
    p('rocha',0x48413e,s*.368,h-.053,.013,.181,.239,.181,.1,s*.258,-.39-soco*.64);
    p('rocha',0x786456,s*.37,h+.103,.012,.212,.193,.239,s*.41,-s*.49,.2);
    for (let i=0; i<4; i++) {
      p('rocha',i%2 ? 0x6d5d49 : 0x564c43,s*(.319+.059*i),h+.172-.039*i,.071-.034*i,
        .075,.157-.014*i,.138,s*.477,-s*(.32+.163*i),-.22);
    }
    p('rocha',0x514643,X,Y+.079,Z-.12,.15,.229,.194,s*.29,s*.183,-.54-soco*.85);
    p('rocha',0x75604e,X,Y,Z,.176,.16,.161,s*.63,-s*.14);
    for (let i=0; i<3; i++) {
      const dedo = X+s*(i-1)*.082;
      p('rocha',0x9a7e5b,dedo,Y-.018,Z+.098,.061,.077,.095,s*.13,0,-.524);
      p('rocha',0x393538,dedo,Y-.105,Z+.159,.05,.138,.057,s*.21,s*(i-1)*.13,-.32-soco);
      p('luz',ambar,dedo,Y-.052,Z+.187,.024,.033,.015);
    }
  }
  const r = .108+.012*Math.sin(t*4);
  p('luz',0xff771e,0,h+.021,.255+frente,r*1.21,r*1.4,.132,t*.54);
  p('luz',ouro,0,h+.048,.341+frente,r*.65,r*.87,.078,-t*.53);
  for (let i=0; i<9; i++) {
    const a = i*2.39+t*.42, u = (t*.66+i*.617)%1;
    const k = .025*(1-u);
    p('rocha',0x8b755e,.518*Math.cos(a),.035+u*.28,.428*Math.sin(a),k,k*1.31,k,a,t+i);
  }
}

function glacial(p: PecaMineral, t: number, andando: boolean, golpe: number) {
  // Um cacho suspenso com agulhas internas, coroa de gelo e lascas soltas.
  // As pontas mergulham para a frente durante o ataque.
  const h = .602+.021*Math.sin(t*3)+.071*golpe;
  const avanco = andando ? .16 : 0;
  p('gelo',0xc3ecff,0,h-.137,.031,.167,.433,.145,0,0,-.081-avanco-golpe*1.17);
  for (let i=0; i<10; i++) {
    const a = i*volta/10+.177*t, c = Math.cos(a), s = Math.sin(a);
    const n = .5+.5*Math.cos(i*5.1);
    const y = h-.065+.044*Math.sin(3*a+t);
    p('gelo',i%2 ? 0xa6efff : 0x78cfff,c*.143,y,s*.143,.064+n*.026,.2+n*.15,.086,
      -a,0,-.147-n*.15);
  }
  // Os tufos externos explodem para fora e voltam a orbitar o coração.
  for (let i=0; i<7; i++) {
    const a = i*volta/7-.245*t, c = Math.cos(a), s = Math.sin(a);
    const r = .236+.033*Math.sin(5*a+t)+.073*golpe;
    const y = h+.033*Math.cos(2*a+2*t);
    for (let k=-1; k<=1; k++) {
      const d = .147+.067*Math.cos(i*7.2+k)+.047*(k===0 ? 1 : 0);
      p('gelo',k===0 ? 0xc2ffff : 0x62bafb,c*r+.046*k*s,y+.038*k,s*r-.046*k*c+.111*golpe,
        .054,d,.065,-a,.106*k,-.16-.11*k-golpe*.59);
    }
    const b = .46+.172*Math.cos(a*3);
    p('gelo',0xa7e8ff,c*.181,h+.18,s*.181,.069,.183,.078,-a,b,Math.PI);
    p('luz',geada,c*r,y+.126,s*r,.025,.079,.023,-a,.37);
  }
  for (let i=0; i<13; i++) {
    const a = i*2.4+t*.762, r = .326+.046*Math.sin(t*3+i);
    const y = .206+.591*((i*.617+t*.312)%1);
    const k = .011+.01*Math.sin(t*5+i)**2;
    p('luz',i%3 ? geada : 0x5ad8ff,Math.cos(a)*r,y,Math.sin(a)*r,k,k*2.8,k,a,.17);
  }
}
