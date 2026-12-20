import { ancoraVisual } from './retorta-tracao';
import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { contem, type Formula, type Preparo, type Residuo } from '../../../combat/alquimista/tipos';
import { ciclo, TAU, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';
import { TINTA as T } from './retorta-visual';

export interface MiraAlquimica extends Celula {
  aliado?: boolean | undefined;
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
  const raio=.76+.1*Math.sin(t*5);
  for (let i=0;i<4;i++) {
    const ang = i*Math.PI/2+.78;
    const x = m.x+Math.cos(ang)*raio, y = m.y+Math.sin(ang)*raio;
    const z = p.altura(x,y)+.055;
    p.ligar('faisca',i%2?b:a,x,y,z+.24,x-.32*Math.cos(ang),y-.32*Math.sin(ang),z,.11);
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
    if (laco||clara) p.ligar(clara?'fita':'haste',cor,x,y,altura,px,py,ph,clara ? 0.039:.019,clara?0xfff4cc:cor);
    x=px; y=py; altura=ph;
  }
  const s=4*fase*(1-fase);
  p.peca(laco?'gota':'caco',cor,de.x+dx*fase-dy*s*curva,de.y+dy*fase+dx*s*curva,
    h+(z-h)*fase+s*(laco?-.18:.38),.086,.12,.083,t*4,t*2,0,0xfff5dd);
}

export function aderencia(p:Palco, alvo:Celula, x:number,y:number,z:number, t:number, cor:number) {
  const piso=p.altura(alvo.x,alvo.y);
  for(let i=0;i<3;i++) {
    const a=TAU*i/3+.6;
    const ax=alvo.x+.29*Math.sin(a), ay=alvo.y+.29*Math.cos(a);
    const h=piso+.29+.13*i;
    const r=.054+.009*Math.sin(t*5+i);
    p.ligar('haste',cor,ax,ay,h,x,y,z,r,0xf5ffcf);
    p.peca('gota',cor,ax,ay,h,r*2.6,r*3.3,r*2.6);
  }
}

/** Um núcleo pequeno, aberto e baixo distingue o campo de Éter da singularidade da ultimate. */
function convergir(p:Palco,r:Residuo,z:number,t:number,cor:number) {
  const h=z+(r.presa?1.19:.49)+.052*Math.sin(4*t);
  const ancora=ancoraVisual(r);
  p.peca('gota',0x352460,ancora.x,ancora.y,h,.22,.25,.22,0,t,0,cor);
  if (r.presa) aderencia(p,r,ancora.x,ancora.y,h,t,cor);
  const n=4;
  for(let i=0;i<n;i++) {
    const k=ciclo(i*.399+t*(.64+.06*(i%3)));
    const ang=i*2.4+t*.32+k*k*2.15;
    const d=Math.min(r.raio,1.34)*(1-k)+.12;
    const x=ancora.x+d*Math.cos(ang),y=ancora.y+d*Math.sin(ang);
    const ph=z+.09+(h-z)*k*k+.44*Math.sin(k*Math.PI);
    const tam=.115*Math.sin(k*Math.PI)+.024;
    p.peca(i%3?'caco':'pedra',i%2?T.eter:cor,x,y,ph,tam,tam*1.47,tam,t*3+i,ang,t*2);
    const ant=d+.25;
    p.ligar('faisca',cor,ancora.x+ant*Math.cos(ang-.14),ancora.y+ant*Math.sin(ang-.14),ph-.04,x,y,ph,.027);
  }
}

/** Uma lâmina de líquido com lobos irregulares e gotas, em vez de um decalque circular. */
function espalhar(p:Palco,r:Residuo,z:number,t:number,tamanho:number,cor:number,outra:number,oleo:boolean) {
  const a=Math.atan2(r.rumoY??0,r.rumoX??1);
  const eixo=oleo?1.27:1.06;
  const preso=r.endureceEm!==undefined;
  const base=oleo?0x20355f:0x446523;
  p.peca('liquido',base,r.x,r.y,z+.044,tamanho*.72*eixo,.088,tamanho*.55,0,-a,0,cor);
  for(let i=0;i<6;i++){
    const ang=r.id*.87+i*TAU/6;
    const radial=tamanho*(.51+.12*Math.sin(ang*3.1));
    const x=r.x+Math.cos(ang)*radial, y=r.y+Math.sin(ang)*radial;
    const h=p.altura(x,y);
    const escala=tamanho*(.37+.07*Math.sin(i*13));
    p.peca('liquido',i%2?cor:base,x,y,h+.041,escala,oleo ? 0.046:.094,escala*.69,0,-ang,0,i%3?cor:outra);
    const bolha=ciclo(t*.72+i*.361);
    if (oleo && i%2===0) {
      const dx=Math.cos(a)*tamanho*.3, dy=Math.sin(a)*tamanho*.3;
      const lx=x+dx*(2*bolha-1),ly=y+dy*(2*bolha-1);
      p.ligar('faisca',T.oleo,lx-.45*dx,ly-.45*dy,h+.112,lx,ly,h+.123,.032,0xf6f5ce);
    }
    if (!oleo || r.inflamou || preso) {
      const cresce=.06+.08*bolha;
      p.peca('gota',i%2?cor:outra,x,y,h+.1+bolha*.13,cresce,.24*(1-bolha)+.06,cresce,0,ang,.16);
    }
  }
}


export function campo(p:Palco, estado:EstadoJogo,r:Residuo,t:number) {
  const z=p.altura(r.x,r.y);
  const u=unitario((estado.tick-r.desdeTick+1)/9), v=unitario((r.ateTick-estado.tick)/16);
  const escala=(.38+.62*(1-(1-u)**3))*Math.max(.08,Math.sqrt(v));
  const raio=r.raio*escala;
  const a=T[r.a], b=r.b?T[r.b]:a;
  const resina=contem(r,'resina'), oleo=contem(r,'oleo'), eter=contem(r,'eter');
  const fogo=contem(r,'fulminato')||r.inflamou;
  if(eter) convergir(p,r,z,t,r.a==='eter'?b:a);
  if(resina||oleo) espalhar(p,r,z,t,raio*(eter ? 0.44:1),oleo?T.oleo:T.resina,resina?T.resina:b,oleo);
  if(fogo && !oleo && !eter) {
    p.peca('liquido',0x2b1410,r.x,r.y,z+.055,raio*.68,.095,raio*.63,0,r.id,0,0xff560f);
    p.peca('brilho',0xe64108,r.x,r.y,z+.137,raio*.23,.079,raio*.21,t*.1,0,0,T.fulminato);
  }
  if (contem(r,'mercurio') && !eter) p.peca('liquido',0x0e466d,r.x,r.y,z+.072,raio*.51,.101,raio*.5,0,r.id,0,T.mercurio);
  if (contem(r,'enxofre') && !fogo && !eter) p.peca('pedra',0x9a6723,r.x,r.y,z+.08,.185,.146,.211,0,r.id,0,T.enxofre);
  if(resina && r.presa && !eter) aderencia(p,r,r.x+.18,r.y-.07,z+.85,t,T.resina);
  if (r.oleoAnterior!==undefined) {
    const de=estado.residuos?.find(o=>o.id===r.oleoAnterior);
    if (de) p.ligar('haste',0x304773,de.x,de.y,p.altura(de.x,de.y)-.05,r.x,r.y,z-.05,.17,T.oleo);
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
  // As características se compõem. Cristal brota, Mercúrio se reúne em contas, Enxofre sobe em filetes.
  const quantidade=eter?5:8;
  for(let i=0;i<quantidade;i++) {
    const ang=r.id*1.7+i*2.4;
    const d=raio*(.22+.64*ciclo(i*.61))*(eter ? 0.5:1);
    const k=ciclo(i*.492+t*(1.1+.2*Math.sin(i)));
    const x=r.x+d*Math.cos(ang),y=r.y+d*Math.sin(ang);
    const h=p.altura(x,y);
    if (!eter && (contem(r,'cristal') || fogo || contem(r,'mercurio'))) {
      const forma=contem(r,'cristal')?T.cristal:fogo?0xe1470d:T.mercurio;
      p.ligar('haste',forma,r.x,r.y,z+.096,x,y,h+.073,(fogo ? 0.025:.044)*escala,forma);
    }
    if (contem(r,'cristal') || r.endureceEm!==undefined && estado.tick>=r.endureceEm) {
      const altura=(.18+.22*ciclo(i*2.28))*escala;
      p.peca('caco',a,x,y,h+altura*.63,.119,altura,.128,.32*Math.sin(i),-ang,.35,b);
    }
    if (contem(r,'mercurio')) {
      const tam=(.085+.095*ciclo(i*1.38))*escala;
      p.peca('gota',0x325b8b,x,y,h+tam+.16*(1-k)*k,tam,tam*(.68+.3*Math.sin(i+t*3)),tam,0,0,0,T.mercurio);
    }
    if(fogo || contem(r,'enxofre')) {
      const cor=fogo?T.fulminato:T.enxofre;
      const altura=escala*(fogo ? 0.34:.61)*(1+.52*Math.sin(i*38+t*4.1));
      if(fogo) p.peca('pedra',0x5c211a,x,y,h+.034,.124,.09,.135,ang,t*.05,i,cor);
      const f=(1-k)*.077*escala;
      p.ligar('faisca',cor,x,y,h+.1+altura*k,x+.086*Math.sin(t*4+i),y+.035,h+.11+altura*(k+.44),f,0xffdf8a);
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
    p.peca('brilho',T.eter,r.x,r.y,r.altura,raio,raio,raio,0,t*7,0,0x221234);
    for (let i=0;i<14 && queda>0;i++) {
      const ang=i*2.4+v*2.6;
      const d=queda*2.6*(.6+.4*ciclo(i*.28));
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
    p.peca('brilho',T[r.a],r.x,r.y,r.altura,raio,raio*1.27,raio,0,t*7,0,0xffefcd);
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
    const tamanho=.128*(1-f)*(r.grande?1.5:1);
    const fluida=mistura==='resina'||mistura==='mercurio'||mistura==='oleo';
    p.peca(fluida?'gota':'caco',cor,x,y,h,tamanho,tamanho*(fluida?1.12:2.22),tamanho,ang+t*9,-ang,t*8,0xfff5cb);
    if(fulminato || r.grande) p.ligar('faisca',cor,x-.43*Math.cos(ang),y-.43*Math.sin(ang),h-.13,x,y,h,tamanho*.52,0xffd283);
  }
}
