import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar, puxar } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { memoria, type Cena } from './memoria-obra';
import { agendar, distancia, sinal, trilhaLivre } from './pulsos-forja';
import { chamariz } from './campos-forja';
import { construirEfeito } from './registro-efeitos';
import { varrer } from './vigia-forja';

export function alcanceDoSelo(c:Cena,j:Entidade,f:number,alvo:Entidade|undefined,[dx,dy]:[number,number]) {
  const {s,ctx,out}=c;
  const m=memoria(j);
  const ponto=(p:Celula)=>({x:p.x,y:p.y});
  const livre=(p:Celula)=>p.x>=0 && p.y>=0 && p.x<ctx.fase.largura && p.y<ctx.fase.altura && tiroLivre(s,ctx,j,p,j);
  const visivel=(e:Entidade)=>vivo(e) && distancia(j,e)<=6 && (e===j || e.invisivelAteTick<=s.tick) && livre(e);
  const aliados=s.entidades.filter(e=>podeAjudar(j,e,ctx.modo) && visivel(e)).sort((a,b)=>a.hp/a.hpMax-b.hp/b.hpMax);
  const inimigos=s.entidades.filter(e=>e!==j && podeFerir(j,e,ctx.modo) && visivel(e)).sort((a,b)=>distancia(a,j)-distancia(b,j));
  const linha=trilhaLivre(s,ctx,j,{x:j.x+dx*6,y:j.y+dy*6},6);
  const lado=(k:number,d=1)=>({x:j.x+dx*d-dy*k,y:j.y+dy*d+dx*k});
  const frente=inimigos.filter(e=>(e.x-j.x)*dx+(e.y-j.y)*dy>0);
  const presa=alvo && inimigos.includes(alvo)?alvo:frente[0];
  const centro=ponto(presa ?? linha[3] ?? linha.at(-1) ?? j);
  const marca=(p:Celula[])=>{ sinal(s,out,j,f,p); };
  const aplicar=(e:Entidade,b:ReturnType<typeof construirEfeito>)=>{ aplicarEfeito(s,ctx,e,b,j,null,out); };
  const guardar=(e:Entidade,valor=8,duracaoMs=3500)=>{ aplicar(e,construirEfeito('escudo',{valor,duracaoMs})); };
  const cura=(e:Entidade,valor:number)=>{ aplicar(e,construirEfeito('cura',{valor})); };
  const dano=(e:Entidade,valor:number)=>{ aplicar(e,construirEfeito('dano_direto',{valor})); };
  const limpar=(e:Entidade,tipos:string[])=>{
    for (const b of e.efeitos) if (tipos.includes(b.tipo) && b.ateTick>s.tick) b.ateTick=s.tick;
  };
  const mover=(e:Entidade,origem:Celula=j,trazer=false,n=1)=>{
    if (e.arquetipo==='boss' || !vivo(e) || !tiroLivre(s,ctx,origem,e,j)) return;
    const {x,y}=e;
    if ((trazer?puxar:empurrar)(s,ctx,e,origem,n)) anotarDeslocamento(out,s.tick,e,x,y,j,trazer?'puxao':'empurrao',ctx);
  };
  const barreira=(cargas:number,ms:number,pontos:Celula[],lenta=false)=>{
    const validos=pontos.filter(livre).map(ponto);
    if (!validos.length) return false;
    m.anteparo={f,cargas,pontos:validos,ate:s.tick+ticksDe(ms),lenta};
    marca(validos);
    return true;
  };
  const vida=()=>{
    const gasto=Math.min(j.hp-1,Math.ceil(j.hp*0.05));
    if (gasto>0) j.hp-=gasto;
    return Math.max(0,gasto);
  };
  return {c,j,s,ctx,out,m,f,ponto,livre,aliados,inimigos,linha,lado,frente,presa,centro,marca,aplicar,guardar,cura,dano,limpar,mover,barreira,vida};
}
export type Alcance=ReturnType<typeof alcanceDoSelo>;
export function erguerDefesa(a:Alcance,linhaPeca:number) {
  const {c,j,s,m,f,aliados,inimigos,linha,lado,frente,presa,centro,marca,aplicar,guardar,limpar,mover,barreira,vida}=a;
  const placas=[-1,0,1].map(k=>lado(k));
  const perto=aliados.filter(e=>distancia(j,e)<=3).slice(0,4);
  const trilha=(tipo:'reliquia'|'borra'|'clima'|'eco',pontos:Celula[])=>{
    for (const [n,p] of pontos.entries()) agendar(s,j,100*n,f,p,0,tipo==='reliquia'?0:3,{tipo});
  };
  if (linhaPeca===1) {
    if (f===3) {
      for (const e of perto) limpar(e,['envenenado']);
      trilha('borra',linha.slice(0,4));
    } else if (f===7) trilha('reliquia',linha);
    else if (f===9) guardar(j,12+vida());
    else if (f===12) for (const e of perto) guardar(e,9,3000);
    else {
      if (!barreira(f===6 || f===8 || f===11?2:3,3000,placas,f===10)) return false;
      if (f===0 || f===13) trilha(f===0?'clima':'eco',placas.filter(a.livre));
    }
  } else if (linhaPeca===2) {
    if (f===0 || f===12) {
      for (const e of frente.filter(e=>distancia(j,e)<=3).slice(0,5)) {
        aplicar(e,f===0?construirEfeito('queimando',{valor:3,duracaoMs:2500}):construirEfeito('exposto',{pct:12,duracaoMs:2500}));
        mover(e);
      }
    } else if (f===2) {
      marca([centro]);
      agendar(s,j,800,2,centro,2,8,{tipo:'clima'});
    } else {
      varrer(c,j);
      if (f===3 || f===13 || f===7 || f===8) {
        for (const e of perto) limpar(e,f===7?['cego']:f===8?['confuso']:['envenenado']);
      }
      if (f===4) for (const e of inimigos.slice(0,5)) aplicar(e,construirEfeito('resfriado',{pct:18,duracaoMs:2000}));
      if (f===10) aplicar(j,construirEfeito('acelerado',{pct:25,duracaoMs:2500}));
      const alvo=f===9 ? inimigos.find(e=>e.hp<e.hpMax) : presa;
      if (alvo) m.luz={id:alvo.id,ate:s.tick+ticksDe(f===6?6000:5000)};
      marca(inimigos.slice(0,5));
    }
  } else {
    if (f===8) return chamariz(c,j,j,4000,false);
    if (f===1 || f===13) aplicar(j,construirEfeito('enraizado',{duracaoMs:f===1?2000:4000}));
    if (f===4 || f===14) aplicar(j,construirEfeito('resfriado',{pct:20,duracaoMs:4000}));
    if (f===5 || f===14) barreira(3,4000,placas);
    if (f===6 || f===7) for (const e of perto) guardar(e,8,4000);
    else if (f===2 || f===3 || f===9 || f===10) m.couraca={f,ate:s.tick+ticksDe(f===10?4000:3000),carga:0};
    else guardar(j,f===1?28:f===4?24:16,f===1?2000:4000);
    if (f===13) for (const ms of [200,1200,2200,3200]) agendar(s,j,ms,13,j,0,0,{tipo:'luz'});
    if (f===15) agendar(s,j,4000,f,j,2,9);
  }
  marca([j]);
  return true;
}
