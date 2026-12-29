import dados from '../data/obras-forja.json';
import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import type { Inscricao } from '../progression/obras-forja';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar, puxar } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { memoria, type Cena } from './memoria-obra';
import { agendar, distancia, sinal, trilhaLivre } from './pulsos-forja';
import { chamariz } from './campos-forja';
import { construirEfeito, REGISTRO_EFEITOS } from './registro-efeitos';
import { colherFragmento } from './tiros-forja';

const combinacoes = dados.ressonancias.map((r,i) => ({
  i, familias:r.familias.map(nome => dados.familias.findIndex(f => f.nome===nome)),
})).sort((a,b) => b.familias.length - a.familias.length);

export function combinacao(selos: Inscricao[]) {
  return combinacoes.find(r => r.familias.every(f => selos.some(s => s.familia===f)))?.i;
}

function grupo({s,ctx}: Cena,j: Entidade,centro: Celula = j) {
  return s.entidades.filter(e => vivo(e) && distancia(centro,e)<=5 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,centro,e,j))
    .sort((a,b) => a.hp/a.hpMax - b.hp/b.hpMax);
}

function amparar({s,ctx,out}: Cena,j: Entidade,e: Entidade,valor: number,cura = false) {
  const benesse = cura ? construirEfeito('cura',{valor}) : construirEfeito('escudo',{valor,duracaoMs:3000});
  aplicarEfeito(s,ctx,e,benesse,j,null,out);
  sinal(s,out,j,cura?9:7,[e]);
}

// A reserva dura uma janela curta mesmo que o jogador troque de arma.
export function resolverReserva(c:Cena,j:Entidade) {
  const m = j.guardia;
  const r = m?.reserva;
  if (!m || !r || m.vida!==j.geracao) return;
  if (r.id===13 && r.ate>c.s.tick) {
    if (!r.valor) return;
    const ferido = grupo(c,j).find(e => e!==j && e.hp*2<e.hpMax);
    if (!ferido) return;
    delete m.reserva;
    amparar(c,j,ferido,r.valor,true);
  } else if (r.ate<=c.s.tick) {
    delete m.reserva;
    if (r.id===13 || !r.valor) return;
    if (r.id===24) {
      const e = grupo(c,j,r).find(e => e.hp<e.hpMax);
      if (e) amparar(c,j,e,r.valor,true);
    } else amparar(c,j,j,r.valor,r.id!==29);
  }
}

export function ressoar(c: Cena,j: Entidade,a: Entidade,selos: Inscricao[],dano: number) {
  const {s,ctx,out} = c;
  if (selos.length<2 || (j.recargasItens?.ressonancia ?? 0)>s.tick) return;
  const i = combinacao(selos);
  const r = i===undefined ? undefined : dados.ressonancias[i];
  if (i===undefined || !r) return;
  const f = dados.familias.findIndex(b => b.nome===r.familias[0]);
  const m = memoria(j);
  const x = Math.sign(a.x-j.x), y = Math.sign(a.y-j.y);
  const lado = (k:number, p:Celula=a) => ({x:p.x-y*k,y:p.y+x*k});
  const linha = trilhaLivre(s,ctx,j,a,7);
  const aberto = (p:Celula) => p.x>=0 && p.y>=0 && p.x<ctx.fase.largura && p.y<ctx.fase.altura && tiroLivre(s,ctx,j,p,j);
  const perto = (p:Celula,raio:number) => s.entidades.filter(e => e!==j && vivo(e) && distancia(p,e)<=raio && podeFerir(j,e,ctx.modo) && tiroLivre(s,ctx,p,e,j)).slice(0,6);
  const mover = (e:Entidade,origem:Celula,puxando=false) => {
    if (e.arquetipo==='boss') return;
    const antes = {x:e.x,y:e.y};
    if ((puxando?puxar:empurrar)(s,ctx,e,origem,1)) anotarDeslocamento(out,s.tick,e,antes.x,antes.y,j,puxando?'puxao':'empurrao',ctx);
  };
  const alvo = {alvo:a.id};
  switch(i) {
    case 0:
      agendar(s,j,200,0,j,0,3,{tipo:'clima',trilha:linha});
      break;
    case 1: {
      const frios = perto(a,3).filter(e => e.efeitos.some(b => b.tipo==='resfriado' && b.ateTick>s.tick)).slice(0,2);
      if (!frios.length) return;
      for (const e of frios) aplicarEfeito(s,ctx,e,construirEfeito('dano_direto',{valor:5}),j,null,out);
      sinal(s,out,j,2,frios);
      break;
    }
    case 2: case 13: case 24: case 29:
      m.reserva = {id:i,x:a.x,y:a.y,alvo:a.id,valor:0,ate:s.tick+ticksDe(i===13?7000:3000)};
      break;
    case 3: case 10: case 27: {
      const aliados = i===10 ? [j] : grupo(c,j).slice(0,i===27?3:1);
      for (const e of aliados) {
        if (i===3) aplicarEfeito(s,ctx,e,construirEfeito('intercepta',{valor:1,duracaoMs:3000}),j,null,out);
        else amparar(c,j,e,aliados.length===1?9:4);
      }
      break;
    }
    case 4:
      agendar(s,j,1000,10,j,0,Math.min(25,Math.max(1,Math.round(dano*0.3))),alvo);
      break;
    case 5:
      for (const e of grupo(c,j).filter(e => distancia(j,e)<=3)) {
        const debuff = e.efeitos.find(b => !REGISTRO_EFEITOS[b.tipo].positivo && b.ateTick>s.tick);
        if (debuff) debuff.ateTick=s.tick;
      }
      for (const e of perto(j,3)) if (e.ia) mover(e,j);
      agendar(s,j,100,0,j,3,2);
      break;
    case 6:
      for (const ms of [200,700]) agendar(s,j,ms,2,a,0,3,{...alvo,tipo:'clima'});
      break;
    case 7:
      for (const e of perto(a,3)) if (e.ia && e!==a) mover(e,a,true);
      agendar(s,j,650,15,a,2,5);
      break;
    case 8:
      agendar(s,j,350,13,a,2,2,{tipo:'eco'});
      break;
    case 9: case 26: case 32: {
      const pontos = i===32 ? [-1,0,1].map(k => lado(k,j)) : [i===26 ? m.anterior ?? j : a];
      let criados = 0;
      for (const p of pontos) if (aberto(p) && chamariz(c,j,p,2500,i===9)) criados++;
      if (!criados) return;
      if (i===32) m.mascaras=s.entidades.filter(e => e.invocacao?.donoId===j.id).slice(-criados).map(e => e.id);
      if (i===9) agendar(s,j,2400,1,a,2,0,{tipo:'eco'});
      break;
    }
    case 11: case 20:
      for (const e of perto(j,4)) {
        const d = (e.x-j.x)*x+(e.y-j.y)*y;
        if (i===11 && d<0) mover(e,j);
        if (i===20 && d>=0) mover(e,{x:j.x+Math.round(d*x/(x*x+y*y||1)),y:j.y+Math.round(d*y/(x*x+y*y||1))});
      }
      agendar(s,j,0,5,j,0,0,{tipo:'ponte',trilha:[{x:j.x,y:j.y},...linha]});
      break;
    case 12: case 23: case 28: case 31: case 38: {
      const frente = linha[0] ?? j;
      const pontos = [-1,0,1].map(k=>lado(k,frente)).filter(aberto);
      m.espelho = {id:i,pontos,ate:s.tick+ticksDe(3200),cargas:i===38?2:i===28?1:3,proximo:s.tick};
      sinal(s,out,j,f,pontos);
      break;
    }
    case 14: {
      let n = 0;
      for (const p of linha) {
        if (n<3 && colherFragmento(c,j,p.x,p.y)) n++;
        agendar(s,j,100,4,p,0,0,{tipo:'reliquia'});
      }
      break;
    }
    case 15: agendar(s,j,1000,0,a,2,3,{tipo:'vapor'}); break;
    case 16:
      agendar(s,j,100,2,j,0,3,{tipo:'clima',trilha:linha});
      agendar(s,j,600,5,a,0,3,{tipo:'volta'});
      break;
    case 17: for (const ms of [250,1250]) agendar(s,j,ms,13,j,2,0,{tipo:'luz'}); break;
    case 18: agendar(s,j,650,3,a,2,6,{tipo:'estouro'}); break;
    case 19:
      for (const e of perto(a,2)) {
        const b = e.ia && e.arquetipo!=='boss' ? construirEfeito('aterrorizado',{duracaoMs:500}) : construirEfeito('exposto',{pct:8,duracaoMs:1800});
        aplicarEfeito(s,ctx,e,b,j,null,out);
      }
      break;
    case 21: agendar(s,j,500,14,linha.at(-2) ?? j,0,6,alvo); break;
    case 22: agendar(s,j,1000,15,a,1,9); break;
    case 25: case 30: case 36:
      for (const k of i===25 ? [-1,1] : [-1,0,1]) {
        const p = lado(k);
        if (!aberto(p)) continue;
        sinal(s,out,j,f,[p]);
        if (i===36) agendar(s,j,800+k*150,15,p,1,3);
        else {
          agendar(s,j,650,f,j,0,3,{tipo:i===30?'clima':'borra',trilha:trilhaLivre(s,ctx,j,p,7)});
          if (i===25) agendar(s,j,1100,3,p,1,1,{tipo:'borra'});
        }
      }
      break;
    case 33:
      for (const [n,p] of linha.slice(0,5).entries()) agendar(s,j,150*n,13,p,1,0,{tipo:'reliquia'});
      break;
    case 34: agendar(s,j,750,2,j,0,8,{tipo:'clima',trilha:linha}); break;
    case 35:
      for (let k=0;k<4;k++) {
        const borda = [-2,-1,0,1].map(n => ({x:a.x+([n,2,-n,-2][k]??0),y:a.y+([-2,n,2,-n][k]??0)})).filter(aberto);
        if (borda.length) agendar(s,j,200*k,3,a,0,3,{tipo:'borra',trilha:borda});
      }
      break;
    case 37: for (const g of [0,1,2]) agendar(s,j,g*380,g,a,1,2,{tipo:'clima'}); break;
    case 39: {
      let restante = 14;
      for (const e of grupo(c,j)) {
        const valor = Math.min(restante,e.hpMax-e.hp);
        if (valor>0) amparar(c,j,e,valor,true);
        restante-=valor;
        if (!restante) break;
      }
      if (restante===14) return;
      break;
    }
    default: return;
  }
  sinal(s,out,j,400+i,[a]);
  (j.recargasItens ??= {}).ressonancia = s.tick+ticksDe(8000);
}
