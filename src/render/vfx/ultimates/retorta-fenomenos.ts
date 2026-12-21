import type { Celula } from '../../../core/comandos';
import type { EstadoJogo } from '../../../core/estado';
import { eter, projetar, type UltimateAlquimica as U } from '../../../combat/alquimista/ultimates-tipos';
import { borda, faseNucleo, TINTA as T } from './retorta-visual';
import { ciclo, TAU, unitario, type LotesAlquimicos as Palco } from './retorta-lotes';
import { abrir, brasa, chama, fio, fuligem, lasca, marfim, prata, pulso, veio } from './retorta-fios';

const lados=[-1,1] as const;
const angulo=(o:Celula)=>Math.atan2(o.x,o.y);
const piso=(p:Palco,o:Celula)=>p.altura(o.x,o.y);
const ponto=(de:Celula,ate:Celula,k:number)=>({x:de.x+(ate.x-de.x)*k,y:de.y+(ate.y-de.y)*k});

function calor(p:Palco,o:Celula,z:number,tamanho:number) {
  p.peca('halo',0xcc4417,o.x,o.y,z+.39*tamanho,1.31*tamanho,tamanho,1.31*tamanho,0,0,0,0xffac52);
}

/** O disco de acreção já contém o material incandescente. Os arcos incompletos
 * acompanham sua inclinação e quebram a borda sem fechar outro aro sólido. */
function acrecao(p:Palco,u:U,h:number,r:number,giro:number,cor:number) {
  p.peca('halo',T.eter,u.x-r*.64,u.y-r*.64,h+r*.33,2.72*r,1.97*r,2.74*r,0,0,0,cor);
  p.peca('nucleo',T.eter,u.x,u.y,h,r,r,r,0,0,0,cor);
  p.peca('plasma',T.eter,u.x,u.y,h,r,r,r,0,0,0,cor);
  for (let i=0;i<3;i++) {
    let x=0,y=0,z=0;
    const n=27-i*6;
    for(let j=0;j<=n;j++) {
      const k=j/n, curva=Math.sin(k*Math.PI);
      const a=k*(5.5-i*1.16)+i*2.39+giro*(1.67-i*.24);
      const d=r*(1.04+.17*i+(.28+.41*i)*(1-k)**2+.031*Math.sin(5*a-giro));
      const lateral=d*Math.cos(a), fundo=d*Math.sin(a);
      const px=u.x+(fundo+lateral)*Math.SQRT1_2, py=u.y+(fundo-lateral)*Math.SQRT1_2;
      const altura=h+fundo*.29+lateral*.22+Math.max(0,-fundo)*.63+.07*r*Math.sin(a*3+giro);
      const largura=r*(.014+.007*pulso(i+a*4))*curva;
      if(j>0) p.ligar('fita',i===0?marfim:i===1?cor:T.eter,x,y,z,px,py,altura,largura,cor);
      x=px; y=py; z=altura;
    }
  }
}

/** O bojo rompe na mira. Até as variantes móveis deixam os cacos saírem desse ponto
 * antes de puxá-los de volta para a posição atual do núcleo. */
function estilhacar(p:Palco,u:U,k:number,h:number,cor:number) {
  const z=piso(p,u.mira)+.55, arco=Math.sin(Math.PI*k);
  const volta=k*k*(3-2*k);
  const x=u.mira.x+(u.x-u.mira.x)*volta, y=u.mira.y+(u.y-u.mira.y)*volta;
  const claridade=1-unitario(k*3.5);
  p.peca('halo',T.eter,x,y,z,1.25*claridade,.73*claridade,1.25*claridade,0,0,0,marfim);
  for(let i=0;i<18;i++) {
    const a=i*2.4+volta*2.6, resto=1-k;
    const d=.39*resto+arco*(.64+.29*(i%3));
    const px=x+d*Math.cos(a), py=y+d*Math.sin(a);
    const altura=z+(h-z)*volta+(.34+.32*(i%4))*arco+.22*Math.sin(4*i)*resto;
    const r=(.095+.023*(i%3))*resto;
    const tinta=i%3 ? T.eter : cor;
    p.peca('caco',i%2 ? prata : tinta,px,py,altura,r,1.81*r,.52*r,k*7+i,a,i-9*k,marfim);
  }
}

function singularidade(p:Palco,s:EstadoJogo,u:U,t:number) {
  const {giro,raio:r,escala,quebra,altura}=faseNucleo(u,s.tick);
  const cor=borda(u);
  // A mesma âncora que recebe os objetos reais em retorta-tracao.
  const z=piso(p,u), h=z+altura;
  if (quebra<1) estilhacar(p,u,quebra,h,cor);
  acrecao(p,u,h,r,giro,cor);
  const n=10+Math.min(8,u.detritos)+Math.min(6,u.tiros);
  for(let i=0;i<n;i++) {
    const k=ciclo(t*(.43+.07*(i%3))+i*.382);
    const a=i*2.39+k*k*4.9+giro*.24;
    const d=r*.94+(u.raio*escala-r*.94)*(1-k)**1.55;
    const x=u.x+Math.cos(a)*d, y=u.y+Math.sin(a)*d;
    const altura=z+.14+(h-z)*k+.32*Math.sin(a+i)*k;
    const f=(.12+.88*Math.sin(Math.PI*k))*escala;
    const corDaPoeira=i%2?cor:T.eter;
    // A cauda fica mais longe do centro e mais baixa que a cabeça.
    p.ligar('faisca',corDaPoeira,u.x+Math.cos(a-.11)*(d+.47*f),u.y+Math.sin(a-.11)*(d+.47*f),
      altura-.24*f,x,y,altura,.032*f,marfim);
    if (i%3===0) p.peca('bruma',fuligem,x,y,altura,.38*f,.23*f,.94*f,.19,-a,.28,corDaPoeira);
    else if (i<u.detritos) p.peca('pedra',0x624839,x,y,altura,.07*f,.124*f,.072*f,a,giro,a*3,cor);
  }
  // O fio sai da criatura. Durante um deslocamento o próprio corpo já tem um rastro.
  for (const [i,id] of u.capturados.entries()) {
    const o=s.entidades.find(e=>e.id===id && !e.morto);
    if (!o || o.tracao || o.arquetipo==='boss' || id===u.hospedeiro && u.tipo==='horizonte' || Math.hypot(o.x-u.x,o.y-u.y)>u.raio) continue;
    const k=ciclo(t*1.42+i*.618)**1.53;
    const de=ponto(o,u,Math.max(0,k-.19)), ate=ponto(o,u,k);
    const baixo=piso(p,o)+.58;
    p.ligar('faisca',cor,de.x,de.y,baixo+(h-baixo)*Math.max(0,k-.19),ate.x,ate.y,baixo+(h-baixo)*k,.043,marfim);
  }
  const yaw=angulo(u.rumo);
  switch(u.tipo) {
    case 'horizonte': {
      const o=s.entidades.find(e=>e.id===u.hospedeiro && !e.morto) ?? u;
      for (let i=0;i<3;i++) {
        const a=i*TAU/3+giro*.24;
        const raiz={x:o.x+.61*Math.sin(a),y:o.y+.61*Math.cos(a)};
        veio(p,'seiva',o,raiz,.32,0x352c1d,cor);
        fio(p,raiz,u,piso(p,o)+.12,h,t+i*.37,cor,marfim,.15,.37,7);
      }
      break;
    }
    case 'orbita':
      for(let i=0;i<6;i++) {
        const a=giro+i*TAU/6;
        const o=u.pontos[i] ?? projetar(u,{x:Math.sin(a),y:Math.cos(a)},2.48*r);
        const altura=u.pontos.length ? .5 : (h-z)*(.61+.27*Math.sin(a));
        lasca(p,o,a+.9,1.08,.46*escala,.13*escala,0x382c46,cor,altura);
        if (u.pontos.length) fio(p,o,u,piso(p,o)+altura,h,t*1.5+i*.4,cor,marfim,.37,.41,5);
      }
      break;
    case 'disco':
      for(const lado of lados) {
        const origem=projetar(u,u.rumo,-u.raio*.72,lado*1.33);
        const ponta=projetar(u,u.rumo,(u.raioDano??u.raio)+2,lado*.16);
        veio(p,'petroleo',origem,u,.44,0x192537,cor);
        fio(p,origem,u,piso(p,origem)+.12,h,t*1.8,cor,prata,.49,lado*.73);
        fio(p,u,ponta,h,piso(p,ponta)+.15,t*1.8,cor,prata,-.43,lado*.47);
      }
      break;
    case 'supernova':
      for(const lado of lados) {
        const distancia=r+2.8*ciclo(t*1.17);
        for(let i=0;i<4;i++) {
          const o=projetar(u,u.rumo,(i-1.5)*.23,lado*(distancia+i*.45));
          chama(p,o,piso(p,o)+.08,t+i*.34,yaw-lado*1.57,(.88-.15*i)*escala,cor);
        }
      }
      break;
    case 'errante': case 'eclipse': {
      const fogo=u.tipo==='eclipse';
      const dir=angulo(u.dir);
      for(let i=1;i<=7;i++) {
        const f=(1-i/8)*escala;
        const o=projetar(u,u.dir,-r-i*.42,.34*Math.sin(t*4-i*.72));
        const alt=z+(h-z)*(.93-.11*i);
        p.peca('bruma',fuligem,o.x,o.y,alt,f,.74*f,1.21*f,-.46,dir,0,cor);
        if(fogo) chama(p,o,alt-.24,t-i*.13,dir+Math.PI,f*.85);
        else lasca(p,o,dir,1.26,.43*f,.13*f,0x364153,prata,alt-z);
      }
      const alvo=fogo && u.alvo ? s.entidades.find(e=>e.id===u.alvo&&!e.morto) : undefined;
      if(alvo) fio(p,alvo,u,piso(p,alvo)+.65,h,t*1.65,cor,marfim,.42,.21);
      break;
    }
  }
}

function pavio(p:Palco,u:U,t:number,k:number) {
  const n=Math.min(8,u.pontos.length-1);
  if (n<1) {
    veio(p,'seiva',u,u,.69,0x493016,T.resina,.14);
    chama(p,u,piso(p,u)+.14,t,t*2,.55);
    calor(p,u,piso(p,u),1);
    return;
  }
  for(let i=0;i<n;i++) {
    const de=u.pontos[i], ate=u.pontos[i+1];
    if (!de || !ate) continue;
    const queimado=u.abertos.includes(i);
    const z=piso(p,de)+.68,h=piso(p,ate)+.68;
    fio(p,de,ate,z,h,t*1.4+i*.41,queimado?brasa:T.resina,marfim,-.29,.14,9);
    veio(p,'seiva',ate,ate,.42,0x443423,queimado?brasa:T.resina);
    if (queimado) {
      p.peca('bruma',fuligem,ate.x,ate.y,h,.37,.74,.42,.3,t,0,brasa);
      chama(p,ate,h-.54,t+i,i,.44);
      if (i<7) calor(p,ate,h-.57,.76);
    }
    if (i===Math.min(n-1,Math.floor(k*n))) {
      const f=unitario(k*n-i), o=ponto(de,ate,f);
      const alto=z+(h-z)*f-.29*Math.sin(Math.PI*f);
      chama(p,o,alto,t,Math.atan2(de.x-ate.x,de.y-ate.y),.73);
      calor(p,o,alto-.19,1.22);
    }
  }
}

/** A ignição da estrada volta do último passo até a mira. A serpente que
 * morde o próprio rastro incendeia também o interior da volta. */
function trilha(p:Palco,u:U,t:number,k:number) {
  const serpente=u.tipo==='serpente';
  const total=u.pontos.length-1;
  const n=Math.min(10,Math.max(0,total));
  const avanco=unitario((k-.62)/.38)*total;
  for(let i=0;i<n;i++) {
    const inicio=Math.floor(total*i/n), fim=Math.floor(total*(i+1)/n);
    const de=u.pontos[inicio], ate=u.pontos[fim];
    if (!de || !ate) continue;
    const queimou=u.cruzou || u.abertos.includes(inicio);
    const d=Math.hypot(de.x-ate.x,de.y-ate.y);
    const yaw=Math.atan2(ate.x-de.x,ate.y-de.y);
    veio(p,'petroleo',de,ate,.38+.17*pulso(i*2.4),0x141b2a,queimou?brasa:T.oleo);
    const segmentos=Math.min(Math.floor(12/n),Math.max(1,Math.ceil(d/.67)));
    for (let j=0;j<segmentos;j++) {
      const f=(j+.5)/segmentos;
      const o=ponto(de,ate,f);
      const altura=piso(p,o)+.1;
      const aceso=queimou || !serpente && avanco>=total-inicio-f*(fim-inicio);
      if (aceso) {
        chama(p,o,altura,t+.21*(i+j),yaw,.49+.34*pulso(t*5-i-j));
        calor(p,o,altura,.8+.15*pulso(t*5+i+j));
        p.peca('bruma',fuligem,o.x,o.y,altura+.66,.43,.71,.56,.38,yaw,0,0x934121);
      } else {
        p.peca('bruma',0x182132,o.x,o.y,altura+.12,.38,.18,.77,.05,yaw,0,T.oleo);
      }
    }
  }
  if (!serpente) {
    const indice=Math.max(0,Math.ceil(total-avanco)-1);
    const de=u.pontos[indice] ?? u.mira, ate=u.pontos[indice+1] ?? u.origem;
    const ponta=ponto(de,ate,unitario(total-avanco-indice));
    chama(p,ponta,piso(p,ponta)+.12,t,angulo(u.rumo),.84);
    calor(p,ponta,piso(p,ponta),1.38);
    return;
  }
  if (u.cruzou) {
    const meio=u.pontos[Math.floor(total/2)] ?? u;
    const centro=ponto(meio,u,.5);
    p.peca('halo',brasa,centro.x,centro.y,piso(p,centro)+.2,1.8,.57,1.8,0,0,0,marfim);
    chama(p,centro,piso(p,centro)+.16,t,t,.93);
    calor(p,centro,piso(p,centro),1.26);
  } else {
    calor(p,u,piso(p,u),1.04);
    for(const lado of lados) {
      const o=projetar(u,u.dir,.07,lado*.13);
      chama(p,o,piso(p,o)+.18,t,angulo(u.dir)+Math.PI+lado*.4,lado===1?.65:.38,T.enxofre);
      lasca(p,o,angulo(u.dir)+lado*.36,1.19,.33,.071,fuligem,T.enxofre,.19);
    }
  }
}

function estufa(p:Palco,u:U,t:number,k:number) {
  const f=abrir(k);
  const n=Math.max(1,Math.min(8,u.pontos.length));
  for(let i=0;i<n;i++) {
    if(u.abertos.includes(i)) continue;
    const o=u.pontos[i] ?? u;
    const h=piso(p,o);
    veio(p,'seiva',o,o,.67*f,0x442711,T.resina,.16);
    p.peca('bruma',0x61431b,o.x,o.y,h+.63*f,.59*f,.85*f,.53*f,.14,i,0,T.resina);
    // Duas pétalas curvas protegem o contorno da presa e deixam o rosto livre.
    for (const lado of lados) {
      const yaw=Math.PI*.75+.21*Math.sin(i)+(lado<0?Math.PI:0);
      const raiz={x:o.x-.56*Math.sin(yaw),y:o.y-.56*Math.cos(yaw)};
      lasca(p,raiz,yaw,.17+.13*k,(.69+.09*lado)*f,.206*f,0x674421,T.cristal);
      fio(p,raiz,o,h+.14,h+1.61*f,t*.64+i*.47,T.resina,marfim,.14,.22*lado,5);
    }
  }
}

function placas(p:Palco,u:U,t:number,k:number) {
  const espelho=u.tipo==='galeria';
  const yaw=angulo(u.rumo);
  const f=abrir(k);
  for(const [i,o] of u.pontos.entries()) {
    if (u.abertos.includes(i)) continue;
    const lado=(o.y-u.y)*u.rumo.x-(o.x-u.x)*u.rumo.y;
    const variacao=Math.sin(i*2.37+u.id*.81);
    if (espelho) {
      const giro=yaw+.92*lado*(1-k)+.15*Math.sin(t*3+i);
      const alt=.43+.18*Math.sin(t*3+i*2.3);
      const centro=projetar(o,u.rumo,.27*variacao,.13*lado);
      const inclinacao=.16*variacao+.23*lado*(1-k);
      lasca(p,centro,giro,inclinacao,(lado===0 ? 1.04:.76)*f,.39*f,0x283145,T.mercurio,alt);
      const aux=projetar(o,u.rumo,-.3,.36);
      lasca(p,aux,giro-.64,-.45,.31*f,.115*f,0x4c3858,T.cristal,alt+.19);
      p.peca('halo',T.mercurio,centro.x,centro.y,piso(p,centro)+alt+.72,.61,1.14,.56,inclinacao,giro,0,prata);
      veio(p,'azougue',o,aux,.37,0x152334,T.mercurio);
      if (u.refletiu || k>.83) {
        const fim=projetar(o,u.rumo,u.raio+2,-2*lado);
        fio(p,o,fim,piso(p,o)+.96,piso(p,fim)+.39,t*2.2,T.cristal,prata,.08,-.13*lado,11);
      }
    } else {
      const tombar=unitario((k-.79)/.21)**2;
      const a=yaw+variacao*1.19*(1-tombar);
      const raiz=projetar(o,u.rumo,variacao*.22,Math.sin(i*4.3)*.13);
      const altura=f*(.67+.24*variacao+.081*Math.cos(i*1.3));
      const inclina=.18+.32*Math.abs(variacao)+tombar*.97;
      veio(p,'petroleo',o,projetar(o,u.rumo,.48),.56,0x1e2937,T.oleo);
      lasca(p,raiz,a,inclina,altura,(.38-.074*variacao)*f,0x203249,T.oleo);
      lasca(p,projetar(o,u.rumo,-.19,.17),yaw-variacao*1.58,.52+tombar*.61,
        (.37-.16*variacao)*f,.195*f,0x253756,i%3?0x97becb:T.oleo);
      p.peca('bruma',0x364d62,o.x,o.y,piso(p,o)+.26,.71,.49,.66,.17*variacao,a,0,T.oleo);
      p.peca('halo',0x325276,raiz.x,raiz.y,piso(p,o)+altura,.69,.94,.58,inclina,a,0,T.oleo);
    }
  }
}

function corredores(p:Palco,u:U,t:number,k:number) {
  const yaw=angulo(u.rumo), r=u.raio;
  const f=abrir(k);
  for(const lado of lados) {
    if (u.tipo==='pista') {
      const inicio=projetar(u,u.rumo,r*lado,lado*.54);
      veio(p,'petroleo',inicio,u,.77,0x192135,T.oleo);
      for(let j=0;j<3;j++) {
        const fase=ciclo(t*.96+j*.32);
        const o=projetar(u,u.rumo,r*lado*(1-fase),lado*(.48+.28*Math.sin(fase*6+j)));
        veio(p,'azougue',o,projetar(o,u.rumo,lado*.87),.18+j*.05,0x394651,T.mercurio,.13);
        fio(p,o,u,piso(p,o)+.14,piso(p,u)+.28,fase,T.oleo,prata,.22,.21*lado);
      }
      const fim=projetar(u,u.rumo,0,r*lado);
      fio(p,u,fim,piso(p,u)+.08,piso(p,fim)+.13,t*1.66,T.mercurio,prata,.51*k,.1*lado);
      continue;
    }
    const faixa=r*lado*(u.tipo==='demolicao'?1-k:u.tipo==='prensa'?Math.max(.08,1-unitario((k-.55)/.45)):.65);
    const de=projetar(u,u.rumo,-r,faixa), ate=projetar(u,u.rumo,r,faixa);
    if(u.tipo==='cama') {
      for(const ponta of [de,ate]) {
        veio(p,'seiva',ponta,ponta,.58,0x423018,T.resina,.14);
        for (const sentido of lados) lasca(p,ponta,yaw+sentido*.9,.36*sentido,f*(.59+.12*sentido),.135*f,0x41432b,T.resina);
      }
      for(const j of lados) {
        const z=.63+.21*j;
        fio(p,de,ate,piso(p,de)+z,piso(p,ate)+z,t*1.36+j*.23,T.resina,T.mercurio,-.19,.17*j,14);
      }
      // Uma onda lateral atravessa as duas margens do elástico tensionado.
      const x=lado*r*.48;
      const anterior=projetar(u,u.rumo,x,faixa), oposta=projetar(u,u.rumo,x,-faixa);
      fio(p,anterior,oposta,piso(p,anterior)+.31,piso(p,oposta)+.31,t*.91,T.mercurio,prata,.37,.22*lado);
    } else if(u.tipo==='prensa') {
      const adere=k>=.55 || (lado>0)===(k<.28);
      const tipo=adere?'seiva':'petroleo', cor=adere?T.resina:T.oleo;
      veio(p,tipo,de,ate,.49,0x251e1e,cor,.08);
      for(let i=0;i<4;i++) {
        const o=ponto(de,ate,i*.25), fim=ponto(de,ate,(i+1)*.25);
        veio(p,tipo,o,fim,.38+.137*Math.sin(i*2.39+lado),0x2d2926,cor,adere?.15:.102);
        const sentido=lado>0?o:fim;
        const destino=k<.55?(lado>0?fim:o):projetar(sentido,u.rumo,0,-faixa);
        fio(p,sentido,destino,piso(p,sentido)+.19,piso(p,destino)+.25,t*1.74+i*.21,cor,marfim,.14,lado*.11,6);
      }
    } else {
      for(let i=0;i<7;i++) {
        const variacao=Math.sin(i*2.39+lado*3.85+u.id);
        const d=(i+(i===0||i===6?0:variacao*.19))/6;
        const o=projetar(ponto(de,ate,d),u.rumo,0,.21*Math.sin(i*4.12+lado));
        const a=yaw-lado*1.57+variacao*.97;
        const escala=f*(.32+.49*pulso(i*4.37+lado*1.05)+.06*pulso(i+t*4));
        const z=piso(p,o);
        lasca(p,o,a,.23+.26*k+.29*Math.abs(variacao),escala,.13+.12*escala,0x60251f,T.cristal);
        if(i%2) lasca(p,o,a+1.7,.62,.26*f,.094*f,0x4d251e,T.fulminato);
        else p.peca('cinza',0x1a1212,o.x,o.y,z+.022,.58,.073,1.28,0,yaw,0,brasa);
        chama(p,o,z+.08,t+i*.43,a+Math.PI,.23+.41*pulso(i*2.47+t*5));
        calor(p,o,z,.81);
        p.peca('bruma',fuligem,o.x,o.y,z+.24,.48,.47,.94,.17,yaw,0,brasa);
      }
    }
  }
}

function coroa(p:Palco,u:U,t:number,k:number) {
  const yaw=angulo(u.rumo);
  const f=abrir(k);
  for(let i=0;i<8;i++) {
    if(u.abertos.includes(i)) continue;
    const ang=i*TAU/8-Math.PI;
    const o=projetar(u,u.rumo,u.raio*Math.cos(ang),u.raio*Math.sin(ang));
    const a=yaw-ang+Math.PI;
    lasca(p,o,a,.26+.77*k*k,.71*f,.24*f,0x4d2738,T.cristal);
    lasca(p,o,a+.65,.49+.7*k,.42*f,.11*f,0x38242d,T.enxofre);
    const rumo=projetar(o,{x:Math.sin(a),y:Math.cos(a)},.66+k**4*u.raio);
    fio(p,o,rumo,piso(p,o)+.72,piso(p,rumo)+.07,t*1.53+i*.14,T.enxofre,T.cristal,.28,.1,6);
  }
}

function ariete(p:Palco,u:U,t:number) {
  const yaw=angulo(u.dir);
  const h=piso(p,u)+.61;
  for(let i=0;i<6;i++) {
    const a=i*TAU/6+t*5, f=1-i*.09;
    const o=projetar(u,u.dir,-.58*f,Math.cos(a)*.29);
    const z=h+Math.sin(a)*.29;
    lasca(p,o,yaw,1.41,.62*f,.15*f,0x33434e,prata,z-piso(p,o));
    const cauda=projetar(o,u.dir,-1.7*f,.48*Math.cos(a-.8));
    fio(p,cauda,o,h+.51*Math.sin(a-.8),z,t*2+i*.38,brasa,T.mercurio,.12,.21*Math.sin(a),6);
    p.peca('bruma',fuligem,cauda.x,cauda.y,h,.4*f,.42*f,1.09*f,.09,yaw,0,brasa);
  }
  p.peca('halo',T.mercurio,u.x,u.y,h,.65,.62,1.21,.07,yaw,0,prata);
}

function colmeia(p:Palco,u:U,t:number,k:number) {
  const z=piso(p,u);
  const f=abrir(k);
  for(let i=0;i<5;i++) {
    const a=i*2.39+t*.27;
    const o={x:u.x+.31*Math.sin(a),y:u.y+.31*Math.cos(a)};
    lasca(p,o,a,.52,.37*f,.12*f,0x4c3019,T.enxofre,.54+.11*Math.sin(a*2));
    veio(p,'seiva',o,u,.31,0x5d391b,T.resina,.14);
  }
  p.peca('bruma',0x5d371d,u.x,u.y,z+.86,.68*f,.83*f,.67*f,.21,t*.49,0,T.resina);
  for (const [i,o] of u.pontos.entries()) {
    const volta=k>.73;
    const de=volta?o:u, ate=volta?u:o;
    const kVoo=unitario((k-(volta?.73:.44))/(volta?.27:.29));
    fio(p,de,ate,piso(p,de)+.83,piso(p,ate)+.86,kVoo,T.resina,T.enxofre,.48,.37,9);
    const alvo=ponto(de,ate,kVoo);
    const altura=piso(p,alvo)+.74+.34*Math.sin(kVoo*Math.PI);
    chama(p,alvo,altura,t+i,i,.23,T.enxofre);
  }
}

function perseguir(p:Palco,u:U,t:number,k:number) {
  const f=abrir(k), z=piso(p,u);
  const fogo=u.tipo==='fornalha';
  const de=u.pontos[0], ate=u.pontos[1];
  if (de && ate) fio(p,de,ate,piso(p,de)+.44,piso(p,ate)+.77,t*1.73,
    fogo?brasa:T.mercurio,marfim,.49,.42,10);
  if(fogo) {
    p.peca('halo',0xbf4616,u.x,u.y,z+.45,1.44,.74,1.44,0,0,0,T.enxofre);
    for(let i=0;i<9;i++) {
      const a=t*1.86+i*2.39;
      const d=i*.084*f, x=u.x+d*Math.sin(a), y=u.y+d*Math.cos(a);
      const altura=(1.22-i*.095)*f;
      chama(p,{x,y},z+.12,t+i*.59,a+1.44,altura,i%2?brasa:T.enxofre);
      p.peca('bruma',fuligem,x,y,z+.24+altura,.53*f,.83*f,.48*f,-.37,a,0,0x932e11);
    }
    return;
  }
  // A caçada se divide em dois flancos no golpe final da Matilha.
  const fechar=unitario((k-.68)/.32);
  for(let i=0;i<4;i++) {
    const a=i*TAU/4+t*2.87;
    const lado=i%2?1:-1;
    const d=(1.72+.16*Math.sin(t*4+i))*f;
    const x=d*Math.cos(a)*(1-fechar)+(i<2?.29:-.29)*fechar;
    const y=d*Math.sin(a)*(1-fechar)+(1-k)*lado*u.raio*3*fechar;
    const o=projetar(u,u.rumo,x,y);
    const yaw=angulo(u.rumo)-a-1.57;
    const frente={x:Math.sin(yaw)*(1-fechar)+lado*u.rumo.y*fechar,
      y:Math.cos(yaw)*(1-fechar)-lado*u.rumo.x*fechar};
    const dir=angulo(frente);
    const h=z+.74+.19*Math.sin(a*2+t);
    const cauda=projetar(o,frente,-1.21,.43*(1-fechar));
    // A névoa alongada desemboca em um focinho de prata. Duas pontas
    // erguem-se da nuca e os filetes acompanham os flancos durante a curva.
    p.peca('bruma',0x344151,cauda.x,cauda.y,h-.17,.32*f,.39*f,.76*f,-.18,dir+.48,0,T.mercurio);
    p.peca('bruma',0x647681,o.x,o.y,h,.39*f,.38*f,.89*f,-.16,dir,0,prata);
    p.peca('halo',0x4e8993,o.x,o.y,h,.48*f,.58*f,.86*f,-.19,dir,0,prata);
    lasca(p,o,dir,1.68,.33*f,.176*f,0x31495d,prata,h+.1-piso(p,o));
    for(const flanco of lados) {
      const raiz=projetar(o,frente,.08,.116*flanco);
      lasca(p,raiz,dir+Math.PI+.42*flanco,.65,.167*f,.083*f,0x36576d,prata,h+.17-piso(p,raiz));
      const presa=projetar(o,frente,.31,flanco*.17);
      fio(p,cauda,presa,h-.25,h+.01,t*1.64+i,T.mercurio,prata,flanco*.13,.29+flanco*.19,8);
    }
  }
}

export function ultimate(p:Palco,s:EstadoJogo,u:U,t:number) {
  if(eter(u)) { singularidade(p,s,u,t); return; }
  const k=unitario((s.tick-u.inicio)/Math.max(1,u.fim-u.inicio));
  switch(u.tipo) {
    case 'pavio': pavio(p,u,t,k); break;
    case 'serpente': case 'estrada': trilha(p,u,t,k); break;
    case 'estufa': estufa(p,u,t,k); break;
    case 'galeria': case 'geleira': placas(p,u,t,k); break;
    case 'cama': case 'demolicao': case 'prensa': case 'pista': corredores(p,u,t,k); break;
    case 'coroa': coroa(p,u,t,k); break;
    case 'ariete': ariete(p,u,t); break;
    case 'colmeia': colmeia(p,u,t,k); break;
    case 'matilha': case 'fornalha': perseguir(p,u,t,k); break;
  }
}
