import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { eter, projetar, type UltimateAlquimica as U } from '../../../combat/alquimista/ultimates-tipos';
import { borda, faseNucleo, TINTA as T } from './retorta-visual';
import { ciclo, TAU, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';
import { aderencia, atracao } from './retorta-reacoes';

function fulgor(p:Palco, de:Celula, ate:Celula, a:number,b:number,t:number, alto=.14, raio=.045) {
  const z=p.altura(de.x,de.y)+alto, h=p.altura(ate.x,ate.y)+alto;
  p.ligar('haste',a,de.x,de.y,z,ate.x,ate.y,h,raio,b);
  const k=ciclo(t);
  p.peca('brilho',b,de.x+(ate.x-de.x)*k,de.y+(ate.y-de.y)*k,z+(h-z)*k,raio*2.36);
}

/** Fios em órbita. A metade de trás sobe no campo gravitacional, a frente cruza o núcleo em profundidade. */
function singularidade(p:Palco,s:EstadoJogo,u:U,t:number) {
  const { giro, raio:r, escala }=faseNucleo(u,s.tick);
  const cor=borda(u);
  const z=p.altura(u.x,u.y), h=z+2.27*escala;
  p.peca('nucleo',T.eter,u.x,u.y,h,r,r,r,0,0,0,cor);
  p.peca('plasma',T.eter,u.x,u.y,h,r,r,r,0,0,0,cor);
  for(let i=0;i<5;i++) {
    let x=0,y=0,ph=0;
    const trecho=i<2?TAU:4.78;
    const n=i<2?36:23;
    for(let j=0;j<=n;j++){
      const k=j/n;
      const a=trecho*k+i*2.38+giro*(1.56-i*.19);
      const raio=r*(1.11+.22*i+(i>=2 ? 0.62*(1-k):0));
      const lateral=raio*Math.cos(a), fundo=raio*Math.sin(a);
      const dx=(fundo+lateral)*Math.SQRT1_2,dy=(fundo-lateral)*Math.SQRT1_2;
      const altura=h+fundo*.29+lateral*.22+Math.max(0,-fundo)*.63+.052*Math.sin(a*4+giro);
      const espessura=r*(i<2 ? 0.028:.016)*(1+.38*Math.sin(i+a*3))*(i<2?1:Math.sin(Math.PI*k));
      if(j>0) p.ligar('fita',i===0?0xffe8bc:i%2?cor:T.eter,x,y,ph,u.x+dx,u.y+dy,altura,espessura);
      x=u.x+dx;y=u.y+dy;ph=altura;
    }
  }
  // As partículas entram do perímetro até o horizonte. A matéria capturada aumenta a densidade da espiral.
  const n=13+Math.min(8,u.detritos)+Math.min(6,u.tiros);
  for(let i=0;i<n;i++){
    const k=ciclo(t*(.45+.08*(i%3))+i*.384);
    const ang=i*2.39+k*k*3.9+giro*.22;
    const d=r*.94+(u.raio-r*.94)*(1-k)**1.5;
    const px=u.x+Math.cos(ang)*d, py=u.y+Math.sin(ang)*d;
    const altura=z+.14+(h-z)*k+.34*Math.sin(ang+i)*k;
    const tam=(.048+.122*Math.sin(Math.PI*k))*escala;
    p.peca(i<u.detritos?'pedra':i%4?'brilho':'caco',i<u.detritos?0xbe8256:i%2?cor:T.eter,px,py,altura,tam*.73,tam*1.23,tam*.65,ang,giro,ang*3);
    p.ligar('faisca',i%2?cor:T.eter,u.x+Math.cos(ang-.13)*d,u.y+Math.sin(ang-.13)*d,altura-.14,px,py,altura,tam*.43);
  }
  for (const id of u.capturados) {
    const alvo=s.entidades.find(e=>e.id===id && !e.morto);
    if(alvo && !alvo.tracao && alvo.arquetipo!=='boss' && Math.hypot(alvo.x-u.x,alvo.y-u.y)<=u.raio) atracao(p,alvo,u,h,t*1.5,cor);
  }
  if(u.tipo==='horizonte' && u.hospedeiro) {
    const alvo=s.entidades.find(e=>e.id===u.hospedeiro && !e.morto);
    if(alvo) aderencia(p,alvo,u.x,u.y,h, t,cor);
  }
  if(u.tipo==='orbita') for(const ponto of u.pontos) {
    p.peca('caco',0x8b4375,ponto.x,ponto.y,p.altura(ponto.x,ponto.y)+.72,.19,.61,.21,.19,giro,.47,cor);
    atracao(p,ponto,u,h,t*1.23,cor);
  }
  if(u.tipo==='disco') {
    const ponta=projetar(u,u.rumo,u.raio+2);
    fulgor(p,u,ponta,0x324469,cor,t*1.9,.1,.082);
  }
  if(u.tipo==='supernova') for(const lado of [-1,1]){
    const k=ciclo(t*1.14);
    const ponto=projetar(u,u.rumo,0,lado*(r+2.2*k));
    p.peca('brilho',cor,ponto.x,ponto.y,h,.12,.24,.12,t,lado,giro,0xffdfaa);
  }
  if(u.tipo==='errante'||u.tipo==='eclipse') {
    const ponto=projetar(u,u.dir,1.52);
    fulgor(p,u,ponto,cor,0xffefc8,t*2,.44,.066);
    for(let i=1;i<=5;i++){
      const larg=.26*(1-i/7);
      const anterior=projetar(u,u.dir,-i*.41,.36*Math.sin(t*5+i));
      p.peca(u.tipo==='errante'?'gota':'brilho',cor,anterior.x,anterior.y,h-.26*i,larg,larg*1.8,larg,.6,t,.32);
    }
  }
}

function conduzir(p:Palco,u:U,t:number,k:number) {
  const a=T[u.a], b=T[u.b];
  if (u.tipo==='serpente'||u.tipo==='pavio'||u.tipo==='estrada'){
    const n=Math.min(55,u.pontos.length);
    for(let i=1;i<n;i++) {
      const de=u.pontos[i-1], ate=u.pontos[i];
      if(!de||!ate) continue;
      const queimou=u.cruzou||u.abertos.includes(i-1);
      const chama=queimou?T.fulminato:b;
      const alto=u.tipo==='pavio' ? 0.55:.083;
      fulgor(p,de,ate,queimou?0x842e16:a,chama,t*1.48+i*.43,alto,u.tipo==='pavio' ? 0.043:.085);
      if(u.tipo!=='serpente'||i%3===0) p.peca(queimou?'brilho':'gota',chama,ate.x,ate.y,p.altura(ate.x,ate.y)+alto,
        .16,queimou ? 0.32:.17,.16,.35,t,.2);
    }
    if(u.tipo==='serpente') p.peca('gota',T.enxofre,u.x,u.y,p.altura(u.x,u.y)+.34,.35,.39,.36,t,k,.57,0xffe29a);
    return;
  }
  if(u.tipo==='estufa'||u.tipo==='geleira'||u.tipo==='galeria') {
    const e=Math.atan2(u.rumo.x,u.rumo.y);
    for(const [i,o] of u.pontos.entries()) {
      if(u.abertos.includes(i)) continue;
      const h=p.altura(o.x,o.y);
      const altura=(u.tipo==='estufa' ? 0.8:.66)*unitario(k*6);
      if(u.tipo==='estufa'){
        p.peca('liquido',a,o.x,o.y,h+altura,.55,altura,.55,0,t,0,b);
        for(let j=0;j<4;j++){
          const ang=j*Math.PI*.5+i;
          p.peca('caco',b,o.x+.49*Math.cos(ang),o.y+.49*Math.sin(ang),h+altura*.74,.135,altura*.82,.145,.12,-ang,.28,a);
        }
      } else {
        p.peca('caco',a,o.x,o.y,h+altura,.61,altura,.23,0,e,(i%2?1:-1)*.08,b);
        if(u.refletiu) fulgor(p,o,projetar(o,u.rumo,u.raio),b,0xffedcf,t*2,.64);
      }
    }
  }
}

function corredores(p:Palco,u:U,t:number,k:number) {
  const a=T[u.a], b=T[u.b], r=u.raio;
  const estreita=u.tipo==='demolicao'?1-k:u.tipo==='prensa'?Math.max(.12,1.7*(1-k)):.65;
  for(const lado of [-1,1]){
    if(u.tipo==='pista'){
      const fim=projetar(u,u.rumo,0,lado*.5);
      fulgor(p,projetar(u,u.rumo,r*lado,lado*.5),fim,a,b,t*1.58,.12,.094);
      continue;
    }
    const faixa=r*lado*Math.min(.93,estreita);
    const de=projetar(u,u.rumo,-r,faixa), ate=projetar(u,u.rumo,r,faixa);
    fulgor(p,de,ate,a,b,t*1.4,.13,.075);
    for(let i=-4;i<=4;i++){
      const o=projetar(u,u.rumo,r*i/4,faixa);
      const h=p.altura(o.x,o.y);
      const elevacao=.26+.24*(.5+.5*Math.sin(i+lado*t*6));
      p.peca(u.tipo==='demolicao'?'caco':'gota',a,o.x,o.y,h+elevacao*.72,.21,elevacao,.25,.24,-t,lado*.2,b);
    }
  }
}

export function ultimate(p:Palco,s:EstadoJogo,u:U,t:number) {
  if(eter(u)) { singularidade(p,s,u,t); return; }
  const k=unitario((s.tick-u.inicio)/Math.max(1,u.fim-u.inicio));
  const h=p.altura(u.x,u.y), a=T[u.a], b=T[u.b];
  if ((u.tipo==='estufa'||u.tipo==='pavio') && !u.nos.length) {
    p.peca(u.tipo==='estufa'?'caco':'gota',a,u.x,u.y,h+.45,.29,.41,.29,0,t*2,.24,b);
    return;
  }
  switch (u.tipo) {
    case 'serpente': case 'pavio': case 'estrada': case 'estufa': case 'geleira': case 'galeria':
      conduzir(p,u,t,k);
      break;
    case 'cama': case 'demolicao': case 'prensa': case 'pista':
      corredores(p,u,t,k);
      break;
    case 'coroa':
      for(let i=0;i<8;i++) {
        if(u.abertos.includes(i)) continue;
        const ang=i*TAU/8-Math.PI;
        const o=projetar(u,u.rumo,u.raio*Math.cos(ang),u.raio*Math.sin(ang));
        p.peca('caco',a,o.x,o.y,p.altura(o.x,o.y)+.54,.31,.77,.27,.26,ang,.18,b);
      }
      break;
    case 'ariete':
      p.peca('gota',a,u.x,u.y,h+.71,.64,.69,.64,t*6,t,0,b);
      for(let i=1;i<6;i++){
        const o=projetar(u,u.dir,-i*.31,.19*Math.sin(i*2+t*8));
        const r=.26*(1-i/7);
        p.peca('gota',b,o.x,o.y,h+.61,r,r,r);
      }
      break;
    case 'colmeia':
      for(const alvo of u.pontos) atracao(p,alvo,u,h+1.31,t*1.24,b,true);
      for(let i=0;i<7;i++) {
        const ang=t*2+i*TAU/7;
        p.peca('gota',a,u.x+.33*Math.sin(ang),u.y+.33*Math.cos(ang),h+1.1+.28*Math.cos(ang*3),.24,.29,.24,t,ang,.29,b);
      }
      break;
    case 'matilha': case 'fornalha':
      for(let i=0;i<7;i++){
        const ang=(i*TAU/7)+t*(u.tipo==='matilha'?4:1.6);
        const d=u.tipo==='matilha'?1.43:.67;
        const x=u.x+Math.sin(ang)*d,y=u.y+Math.cos(ang)*d;
        const alt=.44+.33*Math.sin(ang*3+t);
        p.peca(u.tipo==='matilha'?'gota':'brilho',a,x,y,h+.51+alt*.56,.23,alt,.21,.48,ang,.21,b);
      }
      if(u.pontos.length===2 && u.pontos[0] && u.pontos[1]) fulgor(p,u.pontos[0],u.pontos[1],a,b,t*2,.48);
      break;
  }
}
