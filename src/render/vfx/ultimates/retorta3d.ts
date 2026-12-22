import { raioDeRuptura, RAIO_IMPLOSAO, RAIO_IMPLOSAO_CACO } from '../../../combat/alquimista/alcance';
import { corposEmTracao, materiaEmTracao } from './retorta-tracao';
import { trampolins3d } from './trampolim-visual';
import type { Scene } from 'three';
import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { DT_MS } from '../../../core/loop';
import { contem, type Bomba, type Residuo } from '../../../combat/alquimista/tipos';
import type { UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';
import { alturaBomba, COR_CONTROLE, hospedeiroDoFrasco, TINTA } from './retorta-visual';
import { ciclo, LotesAlquimicos, type Altura } from './retorta-lotes';
import { aderencia, atracao, campo, explodir, prever, type MiraAlquimica, type Ruptura } from './retorta-reacoes';
import { ultimate } from './retorta-fenomenos';
import { TrilhasDeResina } from './retorta-resina';
import { TrilhasDeslize, VERDE_DESLIZE, reflexoDeslize } from '../../movimento/trilhas-deslize';
export type { MiraAlquimica } from './retorta-reacoes';

interface Rastro extends Ruptura {
  quadro: number;
  caminho?: Float32Array;
  amostras: number;
  tick: number;
  quicou: number;
  detona: boolean;
}
const MAX_RASTROS=96, MAX_RUPTURAS=28;
const AMOSTRAS=8;
/** Tangente da metade da virada. Os dois trechos compartilham o mesmo corte. */
function corte(a:Celula,b:Celula,c:Celula) {
  const x=b.x-a.x, y=b.y-a.y, u=c.x-b.x, v=c.y-b.y;
  const soma=Math.hypot(x,y)*Math.hypot(u,v)+x*u+y*v;
  return Math.max(-1,Math.min(1,(x*v-y*u)/Math.max(.0001,soma)));
}
function visivel(vista: readonly number[] | undefined, p: Celula, raio: number) {
  return !vista || p.x+raio>=(vista[0]??-Infinity) && p.y+raio>=(vista[1]??-Infinity)
    && p.x-raio<=(vista[2]??Infinity) && p.y-raio<=(vista[3]??Infinity);
}

export class Retorta3d {
  private readonly palco: LotesAlquimicos;
  private readonly resina = new TrilhasDeResina();
  private readonly deslizes = new TrilhasDeslize();
  private readonly rastros = new Map<number,Rastro>();
  private readonly rupturas: Ruptura[]=[];
  private numero=0;
  private tick=-1;

  constructor(cena: Scene, altura: Altura, private readonly pes?: (e:{id:string})=>Celula|undefined) {
    this.palco = new LotesAlquimicos(cena, altura);
  }

  private faixa(a:Celula, b:Celula, w:number, k:number, t:number) {
    const p=this.palco;
    const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
    const ha=p.altura(a.x,a.y), hb=p.altura(b.x,b.y);
    if (d<.01 || Math.abs(ha-hb)>1) return;
    const x=(a.x+b.x)/2, y=(a.y+b.y)/2, h=(ha+hb)/2;
    const ang=-Math.atan2(dy,dx), luz=0xffda86;
    p.peca('trilha',0x994509,x,y,h+.038,.77*Math.hypot(d,hb-ha),.087*w,w,0,ang,Math.atan2(hb-ha,d),TINTA.resina);
    const lado=Math.sin(k*2.4), l=w*(.72+.62*Math.abs(lado))*Math.sign(lado);
    const px=x-dy*l/d, py=y+dx*l/d, gota=w*(.09+.12*Math.abs(lado));
    p.peca('liquido',0xc77819,px,py,p.altura(px,py)+.04,gota,.073*w,gota*.71,0,ang,0,luz);
    if (w>.36) {
      const f=ciclo(t*.89+k*.618);
      const u=x+dx*(f-.5), v=y+dy*(f-.5);
      p.peca('brilho',luz,u,v,p.altura(u,v)+.11,.052*Math.sin(Math.PI*f),.021,.03,0,ang);
    }
  }

  amostrar(desenhar: () => void): void {
    try {
      this.palco.amostrar();
      desenhar();
    } finally {
      this.palco.iniciar(0);
      this.palco.finalizar();
    }
  }

  private lembrar(s:EstadoJogo, p:Bomba | UltimateAlquimica | Residuo, h:number, t:number, centro:Celula=p) {
    let r=this.rastros.get(p.id);
    const bomba='chegada' in p;
    if (!r) {
      if(this.rastros.size>=MAX_RASTROS) return;
      r={
        x:p.x,y:p.y,altura:h,a:p.a,...(p.b && {b:p.b}),grande:'tipo' in p, implosao:'desdeTick' in p && !bomba,
        semente:p.id,inicio:t,raio:bomba ? raioDeRuptura(p) : 'tipo' in p ? Math.min(5,p.raio) :
          p.caco ? RAIO_IMPLOSAO_CACO : RAIO_IMPLOSAO,
        quadro:this.numero,amostras:0,tick:-1,quicou:0,detona:!bomba || !p.fragmento,
      };
      this.rastros.set(p.id,r);
    }
    r.quadro=this.numero;
    r.x=centro.x; r.y=centro.y; r.altura=h;
    if (!bomba) return;
    if (r.quicou!==p.quicou) {
      if(r.tick>=0 && !p.fragmento && this.rupturas.length<MAX_RUPTURAS) this.rupturas.push({
        a:'mercurio',x:p.x,y:p.y,altura:h,inicio:t,raio:.58,grande:false,semente:p.id,
      });
      r.quicou=p.quicou;
    }
    if (p.presa || p.fixada || p.captura===undefined && Math.hypot(p.vx,p.vy)<.01) {
      r.amostras=0;
      return;
    }
    const pontos=r.caminho??=new Float32Array(3*AMOSTRAS);
    if (s.tick!==r.tick) {
      if (s.tick-r.tick>7 || Math.hypot(p.x-(pontos[0]??p.x),p.y-(pontos[1]??p.y))>2.3) r.amostras=0;
      pontos.copyWithin(3,0,3*(AMOSTRAS-1));
      r.amostras=Math.min(AMOSTRAS,r.amostras+1);
      r.tick=s.tick;
    }
    pontos[0]=p.x; pontos[1]=p.y; pontos[2]=h;
    let x=p.x,y=p.y,z=h;
    for(let i=1;i<r.amostras;i++){
      const px=pontos[i*3]??x,py=pontos[i*3+1]??y,ph=pontos[i*3+2]??z;
      const k=1-i/AMOSTRAS, cor=TINTA[i<4||!p.b?p.a:p.b];
      this.palco.ligar('fita',cor,px,py,ph,x,y,z,(p.fragmento ? 0.014:.033)*k);
      if(!p.fragmento && i%2===1) this.palco.peca('brilho',cor,px,py,ph+k*.1,k*.052);
      x=px; y=py; z=ph;
    }
  }

  private bomba(s:EstadoJogo,b:Bomba,t:number,alvo?:Celula) {
    const p=this.palco;
    const a=TINTA[b.a], outra=b.b?TINTA[b.b]:a;
    const centro=b.transportada ? b : alvo ?? b;
    const piso=p.altura(centro.x,centro.y);
    const voo=!b.presa && !b.fixada && (b.captura!==undefined || s.tick<b.chegada && Math.hypot(b.vx,b.vy)>.01);
    // Deslocamento para o ombro voltado à câmera. A cola continua conectada ao corpo quando ele anda.
    const x=alvo?alvo.x+.34:b.x, y=alvo?alvo.y+.04:b.y;
    const h=piso+(alvo ? 0.94:voo?alturaBomba(b,s.tick):b.fragmento ? 0.14:.254);
    this.lembrar(s,b,h,t,centro);
    const ang=Math.atan2(b.vx,b.vy);
    const giro=voo?(s.tick-b.desdeTick)*.14:alvo ? 0.44:0;
    if(b.fragmento) {
      p.peca('caco',TINTA.cristal,x,y,h,.092,.21,.092,voo?1.24:.39,ang,t*2,outra);
      return;
    }
    const r=(b.b ? 0.282:.251)*(b.detonar?1.14:1);
    p.peca('halo',a,x,y,h,r*2.43,r*2.21,r*2.43,0,0,0,outra);
    p.peca(b.a,a,x,y,h,r,r,r,giro,ang,alvo?-.52:0,outra);
    if(alvo) aderencia(p,alvo,x,y,h,t,TINTA.resina);
    if(b.fixada) p.peca('seiva',0x875013,x,y,piso+.041,.63,.12,.47,0,b.id,0,TINTA.resina);
    if(voo && b.controle && !alvo && b.captura===undefined) {
      const dono=s.entidades.find(e=>e.id===b.donoId);
      if(dono && b.controle==='atrair') atracao(p,b,dono,p.altura(dono.x,dono.y)+.8,t*2.6,COR_CONTROLE.atrair,false,h);
      if(dono && b.controle==='repelir') atracao(p,dono,b,h,t*2.6,COR_CONTROLE.repelir);
    }
    if (!voo) {
      // O prazo da aderência não é um pavio. O frasco à espera de Detonar mantém só o brilho.
      const fim=b.acionarEm??(b.mina?b.ateTick:undefined);
      const falta=fim===undefined?0:Math.min(1, Math.max(0,(fim-s.tick)/55));
      const intensidade=.052+.026*(1+Math.sin(t*(fim!==undefined && falta<.5?21:7)));
      if (fim!==undefined) p.ligar('haste',0x945127,x,y,h+.22,x+.09*falta,y,h+.33+.15*falta,.017);
      p.peca('brilho',fim!==undefined && falta<.35?0xff6634:outra,x+.09*falta,y,h+.33+.15*falta,intensidade);
      p.peca('halo',0xff7828,x+.09*falta,y,h+.33+.15*falta,intensidade*3.7);
    }
    if (voo && b.b) {
      const k=ciclo(t*4+b.id);
      p.peca('gota',outra,x-b.vx*1.9,y-b.vy*1.9,h+.13*Math.sin(k*6.28),.043,.092,.043);
    }
  }

  quadro(s:EstadoJogo, agoraMs=s.tick*DT_MS, vista?:readonly number[], jogador?:Celula|null, mira?:MiraAlquimica, reduzido=false):void {
    const p=this.palco;
    const t=agoraMs*.001;
    if (s.tick<this.tick || s.tick-this.tick>30) {
      this.rastros.clear();
      this.rupturas.length=0;
    }
    this.tick=s.tick;
    this.numero++;
    p.iniciar(t);
    if (mira && jogador) prever(p,mira,jogador,t);
    corposEmTracao(p,s,vista);
    trampolins3d(p,s,reduzido,vista);
    this.deslizes.quadro(s,({pontos,resina},f)=>{
      let total=0;
      for (let i=1;i<pontos.length;i++) {
        const a=pontos[i-1], b=pontos[i];
        if (a && b) total+=Math.hypot(b.x-a.x,b.y-a.y);
      }
      let inicio=0, entrada=0;
      for (let i=1;i<pontos.length;i++) {
        const a=pontos[i-1], b=pontos[i], c=pontos[i+1];
        if (!a || !b) continue;
        const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
        const saida=c ? corte(a,b,c) : 0;
        if (d>.01 && visivel(vista,a,d+1)) {
          const ha=p.altura(a.x,a.y), hb=p.altura(b.x,b.y), dh=hb-ha;
          if (Math.abs(dh)<=1) {
            p.cortesDoDeslize(entrada,-saida,inicio,total-inicio-d);
            p.peca('deslize',VERDE_DESLIZE,(a.x+b.x)/2,(a.y+b.y)/2,(ha+hb)/2+.038,
              Math.hypot(d,dh)/2,1,f*(resina ? .63 : .54),0,-Math.atan2(dy,dx),Math.atan2(dh,d),reflexoDeslize(resina));
          }
        }
        inicio+=d;
        entrada=saida;
      }
    },this.pes);
    for (const e of s.entidades) if (e.retorta?.mutacoes && visivel(vista,e,6)) {
      for (const d of e.retorta.mutacoes) materiaEmTracao(p,s,e,d);
    }
    let n=0;
    if(s.bombas) for(const b of s.bombas) {
      const alvo=hospedeiroDoFrasco(s,b,s.tick);
      if (!visivel(vista,alvo ?? b,3)) continue;
      if (++n>80) break;
      this.bomba(s,b,t,alvo);
      if (b.capturasVisuais) materiaEmTracao(p,s,b,b);
    }
    n=0;
    if(s.ultimatesAlquimicas) for (const u of s.ultimatesAlquimicas) {
      if (!visivel(vista,u,u.raio+3)) continue;
      if (++n>8) break;
      ultimate(p,s,u,t);
      materiaEmTracao(p,s,u,u);
      this.lembrar(s,u,p.altura(u.x,u.y)+.66,t);
    }
    n=0;
    this.resina.iniciar(s.tick);
    const desenharCola = (r: Bomba | Residuo) => {
      this.resina.campo(s,r,(a,b,w,k)=>{ this.faixa(a,b,w,k,t); },(alvo,de,k)=>{
        const z=p.altura(alvo.x,alvo.y);
        const f=ciclo(.82*t+k*.29);
        p.peca('gota',0xc47c1b,alvo.x+.22,alvo.y,z+.52-.37*f,.088,.13+.11*f,.087,0,k,.26,TINTA.resina);
        if(de) atracao(p,de,alvo,z+.49,t+k*.27,TINTA.resina,true);
      });
    };
    for(const b of s.bombas ?? []) if (b.aderidos && visivel(vista,b,3)) desenharCola(b);
    if(s.residuos) for (const r of s.residuos) {
      if (!visivel(vista,r,r.raio+1)) continue;
      if(++n>30) break;
      campo(p,s,r,t);
      desenharCola(r);
      materiaEmTracao(p,s,r,r);
      if(contem(r,'eter')) this.lembrar(s,r,p.altura(r.x,r.y)+.65,t);
    }
    this.resina.finalizar();
    // As transições são somente visuais. Mudar a câmera ou voltar no replay não cria uma explosão.
    for(const [id,r] of this.rastros) if (r.quadro!==this.numero) {
      this.rastros.delete(id);
      if (!r.detona || !visivel(vista,r,2) || this.rupturas.length>=MAX_RUPTURAS) continue;
      if (r.implosao ? s.residuos?.some(c=>c.id===id) : r.grande ? s.ultimatesAlquimicas?.some(u=>u.id===id) : s.bombas?.some(b=>b.id===id)) continue;
      r.inicio=t;
      this.rupturas.push(r);
    }
    let j=0;
    for(const r of this.rupturas) {
      if(t<r.inicio || t-r.inicio>(r.grande ? 0.73:.47)) continue;
      if(visivel(vista,r,r.raio)) explodir(p,r,t);
      this.rupturas[j++]=r;
    }
    this.rupturas.length=j;
    p.finalizar();
  }
  destruir():void {
    this.deslizes.limpar();
    this.rastros.clear();
    this.rupturas.length=0;
    this.palco.destruir();
  }
}
