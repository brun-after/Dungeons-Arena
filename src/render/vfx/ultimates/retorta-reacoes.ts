import { raioDeRuptura } from '../../../combat/alquimista/alcance';
import { ancoraVisual } from './retorta-tracao';
import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { contem, type Formula, type Preparo, type Residuo } from '../../../combat/alquimista/tipos';
import { ciclo, TAU, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';
import { TINTA as T } from './retorta-visual';

export interface MiraAlquimica extends Celula {
  aliado?: boolean | undefined;
  ajusteRaio?:number;
  a: Formula; b?: Formula | undefined; alcance?: number | undefined;
}

/** Poucas gotas suspensas mostram a parábola. A ponta da trajetória acompanha a célula de impacto. */
export function prever(p: Palco, m: MiraAlquimica, ator: Celula, t: number) {
  const dx = m.x-ator.x, dy = m.y-ator.y;
  const d = Math.hypot(dx,dy);
  const n = Math.min(18, Math.max(4,Math.ceil(d*2.7)));
  const a = T[m.a], b = m.b ? T[m.b] : a;
  const base = p.altura(ator.x,ator.y)+1.06, fim = p.altura(m.x,m.y)+.15;
  for (let i=1;i<n;i++) {
    const k=(i+ciclo(t*1.9))/n;
    const h=base*(1-k)+fim*k+4.8*k*(1-k);
    p.peca('brilho',i%2?b:a,ator.x+dx*k,ator.y+dy*k,h,.065);
  }
  if(m.aliado) {
    const h=fim+1.27+.045*Math.sin(t*4);
    p.ligar('fita',0x71ffc4,m.x,m.y,h-.19,m.x,m.y,h+.19,.048);
    p.ligar('fita',0x71ffc4,m.x-.14,m.y+.14,h,m.x+.14,m.y-.14,h,.048);
    return;
  }
  const raio=raioDeRuptura(m);
  for (let i=0;i<4;i++) {
    const ang = i*Math.PI/2+.78;
    const x = m.x+Math.cos(ang)*raio, y = m.y+Math.sin(ang)*raio;
    const z = p.altura(x,y)+.055;
    p.ligar('faisca',i%2?b:a,x,y,z+.19+.06*Math.sin(t*5),x-.31*Math.cos(ang),y-.31*Math.sin(ang),z,.083);
    p.peca('gota',a,m.x+Math.cos(ang)*.17,m.y+Math.sin(ang)*.17,fim-.03,.05,.1,.05,0,0,0,b);
  }
}

/** Matéria que viaja de um corpo afetado até a âncora. A origem e o destino podem se mover. */
export function atracao(p:Palco, de:Celula, ate:Celula, z:number, t:number, cor:number, laco=false, origem?:number) {
  const dx=ate.x-de.x, dy=ate.y-de.y, d=Math.hypot(dx,dy);
  if (d<.28) return;
  const h=origem??p.altura(de.x,de.y)+.53;
  const curva=Math.min(.8,d*.22)/d;
  const fase=ciclo(t);
  let x=de.x, y=de.y, altura=h;
  for (let j=1;j<=8;j++) {
    const k=j/8, s=4*k*(1-k);
    const px=de.x+dx*k-dy*s*curva, py=de.y+dy*k+dx*s*curva;
    const ph=h+(z-h)*k+s*(laco?-.18:.38);
    const clara=k<=fase && k>fase-.32;
    if (laco||clara) p.ligar(clara?'fita':'haste',cor,x,y,altura,px,py,ph,clara ? 0.027:.014,clara?0xfff4cc:cor);
    x=px; y=py; altura=ph;
  }
  const s=4*fase*(1-fase);
  p.peca(laco?'gota':'caco',cor,de.x+dx*fase-dy*s*curva,de.y+dy*fase+dx*s*curva,
    h+(z-h)*fase+s*(laco?-.18:.38),.052,.087,.052,t*4,t*2,0,0xfff5dd);
}

/** A película estica até o ponto de adesão. O peso da gota curva os fios. */
export function aderencia(p:Palco, alvo:Celula, x:number,y:number,z:number, t:number, cor:number) {
  const piso=p.altura(alvo.x,alvo.y);
  for(let i=0;i<4;i++) {
    const a=TAU*i/4+.6;
    const ax=alvo.x+.32*Math.sin(a), ay=alvo.y+.32*Math.cos(a);
    const h=piso+.25+.146*i;
    let lx=x,ly=y,lz=z;
    for(let j=1;j<=6;j++) {
      const u=j/6, arco=4*u*(1-u);
      const px=x+(ax-x)*u+.041*arco*Math.sin(a+t*2);
      const py=y+(ay-y)*u+.083*arco;
      const ph=z+(h-z)*u-arco*(.14+.04*Math.cos(i+t*3.2));
      const r=(.047+.013*Math.cos(t*3.4+i))*(1-.8*arco);
      p.ligar('haste',i%2?cor:0xb87b26,lx,ly,lz,px,py,ph,r,cor);
      lx=px; ly=py; lz=ph;
    }
    const k=ciclo(t*.82+i*.44), s=.05*Math.sin(k*Math.PI);
    p.peca('gota',0xa05c16,ax,ay,h-.14*k,.043+s,.09+s,.042+s,0,a,.1,cor);
  }
}

/** Dois braços de vapor espiralam para dentro. A órbita fica inclinada para
 * se ler o vazio central sem confundir o Éter simples com uma ultimate. */
function convergir(p:Palco,r:Residuo,z:number,t:number,cor:number,escala:number) {
  const h=z+(r.presa?1.19:.49)+.045*Math.sin(4*t);
  const centro=ancoraVisual(r);
  const s=escala*(r.presa?.72:1);
  if (r.presa) aderencia(p,r,centro.x,centro.y,h,t,cor);
  p.peca('halo',T.eter,centro.x,centro.y,h,1.03*s,.76*s,1.03*s);
  p.peca('bruma',0x0b0316,centro.x,centro.y,h,.56*s,.49*s,.56*s,0,t*.5,0,0x330578);
  for(let i=0;i<3;i++) {
    const k=ciclo(t*.82+i*.311);
    let x=centro.x, y=centro.y, ph=h;
    for(let j=0;j<=14;j++) {
      const u=j/14;
      const d=s*(.127+1.46*(1-u)**2);
      const ang=i*2.0944+t*1.7+u*4.58;
      const nx=centro.x+d*Math.cos(ang),ny=centro.y+d*Math.sin(ang);
      const nh=h+.21*(nx+ny-centro.x-centro.y)-.24*s*(1-u);
      const espessura=.004+.018*u+.014*Math.max(0,1-7*Math.abs(k-u));
      if(j>0) p.ligar('fita',i===1?cor:T.eter,x,y,ph,nx,ny,nh,espessura*s, u>.81?0xead0ff:T.eter);
      if(j%4===2) p.peca('bruma',0x200848,nx,ny,nh,.54*s,.32*s,.54*s,0,ang,0,T.eter);
      x=nx; y=ny; ph=nh;
    }
    const d=s*(.127+1.46*(1-k)**2);
    const ang=i*2.0944+t*1.7+k*4.58;
    x=centro.x+d*Math.cos(ang); y=centro.y+d*Math.sin(ang);
    ph=h+.21*(x+y-centro.x-centro.y)-.24*s*(1-k);
    p.peca('brilho',i===1?cor:T.eter,x,y,ph,s*.059);
  }
}

function resinaViva(p:Palco,r:Residuo,z:number,t:number,d:number) {
  p.peca('seiva',0x974b13,r.x,r.y,z+.031,d,.136,d,0,r.id,0,T.resina);
  for(let i=0;i<7;i++) {
    const a=i*2.4+r.id, px=Math.cos(a),py=Math.sin(a);
    const k=ciclo(.43*t+i*.318);
    const peso=Math.sin(Math.PI*k);
    const dist=d*(.16+.38*ciclo(i*.75));
    const x=r.x+px*dist,y=r.y+py*dist;
    const ponta=dist+d*(.26+.17*peso);
    const alto=d*(.09+.17*peso*peso);
    const h=p.altura(x,y);
    let lx=x, ly=y, lz=h+.09;
    // A gota se afasta, afina a ponte de resina e volta a tocar o piso.
    for(let j=1;j<=6;j++) {
      const u=j/6, curva=Math.sin(u*Math.PI);
      const l=dist+(ponta-dist)*u;
      const xx=r.x+l*px-py*.09*curva, yy=r.y+l*py+px*.09*curva;
      const zz=h+.08+alto*curva*(1-.5*u);
      const largura=(.007+.038*(1-curva)**2)*Math.min(1,d);
      p.ligar('haste',i%2?0xb86e19:T.resina,lx,ly,lz,xx,yy,zz,largura,0xf8c855);
      lx=xx;ly=yy;lz=zz;
    }
    const s=d*(.034+.056*ciclo(i*.395));
    p.peca('liquido',0xb16312,lx,ly,p.altura(lx,ly)+.042,s,.037,s*.71,0,-a,0,T.resina);
    p.peca('gota',0xd27611,x,y,h+.08+.072*peso,.058,.12*peso+.04,.056,0,a,.38,0xded558);
    if(i%2) p.peca('bruma',0x835308,x,y,h+.18+.31*k,.39*peso,.42*peso,.39*peso,0,a,0,T.resina);
  }
}

function oleoFrio(p:Palco,r:Residuo,z:number,t:number,d:number) {
  const a=Math.atan2(r.rumoY??0,r.rumoX??1);
  p.peca('petroleo',0x1a0e3c,r.x,r.y,z+.037,d*1.12,.084,d*.88,0,-a,0,T.oleo);
  for(let i=0;i<5;i++) {
    const k=ciclo(t*.68+i*.29), lateral=.97*d*(ciclo(i*.64)-.5);
    const x=r.x-Math.sin(a)*lateral, y=r.y+Math.cos(a)*lateral;
    const dx=Math.cos(a)*d,dy=Math.sin(a)*d;
    const v=.6*(k*2-1);
    const h=p.altura(x,y)+.135;
    p.ligar('faisca',T.oleo,x+dx*(v-.25),y+dy*(v-.25),h,x+dx*v,y+dy*v,h+.014,.022*Math.sin(k*Math.PI),0xc5efff);
    p.peca('bruma',0x2c3962,x+dx*v,y+dy*v,h+.09*k,.43,.23,.42,.05,-a,0,0x6694ce);
  }
}

export function campo(p:Palco, estado:EstadoJogo,r:Residuo,t:number) {
  const z=p.altura(r.x,r.y);
  const u=unitario((estado.tick-r.desdeTick+1)/9), v=unitario((r.ateTick-estado.tick)/16);
  const escala=(.38+.62*(1-(1-u)**3))*Math.max(.08,Math.sqrt(v));
  const resina=contem(r,'resina'), oleo=contem(r,'oleo'), eter=contem(r,'eter');
  const fogo=contem(r,'fulminato')||r.inflamou, enxofre=contem(r,'enxofre');
  const mercurio=contem(r,'mercurio'), cristal=contem(r,'cristal');
  const duro=r.endureceEm!==undefined && estado.tick>=r.endureceEm;
  const raio=r.raio*escala*(eter?.44:1);
  if(eter) convergir(p,r,z,t,T[r.a==='eter'?r.b??r.a:r.a],escala);
  if(oleo) oleoFrio(p,r,z,t,raio);
  if(resina && !r.escorreAte) {
    if (r.presa && !eter) p.peca('seiva',0x974b13,r.x,r.y,z+.031,.54*escala,.09,.41*escala,0,r.id,0,T.resina);
    else resinaViva(p,r,z,t,raio*(oleo?.69:1));
  }
  if(mercurio) p.peca('azougue',0x173456,r.x,r.y,z+.052,raio*.73,.128,raio*.63,0,r.id,0,T.mercurio);
  if(fogo||cristal||enxofre) {
    const cor=fogo?T.fulminato:cristal?T.cristal:T.enxofre;
    p.peca('cinza',fogo?0x28100d:0x211829,r.x,r.y,z+.039,raio*1.12,.081,raio*1.07,0,-r.id,0,cor);
    p.peca('halo',cor,r.x,r.y,z+.23,raio,.31,raio);
  }
  if(resina && r.presa && !eter) aderencia(p,r,r.x+.18,r.y-.07,z+.85,t,T.resina);
  if (r.oleoAnterior!==undefined) {
    const de=estado.residuos?.find(o=>o.id===r.oleoAnterior);
    if (de) {
      const dx=r.x-de.x,dy=r.y-de.y;
      p.peca('petroleo',0x20132e,r.x-dx*.5,r.y-dy*.5,(z+p.altura(de.x,de.y))*.5+.024,
        Math.hypot(dx,dy)*.67,.061,.41,0,-Math.atan2(dy,dx),0,T.oleo);
    }
  }
  for (const id of r.corpos??[]) {
    if(id===r.presa) continue;
    const e=estado.entidades.find(o=>o.id===id && !o.morto);
    if(e && !e.tracao && Math.hypot(r.x-e.x,r.y-e.y)<r.raio+1) atracao(p,e,r,z+.78,t*1.22,T.resina,true);
  }
  if (r.elo || r.rastreado) {
    const e=estado.entidades.find(o=>o.id===(r.elo??r.rastreado) && !o.morto);
    if (e && Math.hypot(r.x-e.x,r.y-e.y)<r.raio+1) atracao(p,e,r,z+.55,t*1.43,r.elo?T.resina:T.enxofre,!!r.elo);
  }
  if(!(cristal||duro||fogo||mercurio||enxofre)) return;
  for(let i=0;i<8;i++) {
    const ang=r.id*1.7+i*2.4;
    const d=raio*(.084+.69*ciclo(i*.61));
    const k=ciclo(i*.492+t*(.76+.18*Math.sin(i)));
    const x=r.x+d*Math.cos(ang),y=r.y+d*Math.sin(ang);
    const h=p.altura(x,y);
    if (cristal||duro) {
      const altura=(.16+.34*ciclo(i*.38))*escala;
      const cor=cristal?T.cristal:T.resina;
      for(let j=0;j<3;j++) {
        const s=altura*(j===0?1:.59), a=ang+j*2.4;
        p.peca('gema',cristal?0x4b0b52:0x674115,x+.09*Math.cos(a),y+.09*Math.sin(a),h+s*.76,
          .31*s,s,.36*s,.11*Math.sin(a),-a,-.27-j*.29,cor);
      }
      if (i%2===1) p.peca('brilho',cor,x,y,h+altura*1.58+.54*k,.049*Math.sin(k*Math.PI));
    }
    if (mercurio) {
      const f=.21+.94*(1-k*k);
      const px=r.x+(x-r.x)*f, py=r.y+(y-r.y)*f;
      const tam=(.094+.13*ciclo(i*1.38))*escala*Math.sin(Math.PI*k);
      p.peca('azougue',0x1c3859,px,py,h+.058,tam*1.65,tam*1.72,tam,0,-ang,0,T.mercurio);
      p.peca('brilho',T.mercurio,px,py,h+.059+tam*1.7,tam*.26);
    }
    if(fogo) {
      const altura=escala*(.31+.16*Math.sin(i*38+t*4.1));
      const larg=escala*(.18+.16*ciclo(i*.39));
      p.peca('labareda',0xd22a04,x,y,h+altura*.81,larg,altura,larg,0,ang,.09,T.fulminato);
      p.peca('halo',T.fulminato,x,y,h+.18,larg*2.3,altura*1.9,larg*2.3);
      p.ligar('faisca',T.fulminato,x,y,h+.06+k*.8,x+.044,y-.05,h+.15+k*.8,.023*(1-k),0xffdd75);
    }
    if(enxofre || fogo && !(i%3)) {
      const f=Math.sin(Math.PI*k)*escala;
      const largo=f*(enxofre?.69:.48);
      const px=x+Math.sin(t*2+i)*k*.25;
      p.peca('bruma',enxofre?0x85510a:0x140905,px,y,h+.11+.79*k,largo,largo*1.32,largo,0,ang,.14,enxofre?T.enxofre:0x713b29);
      if(enxofre) {
        p.peca('brilho',T.enxofre,px,y,h+.11+.99*k,.034*f);
        p.peca('pedra',0x72440c,x,y,h+.052,.12,.079,.164,ang,.2,i,T.enxofre);
      }
    }
  }
}

export interface Ruptura extends Celula, Preparo {
  inicio: number; altura: number; raio: number; semente:number; grande:boolean; implosao?:boolean;
}

/** Estilhaços balísticos com tempos de queda diferentes e duas famílias de matéria no frasco misto. */
export function explodir(p:Palco,r:Ruptura,t:number) {
  const v=(t-r.inicio)/(r.grande ? 0.73:.47);
  if (r.implosao) {
    const queda = 1-unitario(v/.8);
    const raio = .08 + .48*queda;
    p.peca('halo',T.eter,r.x,r.y,r.altura,raio*3,raio*3,raio*3);
    p.peca('brilho',T.eter,r.x,r.y,r.altura,raio,raio,raio,0,t*7,0,0xe6afff);
    for (let i=0;i<14 && queda>0;i++) {
      const ang=i*2.4+v*2.6;
      const d=queda*r.raio*(.6+.4*ciclo(i*.28));
      const dx=Math.cos(ang), dy=Math.sin(ang);
      const z=r.altura+queda*Math.sin(i)*.46;
      p.ligar('faisca',T.eter,r.x+d*dx,r.y+d*dy,z,r.x+.58*d*dx,r.y+.58*d*dy,z,.07,0xffe9c1);
    }
    return;
  }
  const fulminato=contem(r,'fulminato');
  const n=r.grande?24:r.b?14:10;
  if(v<.34) {
    const raio=.12+Math.sin(Math.PI*v/.34)*(fulminato ? 0.66:.33)*(r.grande?1.8:1);
    p.peca('halo',T[r.a],r.x,r.y,r.altura,raio*3.1,raio*2.45,raio*3.1,0,t*7,0,T[r.b??r.a]);
    p.peca('brilho',T[r.a],r.x,r.y,r.altura,raio*.64,raio*.85,raio*.64,0,t*7,0,0xffefcd);
  }
  for(let i=0;i<n;i++) {
    const f=unitario(v*(1+.34*ciclo(i*.59)));
    if(f>=1) continue;
    const mistura=i%2?r.b??r.a:r.a;
    const cor=T[mistura];
    const ang=i*2.4+r.semente;
    const d=r.raio*(1-(1-f)**2)*(.46+.55*ciclo(i*.414));
    const x=r.x+Math.cos(ang)*d,y=r.y+Math.sin(ang)*d;
    const h=r.altura*(1-f)+p.altura(x,y)*f+4*f*(1-f)*(.38+.77*ciclo(i*.66))*(r.grande?1.64:1);
    const tamanho=.094*(1-f)*(r.grande?1.5:1);
    const fluida=mistura==='resina'||mistura==='mercurio'||mistura==='oleo';
    if (mistura==='fulminato') p.peca('labareda',0xdb2e04,x,y,h,tamanho*3,tamanho*5,tamanho*3,0,-ang,.7,0xffb131);
    else if (mistura==='enxofre'||mistura==='eter') p.peca('bruma',cor,x,y,h,tamanho*7,tamanho*6,tamanho*7,0,ang,0,mistura==='eter'?0x6311d1:0xffce9f);
    else p.peca(fluida?'gota':'caco',cor,x,y,h,tamanho,tamanho*(fluida?1.58:2.22),tamanho,ang+t*9,-ang,t*8,0xffc58c);
    if((fulminato || r.grande) && i%2===1) p.ligar('faisca',cor,x-.43*Math.cos(ang),y-.43*Math.sin(ang),h-.13,x,y,h,tamanho*.23,0xffd283);
  }
}
