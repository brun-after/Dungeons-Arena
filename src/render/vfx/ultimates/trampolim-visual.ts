import type { Graphics } from 'pixi.js';
import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { ticksDe } from '../../../core/tempo';
import { CELULA_PX } from '../../camera-calculo';
import { desenharFrascoEmVoo } from '../../frasco-em-voo';
import { QUEDA_FRASCO_TRAMPOLIM as QUEDA } from '../../movimento-visual';
import type { LotesAlquimicos } from './retorta-lotes';

type Trampolim = NonNullable<EstadoJogo['trampolins']>[number];
type Projetar = (x:number,y:number) => Celula;
const MEL = 0xffb34d, GEL = 0x138970, LUZ = 0x91ffca;
const TAU = Math.PI * 2;
const ABRIR = ticksDe(130), ONDA = ticksDe(420), SECAR = ticksDe(280);
const ALTURA = CELULA_PX * .86;
const limitar = (t:number) => Math.min(1,Math.max(0,t));

/** A ampola cai uma vez. O gel se comprime a cada novo contato, sobe
 * com os pés e volta a repousar com uma oscilação amortecida. */
function forma(c:Trampolim, tick:number, reduzido:boolean) {
  const idade=tick-c.desdeTick;
  const queda=reduzido ? 1 : limitar(idade/QUEDA);
  const abrir=reduzido ? 1 : limitar((idade-QUEDA+1)/ABRIR);
  const secar=limitar((c.ateTick-tick)/SECAR);
  const fase=limitar((tick-Math.max(c.desdeTick+QUEDA,c.impulsoTick ?? c.desdeTick))/ONDA);
  const onda=reduzido ? 1 : fase;
  const pulso=-Math.cos(onda*TAU*1.5)*Math.pow(1-onda,2);
  const raio=c.raio*(1-(1-abrir)**3);
  const altura=(.2+.55*Math.max(0,pulso)+.165*Math.min(0,pulso))*secar;
  const dx=.32*(1-queda), dy=.36*(1-queda);
  return { raio,altura,onda,secar,queda,x:c.x+dx,y:c.y+dy,h:.18+.73*(1-queda*queda) };
}

/** A onda geral é compartilhada. Cada corpo solta suas próprias gotas no
 * ponto onde pisou, inclusive quando vários saltam no mesmo passo. */
function impulsos(s:EstadoJogo,tick:number,perto:(x:number,y:number)=>boolean,
  gota:(x:number,y:number,z:number,raio:number,cor:number)=>void) {
  let total=0;
  for(const e of s.entidades) {
    const m=e.movimentoClasse?.modo;
    if(e.morto || m?.trampolim===undefined || m.partidaX===undefined || m.partidaY===undefined) continue;
    const t=(tick-m.desdeTick-(m.saltoInicial ? QUEDA : 0))/ticksDe(320);
    if(t<0 || t>=1 || !perto(m.partidaX,m.partidaY)) continue;
    if(++total>24) break;
    const arco=4*t*(1-t);
    for(let i=0;i<6;i++) {
      const a=i*TAU/6+m.trampolim, d=.21+.5*t;
      gota(m.partidaX+d*Math.cos(a),m.partidaY+d*Math.sin(a),.09+arco*(.43+.13*(i%3)),.067*(1-t),i%2 ? MEL : LUZ);
    }
  }
}

export function trampolins3d(p:LotesAlquimicos,s:EstadoJogo,reduzido:boolean,vista?:readonly number[]) {
  if(!s.trampolins?.length) return;
  const [x0=-Infinity,y0=-Infinity,x1=Infinity,y1=Infinity]=vista ?? [];
  const perto=(x:number,y:number,r=1)=>x+r>=x0 && y+r>=y0 && x-r<=x1 && y-r<=y1;
  let n=0;
  for(const c of s.trampolins) {
    if(c.desdeTick>s.tick || c.ateTick<=s.tick || !perto(c.x,c.y,c.raio)) continue;
    if(++n>24) break;
    const f=forma(c,s.tick,reduzido), piso=p.altura(c.x,c.y)+.035;
    if(f.queda<1) {
      p.peca('fulminato',GEL,f.x,f.y,piso+f.h,.15,.18,.15,2.9*f.queda,.42,-.52,LUZ);
      continue;
    }
    if(f.raio<=0) continue;
    p.peca('gel',GEL,c.x,c.y,piso,f.raio,f.altura,f.raio,0,0,0,LUZ);
    p.peca('onda',MEL,c.x,c.y,piso+.34*f.altura,.94*f.raio,.65*f.secar,.94*f.raio);
    if(f.onda<1) {
      const raio=f.raio*(.16+.77*f.onda);
      p.peca('onda',LUZ,c.x,c.y,piso+f.altura*(1-.72*f.onda)+.032,raio,1-f.onda,raio);
    }
  }
  if(!reduzido && n) impulsos(s,s.tick,perto,(x,y,z,r,cor)=>{
    p.peca('gota',cor,x,y,p.altura(x,y)+z,r,1.8*r,r,0,0,0,0xfff9d3);
  });
}

export function trampolins2d(g:Graphics,s:EstadoJogo,proj:Projetar,tick:number,reduzido:boolean,perto?:(x:number,y:number)=>boolean) {
  if(!s.trampolins?.length) return;
  let n=0;
  for(const c of s.trampolins) {
    if(c.desdeTick>tick || c.ateTick<=tick || (perto && !perto(c.x,c.y))) continue;
    if(++n>24) break;
    const f=forma(c,tick,reduzido);
    if(f.queda<1) {
      const p=proj(f.x,f.y);
      desenharFrascoEmVoo(g,p.x,p.y,f.queda,0,2.9*f.queda,GEL,1.7,ALTURA*f.h);
      continue;
    }
    if(f.raio<=0) continue;
    const anel=(raio:number,altura:number)=>{
      for(let i=0;i<=28;i++) {
        const a=i*TAU/28;
        const p=proj(c.x+raio*Math.cos(a),c.y+raio*Math.sin(a));
        if(!i) g.moveTo(p.x,p.y-altura*ALTURA);
        else g.lineTo(p.x,p.y-altura*ALTURA);
      }
      return g;
    };
    anel(f.raio,0).fill({color:GEL,alpha:.57*f.secar}).stroke({color:MEL,alpha:f.secar,width:2.3});
    anel(f.raio*.92,.34*f.altura).stroke({color:LUZ,width:1.5,alpha:.8*f.secar});
    anel(f.raio*.66,.69*f.altura).fill({color:LUZ,alpha:.22*f.secar});
    if(f.onda<1) anel(f.raio*(.16+.77*f.onda),f.altura*(1-.72*f.onda)).stroke({color:0xfaffed,width:2.5,alpha:1-f.onda});
  }
  if(!reduzido && n) impulsos(s,tick,perto ?? (()=>true),(x,y,z,r,cor)=>{
    const p=proj(x,y);
    g.ellipse(p.x,p.y-z*ALTURA,r*CELULA_PX,1.6*r*CELULA_PX).fill(cor);
  });
}
