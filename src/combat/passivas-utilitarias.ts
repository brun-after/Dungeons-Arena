import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar, puxar } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { memoria, type Cena } from './memoria-obra';
import { agendar, distancia, sinal } from './pulsos-forja';
import { chamariz } from './campos-forja';
import { construirEfeito } from './registro-efeitos';
import { selos, camada, intervalo } from './passivas-defesa';

const aplicar=(c:Cena,j:Entidade,e:Entidade,b:ReturnType<typeof construirEfeito>)=>{
  aplicarEfeito(c.s,c.ctx,e,b,j,null,c.out);
};
function impulso(c:Cena,j:Entidade,g:number) {
  aplicar(c,j,j,construirEfeito('acelerado',{pct:6+2*g,duracaoMs:1000}));
}
function barreira(c:Cena,j:Entidade,e:Entidade,g:number) {
  aplicar(c,j,e,construirEfeito('escudo_acumulado',{valor:g,pct:10,duracaoMs:2200}));
}
function encurtar(c:Cena,j:Entidade,tipos:string[],ms:number) {
  for (const e of j.efeitos) if (e.ateTick>c.s.tick && tipos.includes(e.tipo)) e.ateTick=Math.max(c.s.tick,e.ateTick-ticksDe(ms));
}
function deslocar(c:Cena,j:Entidade,e:Entidade,atrair=false) {
  if (e.arquetipo==='boss' || !vivo(e) || !tiroLivre(c.s,c.ctx,j,e,j)) return;
  const {x,y}=e;
  if ((atrair?puxar:empurrar)(c.s,c.ctx,e,j,1)) anotarDeslocamento(c.out,c.s.tick,e,x,y,j,atrair?'puxao':'empurrao',c.ctx);
}

export function luvasNoBasico(c:Cena,j:Entidade,e:Entidade) {
  const {s,out}=c;
  const m=j.guardia;
  if (m?.punhos && m.vida===j.geracao && m.punhos.ate>s.tick) {
    const p=m.punhos;
    agendar(s,j,300,p.f,e,0,5,{tipo:'clima',alvo:e.id});
    if (p.n<=1) delete m.punhos;
    else m.punhos={...p,n:p.n-1};
  }
  for (const {familia:f,grau:g} of selos(c,j.bolsa?.equipamento.maos)??[]) {
    if (!intervalo(c,j,'palma'+String(f),350)) continue;
    if (f===10 && g>=2) aplicar(c,j,j,construirEfeito('ab_recarga',{pct:5,duracaoMs:1300}));
    if (f===12 && distancia(j,e)<=1) aplicar(c,j,e,construirEfeito('sangrando',{duracaoMs:1500,valor:1}));
    if (f===15 && g>=2) aplicar(c,j,e,construirEfeito('resfriado',{pct:10,duracaoMs:800}));
    if (!camada(j,'luva'+String(f),3)) continue;
    sinal(s,out,j,f,[e]);
    if (g===1) continue;
    if (f===6 && g>=3) aplicar(c,j,j,construirEfeito('recuperar_recurso',{valor:2,duracaoMs:0}));
    else if (f===7 || f===13) agendar(s,j,300,f,j,g>=3?2:0,0,{tipo:'luz'});
    else if (f===9) barreira(c,j,j,g);
    else if (f===5 || f===14 || f===11 || f===15) {
      if (g>=3 || f===14) deslocar(c,j,e,f===11 || f===15);
      if (g>=4 && f===5) impulso(c,j,g);
    } else if (f!==8) {
      agendar(s,j,250,f,e,g>=4?1:0,g>=3?3:1,{tipo:f===3?'borra':f<=2?'clima':f===4?'vapor':'eco'});
      if (f===3 && g>=4) {
        const b=e.efeitos.find(b=>b.tipo==='escudo' && b.ateTick>s.tick);
        if (b) b.valor=Math.max(0,b.valor-3);
      }
    }
  }
}

export function passosGravados(c:Cena,j:Entidade) {
  const {s,out}=c;
  const eq=j.bolsa?.equipamento;
  if (!eq || (!j.guardia?.trilhaFogo && ![eq.pes,eq.pernas,eq.capa,eq.corpo].some(e=>e?.itemId.includes('sig_')))) return;
  const m=memoria(j);
  const pos={x:j.x,y:j.y};
  const anterior=m.caminho?.at(-1)??pos;
  const rumo=String(j.rumoX)+','+String(j.rumoY);
  const curva=m.curva!==undefined && m.curva!==rumo;
  m.curva=rumo;
  m.caminho=[...(m.caminho??[]),pos].slice(-5);
  if (m.trilhaFogo && m.trilhaFogo>s.tick) agendar(s,j,350,0,anterior,0,2,{tipo:'clima'});
  else delete m.trilhaFogo;
  for (const slot of ['pernas','pes','corpo'] as const) {
    for (const {familia:f,grau:g} of selos(c,eq[slot])??[]) {
      if (slot==='corpo' && f!==2 && f!==5 && f!==15) continue;
      if (slot==='pernas' && f===0) encurtar(c,j,['queimando'],200);
      if ((slot==='pes' && f===8)) encurtar(c,j,['aterrorizado'],150);
      if ((f===5 || f===7 || f===11 || f===13) && g>=2) encurtar(c,j,['resfriado'],160);
      if (slot==='pernas' && !curva && [1,2,6,8,10,11,12,15].includes(f)) continue;
      if (!camada(j,slot+String(f),curva?1:4) || !intervalo(c,j,'passo'+slot+String(f),1800)) continue;
      sinal(s,out,j,f,[anterior]);
      if (f===14 || f===9 || f===5 || (g>=2 && [2,10,11].includes(f))) impulso(c,j,g);
      if (g>=3 && [2,4,7,11,15].includes(f)) barreira(c,j,j,g);
      if (g>=3 && [0,1,2,3,4,6,8,12,13].includes(f)) agendar(s,j,350,f,anterior,g>=4?1:0,1,{tipo:f<=2?'clima':f===3?'borra':'eco'});
      if (g>=3 && slot==='pes' && [1,5,7,10,11,14,15].includes(f)) agendar(s,j,220,f,anterior,1,0,{tipo:'ponte'});
    }
  }
}

export function aoRecuar(c:Cena,j:Entidade,de:Celula) {
  const {s,out,ctx}=c;
  const eq=j.bolsa?.equipamento;
  if (!eq) return;
  for (const {familia:f,grau:g} of selos(c,eq.capa)??[]) {
    if (f===1 || !intervalo(c,j,'manto'+String(f),4000)) continue;
    sinal(s,out,j,f,[de]);
    if (g<2) continue;
    if ([6,8,10].includes(f)) chamariz(c,j,de,1200+g*250,g>=4);
    else if ([7,12,13,14].includes(f)) memoria(j).anteparo={f,pontos:[de,{x:j.x,y:j.y}],cargas:1,lenta:f===14,ate:s.tick+ticksDe(1800)};
    else if (f===5) impulso(c,j,g);
    else {
      for (const e of s.entidades) {
        if (!vivo(e) || distancia(de,e)>2 || !podeFerir(j,e,ctx.modo) || !tiroLivre(s,ctx,de,e,j)) continue;
        aplicar(c,j,e,f===3?construirEfeito('envenenado',{valor:1,pct:12,duracaoMs:1500}):f===9 || f===11?construirEfeito('resfriado',{pct:14,duracaoMs:900}):construirEfeito('cego',{pct:12,duracaoMs:1200}));
      }
    }
    if (g>=4) barreira(c,j,j,3);
  }
}

export function anelReage(c:Cena,j:Entidade,e:Entidade,abate:boolean) {
  const {s,out}=c;
  for (const {familia:f,grau:g} of selos(c,j.bolsa?.equipamento.anel)??[]) {
    if (f===4 || abate!==[12,14].includes(f) || !intervalo(c,j,'orbita'+String(f),2200)) continue;
    sinal(s,out,j,f,[e]);
    if (g===1) continue;
    if (abate) agendar(s,j,600,f,e,2,3,{tipo:'espinho'});
    else if (f===5) deslocar(c,j,e,true);
    else if ([6,9,13].includes(f)) aplicar(c,j,j,construirEfeito('cura',{valor:g-1}));
    else if (f===7 || f===10 || f===15) barreira(c,j,j,g);
    else agendar(s,j,400,f,e,g>=3?2:0,g,{tipo:f<=2?'clima':f===3?'borra':f===11?'ponte':'vapor'});
  }
}

export function amuletoReage(c:Cena,j:Entidade) {
  const {s,ctx,out}=c;
  const eq=j.bolsa?.equipamento;
  if (!eq) return;
  for (const {familia:f,grau:g} of selos(c,eq.amuleto)??[]) {
    if (!intervalo(c,j,'colar'+String(f),3000)) continue;
    sinal(s,out,j,f,[j]);
    if (f===0 && g>=2) encurtar(c,j,['queimando'],700);
    if (f===8) encurtar(c,j,['confuso','aterrorizado'],250*g);
    if (f===5 || (f===2 && g>=3)) impulso(c,j,g);
    if (g<2) continue;
    if (f===5 || f===7) encurtar(c,j,['resfriado','envenenado'],850);
    if (f===10) agendar(s,j,150,10,j,2,0,{tipo:'eco'});
    if (f===13 || f===11) agendar(s,j,500,f,j,1,0,{tipo:'luz'});
    else barreira(c,j,j,g);
    if (g>=4) {
      const e=s.entidades.find(e=>e!==j && vivo(e) && distancia(j,e)<=3 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,j,e));
      if (e) barreira(c,j,e,g);
    }
  }
}
