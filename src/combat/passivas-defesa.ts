import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade, type ItemNaMochila } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { memoria, type Cena } from './memoria-obra';
import { agendar, distancia, sinal } from './pulsos-forja';
import { construirEfeito } from './registro-efeitos';

export function selos(c:Cena,item:ItemNaMochila|null|undefined,mao=false) {
  if (!item?.itemId.includes('sig_')) return;
  const i=c.ctx.conteudo.itens.get(item.itemId);
  return mao && i?.arma ? undefined : i?.inscricoes;
}
export function intervalo(c:Cena,j:Entidade,id:string,ms:number) {
  if ((j.recargasItens?.[id]??0)>c.s.tick) return false;
  (j.recargasItens??={})[id]=c.s.tick+ticksDe(ms);
  return true;
}
export function camada(j:Entidade,id:string,max:number) {
  const m=memoria(j);
  const n=(m.camadas?.[id]??0)+1;
  m.camadas={...m.camadas,[id]:n%max};
  return n>=max;
}

export function reagirDefesa(c:Cena,j:Entidade,a:Entidade,ev:Extract<EventoSimulacao,{t:'impacto'}>) {
  const {s,ctx,out}=c;
  const eq=j.bolsa?.equipamento;
  if (!eq) return;
  const d=distancia(j,a);
  const aplicar=(e:Entidade,b:ReturnType<typeof construirEfeito>)=>{ aplicarEfeito(s,ctx,e,b,j,null,out); };
  const guarda=(valor:number,e=j)=>{ aplicar(e,construirEfeito('escudo_acumulado',{valor,pct:10,duracaoMs:2300})); };
  const vizinho=()=>s.entidades.find(e=>e!==j && vivo(e) && distancia(j,e)<=1 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,j,e));
  const repelir=()=>{
    const {x,y}=a;
    if (d<=2 && a.arquetipo!=='boss' && empurrar(s,ctx,a,j,1)) anotarDeslocamento(out,s.tick,a,x,y,j,'empurrao',ctx);
  };
  const m=j.guardia;
  if (m?.couraca && m.couraca.ate>s.tick) {
    const b=m.couraca;
    if (b.f===3 && d<=2) aplicar(a,construirEfeito('envenenado',{valor:2,duracaoMs:2500,pct:12}));
    if (b.f===9) guarda(4);
    if (b.f===2) m.couraca={...b,carga:Math.min(16,b.carga+Math.ceil(ev.dano/4))};
  }
  for (const {familia:f,grau:g} of selos(c,eq.arma_secundaria,true)??[]) {
    if (!intervalo(c,j,'defesa'+String(f),2000)) continue;
    const contato=d<=4 && tiroLivre(s,ctx,j,a);
    sinal(s,out,j,f,[j]);
    if (f===0 && g>1 && contato) agendar(s,j,200,0,a,g>2?1:0,2,{tipo:'clima'});
    if (f===2 && g>2 && contato) agendar(s,j,250,2,a,g>3?1:0,2,{tipo:'clima'});
    if (f===3 && contato) {
      aplicar(a,construirEfeito('envenenado',{valor:1,pct:g>1?12:6,duracaoMs:1800}));
      if (g>2) agendar(s,j,400,3,a,1,1,{tipo:g>3?'eco':'borra'});
    }
    if (f===6 && g>=4 && a.ia && contato) aplicar(a,construirEfeito('cego',{pct:20,duracaoMs:1200}));
    if (f===8 && g>=2 && a.invisivelAteTick<=s.tick && contato) sinal(s,out,j,f,[a]);
    if (f===9 && g>=4) for (const e of j.efeitos) if (e.tipo==='sangrando') e.ateTick=Math.min(e.ateTick,s.tick);
    if (f===12 && g>=4) repelir();
    if (f===13 && g>=2 && contato) aplicar(a,construirEfeito('resfriado',{pct:12,duracaoMs:1300}));
    if (g>=3 && [1,5,6,10,11,13,14,15].includes(f)) {
      const b=memoria(j);
      if (!b.anteparo || b.anteparo.ate<=s.tick) b.anteparo={f,ate:s.tick+ticksDe(2200),cargas:g>=4?2:1,pontos:[{x:j.x,y:j.y}],lenta:f===10};
    }
    if ((g>=3 && (f===4 || f===7)) || (g>=4 && (f===0 || f===13))) {
      const e=vizinho();
      if (e) guarda(4,e);
    }
    if (g>=2 && f!==3 && f!==8) guarda(g);
  }
  for (const {familia:f,grau:g} of selos(c,eq.corpo)??[]) {
    if (!intervalo(c,j,'casca'+String(f),1200)) continue;
    if (f===3 && g>=2) aplicar(a,construirEfeito('marcado',{pct:4,duracaoMs:1500}));
    if (g<2 && f!==14 && f!==15) continue;
    if (f===1 && (j.hp*3>j.hpMax || g<3)) continue;
    if (!camada(j,'casca'+String(f),[0,3,9,14,15].includes(f)?3:2)) continue;
    sinal(s,out,j,f,[j]);
    if (f===3 && g>=3) aplicar(a,construirEfeito('envenenado',{pct:12,valor:2,duracaoMs:2500}));
    else if (f===8 && g>=4 && a.ia) aplicar(a,construirEfeito('confuso',{duracaoMs:500}));
    else guarda(1+g);
    if (g<4) continue;
    if ([0,1,2,12,15].includes(f)) agendar(s,j,450,f,j,2,2,f<=2?{tipo:'clima'}:{});
    if (f===4 || f===14) repelir();
    if (f===13 || f===7) agendar(s,j,300,f,j,1,0,{tipo:'luz'});
  }
}

export function detectarMarcas(c:Cena,j:Entidade) {
  const {s,ctx,out}=c;
  const eq=j.bolsa?.equipamento;
  if (!eq) return;
  for (const {familia:f,grau:g} of selos(c,eq.cabeca)??[]) {
    if (!intervalo(c,j,'sentido'+String(f),g>=3?2000:3000)) continue;
    const estado=['queimando','resfriado','eletrizado','envenenado'][f];
    if (f===13 || f===11) {
      const objeto=s.objetos.find(o=>distancia(o,j)<=3+g && (f===13 ? o.tipo==='item' && o.itemId?.includes('erva') && !o.soPara : o.tipo==='porta_estrutura' || o.tipo==='saida') && tiroLivre(s,ctx,j,o,j));
      if (objeto) sinal(s,out,j,f,[objeto]);
      continue;
    }
    const alvos=s.entidades.filter(e=>{
      if (e===j || !vivo(e) || e.invisivelAteTick>s.tick || distancia(j,e)>Math.min(7,3+g) || !podeFerir(j,e,ctx.modo) || !tiroLivre(s,ctx,j,e)) return false;
      if (estado) return e.efeitos.some(b=>b.tipo===estado && b.ateTick>s.tick);
      if (f===5) return s.projeteis.some(p=>p.donoId===e.id && distancia(j,p)<5);
      if (f===6 || f===7) return e.efeitos.some(b=>b.tipo==='marcado' && b.ateTick>s.tick);
      if (f===8) return !!e.invocacao;
      if (f===9) return e.hp<e.hpMax;
      if (f===10) return !!e.acao;
      if (f===12 || f===15) return e.arquetipo==='boss' || e.hpMax>=2*j.hpMax;
      return f===4 || e.id===j.alvoSelecionado;
    });
    if (f===9) alvos.sort((a,b)=>a.hp/a.hpMax-b.hp/b.hpMax);
    if (alvos.length) sinal(s,out,j,f,alvos.slice(0,g));
  }
}
