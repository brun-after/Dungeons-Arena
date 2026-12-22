import type { Graphics } from 'pixi.js';
import type { EstadoJogo } from '../../../core/estado';
import type { ContextoSimulacao } from '../../../core/contexto';
import type { Bomba, Residuo } from '../../../combat/alquimista/tipos';
import { destinoDaUltimate } from '../../../combat/alquimista/ultimates-impacto';
import { buracoNegro, eter, projetar, type UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';
import type { P } from '../cena';
import { CELULA_PX } from '../../camera-calculo';
import { alturaBomba, arremessoDeEter, borda, COR_CONTROLE, cores, faseNucleo, FATOR_FRASCO_ETER, hospedeiroDoFrasco, TINTA } from './retorta-visual';
import { desenharFrascoEmVoo } from '../../frasco-em-voo';
import type { TrilhasDeResina } from './retorta-resina';
import { trampolins2d } from './trampolim-visual';

type Projetar = (x:number,y:number)=>P;
const tau=Math.PI*2;
function disco(g:Graphics,p:P,r:number,giro:number,tom:number,altura:number):void {
  const x=p.x, y=p.y-altura;
  for (let j=0;j<2;j++) {
    if (j===1) g.circle(x,y,r).fill(0x080313).stroke({color:0xfff0ca,width:2});
    for (let i=0;i<6;i++) {
      const d=r*(1.1+i*0.35);
      const a=giro+i*2.4;
      for(let k=0;k<=20;k++) {
        const ang=(k/20-j)*Math.PI;
        const dx=Math.cos(ang)*d;
        const dy=Math.sin(ang)*d*0.32+dx*0.19;
        if (!k) g.moveTo(x+dx,y+dy);
        else g.lineTo(x+dx,y+dy);
      }
      g.stroke({ color:i%3?tom:0xffdf9a,width:Math.max(0.8,r*(0.16-i*0.016)),alpha:0.72-i*0.09 });
      if ((Math.sin(a)>0)===(j===1)) {
        const dx=Math.cos(a)*d;
        g.circle(x+dx,y+Math.sin(a)*d*0.32+dx*0.19,1.8).fill(0xffedc8);
      }
    }
  }
}

function trajetoria(g: Graphics,u:UltimateAlquimica,proj:Projetar,tick:number,tresD:boolean,reduzido:boolean):void {
  const p=proj(u.x,u.y);
  const { t, giro,raio,escala,altura,quebra }=faseNucleo(u,tick);
  const [cor,segunda]=cores(u);
  const lugar=(d:number,lado=0)=>projetar(u,u.rumo,d,lado);
  const ligar=(a:P,b:P,c:number,w=2)=>{
    const x=proj(a.x,a.y),y=proj(b.x,b.y);
    g.moveTo(x.x,x.y).lineTo(y.x,y.y).stroke({color:c,width:w,alpha:0.76});
  };
  if(eter(u)) {
    // A borda é projetada no terreno e permanece visível em 3D e com movimento reduzido.
    const tom=borda(u);
    for(let i=0;i<=36;i++) {
      const a=i*tau/36;
      const c=proj(u.x+Math.cos(a)*u.raio,u.y+Math.sin(a)*u.raio);
      if(!i)g.moveTo(c.x,c.y);
      else g.lineTo(c.x,c.y);
    }
    g.stroke({color:tom,width:t<0.16?2.6:1.2,alpha:t<0.16?0.94:0.5});
    if(!reduzido && quebra<1) {
      const inicio=proj(u.mira.x,u.mira.y);
      for(let i=0;i<12;i++) {
        const a=i*2.4+quebra*quebra*2.6;
        const d=CELULA_PX*(.39*(1-quebra)+(i%3*.22+.61)*Math.sin(Math.PI*quebra));
        const x=inicio.x+(p.x-inicio.x)*quebra+d*Math.cos(a);
        const y=inicio.y+(p.y-inicio.y)*quebra+d*(.64*Math.sin(a)-.52)-altura*CELULA_PX*.8;
        const r=4*(1-quebra);
        g.poly([x-r,y+r,x+r,y+r,x+Math.sin(a)*r,y-2*r]).fill(i%2?0xffefdc:tom);
      }
    }
    if(!tresD) disco(g,p,raio*CELULA_PX,reduzido?0:giro,tom,altura*CELULA_PX*.8);
    if(!reduzido) for(let i=0;i<5;i++) {
      const a=giro+i*tau/5;
      for(let j=0;j<10;j++) {
        const r=u.raio*escala*(0.94-0.071*j);
        const f=proj(u.x+Math.cos(a+0.14*j)*r,u.y+Math.sin(a+0.14*j)*r);
        if(!j)g.moveTo(f.x,f.y);
        else g.lineTo(f.x,f.y);
      }
      g.stroke({color:i%2?tom:0xbc91ff,width:1.4,alpha:0.4});
    }
    return;
  }
  switch(u.tipo) {
    case 'pavio': case 'estrada': case 'serpente': case 'matilha': case 'fornalha':
      for(let i=1;i<u.pontos.length;i++) {
        const a=u.pontos[i-1], b=u.pontos[i];
        if(a&&b) ligar(a,b,u.abertos.includes(i-1)?0xff8032:segunda,4);
      }
      g.circle(p.x,p.y,6).fill(cor);
      break;
    case 'estufa': case 'geleira': case 'galeria':
      for(const [i,n] of u.pontos.entries()) {
        if (u.abertos.includes(i)) continue;
        const c=proj(n.x,n.y),h=u.tipo==='estufa'?37:27;
        g.poly([c.x-13,c.y,c.x-9,c.y-h,c.x+2,c.y-h-6,c.x+14,c.y-h+2,c.x+12,c.y])
          .fill({color:cor,alpha:0.22}).stroke({color:segunda,width:1.7,alpha:0.82});
      }
      break;
    case 'demolicao': case 'prensa': case 'pista': case 'cama':
      for(const lado of [-1,1]) {
        const d = u.raio*lado*(u.tipo==='cama'?0.65:u.tipo==='pista'?0.35:1-t);
        ligar(lugar(-u.raio,d),lugar(u.raio,d),lado<0?cor:segunda,u.tipo==='cama'?2:5);
      }
      break;
    case 'ariete':
      ligar(u,projetar(u,u.dir,-1.2),segunda,9);
      g.circle(p.x,p.y,10).fill(cor);
      break;
    case 'coroa': case 'colmeia':
      for(let i=0;i<8;i++) {
        if (u.abertos.includes(i)) continue;
        const a=tau*i/8;
        const r = u.tipo==='coroa'? u.raio*(t<0.85?1:(1-t)/0.15):1.2;
        const n=proj(u.x+Math.cos(a)*r,u.y+Math.sin(a)*r);
        g.circle(n.x,n.y-7,5).fill(segunda);
      }
      for(const alvo of u.pontos) ligar(u,alvo,cor);
      break;
  }
}

export function desenharRetorta(g:Graphics,estado:EstadoJogo,proj:Projetar,alpha:number,tresD:boolean,reduzido:boolean,perto?:(x:number,y:number)=>boolean,resina?:TrilhasDeResina,ctx?:ContextoSimulacao):void {
  if(tresD) return;
  const tick=estado.tick+alpha;
  trampolins2d(g,estado,proj,tick,reduzido,perto);
  for(const e of estado.entidades) {
    const a=e.acao;
    if(!a || e.morto || !buracoNegro(a.habilidadeId) || (perto && !perto(e.x,e.y))) continue;
    const {voo,formar,altura,inclinacao}=arremessoDeEter((tick-a.inicioTick)/Math.max(1,a.lancamentoTick-a.inicioTick));
    const mira={x:a.alvoX,y:a.alvoY};
    const destino=ctx ? destinoDaUltimate({estado,ctx},e,mira) : mira;
    const de=proj(e.px,e.py), ate=proj(destino.x,destino.y);
    const x=de.x+(ate.x-de.x)*voo, y=de.y+(ate.y-de.y)*voo;
    const h=(altura*(1-voo)+.55*voo)*CELULA_PX*.8;
    const giro=(inclinacao+(reduzido ? 0 : voo*tau))*(ate.x<de.x?-1:1);
    desenharFrascoEmVoo(g,x,y,voo,CELULA_PX*(reduzido ? .4 : 1),giro,TINTA.eter,1+(FATOR_FRASCO_ETER-1)*formar,h);
  }
  for(const u of estado.ultimatesAlquimicas ?? []) {
    if (!perto || perto(u.x,u.y)) trajetoria(g,u,proj,tick,tresD,reduzido);
  }
  resina?.iniciar(estado.tick);
  const desenharCola = (r: Bomba | Residuo) => {
    resina?.campo(estado,r,(de,ate,w,k)=>{
      const a=proj(de.x,de.y), b=proj(ate.x,ate.y);
      const x=(a.x+b.x)/2, y=(a.y+b.y)/2+Math.sin(k)*w*6;
      const faixa=w*CELULA_PX;
      g.moveTo(a.x,a.y).quadraticCurveTo(x,y,b.x,b.y).stroke({color:0x9a5210,width:faixa*1.55,alpha:.61,cap:'round'});
      g.moveTo(a.x,a.y).quadraticCurveTo(x,y,b.x,b.y).stroke({color:0xffce58,width:faixa*.32,alpha:.55,cap:'round'});
      g.circle(x+faixa*Math.sin(2*k),y,faixa*.14).fill(0xe5982e);
    },(alvo,de)=>{
      const p=proj(alvo.x,alvo.y);
      if(de) {
        const q=proj(de.x,de.y);
        g.moveTo(q.x,q.y-7).quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2+5,p.x,p.y-7).stroke({color:0xffbb42,width:2});
      }
      g.ellipse(p.x,p.y-5,3,5).fill(0xffbf43);
    });
  };
  for(const b of estado.bombas ?? []) if (b.aderidos && (!perto || perto(b.x,b.y))) desenharCola(b);
  for(const r of estado.residuos ?? []) {
    if(perto&&!perto(r.x,r.y)) continue;
    desenharCola(r);
    if(resina && (r.escorreAte || r.presa) && r.a==='resina' && !r.b) continue;
    const [a,b]=cores(r);
    for(let i=0;i<=24;i++) {
      const ang=i*tau/24;
      const p=proj(r.x+r.raio*Math.cos(ang),r.y+r.raio*Math.sin(ang));
      if(!i)g.moveTo(p.x,p.y);
      else g.lineTo(p.x,p.y);
    }
    g.fill({color:a,alpha:0.24}).stroke({color:b,alpha:0.65,width:1.4});
  }
  resina?.finalizar();
  for(const b of estado.bombas ?? []) {
    const centro = b.transportada ? b : hospedeiroDoFrasco(estado,b,tick) ?? b;
    if(perto&&!perto(centro.x,centro.y)) continue;
    const [cor,outra]=cores(b);
    const p=proj(centro.x,centro.y);
    const h=CELULA_PX*alturaBomba(b,tick)*0.8;
    const r=b.fragmento?4.5:8;
    g.ellipse(p.x,p.y,0.9*r,0.36*r).fill({color:0x130b1e,alpha:0.55});
    if (!reduzido && !b.presa && !b.fixada && b.captura===undefined) {
      const antes=proj(b.x-b.vx*3,b.y-b.vy*3);
      const pulso = b.controle && (b.controleAte ?? 0) > tick ? COR_CONTROLE[b.controle] : undefined;
      g.moveTo(antes.x,antes.y-h).lineTo(p.x,p.y-h).stroke({color:pulso ?? outra,alpha:pulso ? 0.85 : 0.46,width:r*0.7});
    }
    g.circle(p.x,p.y-h,r).fill(cor).stroke({color:outra,width:1.8});
    g.rect(p.x-r*0.4,p.y-h-1.4*r,r*0.82,r*0.53).fill(outra);
    g.circle(p.x-r*0.38,p.y-h-0.38*r,r*0.22).fill(0xffffdc);
  }
}
