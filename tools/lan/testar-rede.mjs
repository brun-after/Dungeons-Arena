// Dois navegadores e Colyseus reais. A sinalização e os saves ficam em memória durante o teste.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { iniciarPonte } from './ponte.ts';
import { PersistenciaLan } from './persistencia.ts';
import { iniciarServidor } from '../../server/servidor.ts';
import { reinoDoMundo } from '../../server/coordenador-mundo.ts';
import { fichaNova } from '../../src/mundo/ficha-mundo.ts';
import { conteudoOficial } from '../../src/core/conteudo.ts';
import { BALANCE_PADRAO } from '../../src/core/contexto.ts';
import { versaoDoConteudo } from '../../src/arena/protocolo.ts';
const conteudo=conteudoOficial(), reino=reinoDoMundo(conteudo), sala=randomUUID();
const jogadores=Array.from({length:2},(_,i)=>({
  conta:randomUUID(), id:randomUUID(), ficha:fichaNova({conteudo,balance:BALANCE_PADRAO},reino,'mago','TesteLAN'+i,randomUUID()),
}));
const pedir=async (acao,d)=>{
  if(acao==='pulso')return {ofertas:jogadores.filter(p=>p.oferta&&!p.resposta).map(({id,oferta})=>({id,oferta}))};
  if(acao==='integrar'){
    for(const x of d.lote.fichas) jogadores.find(p=>p.id===x.id).gravada=x.ficha;
    return {id:d.lote.id,entregas:[]};
  }
  const p=jogadores.find(p=>p.id===d.id);
  assert.ok(p);
  if(acao==='responder'){p.resposta=d.resposta;return {};}
  if(acao==='entrar')return {conta:p.conta,slot:1,ficha:p.ficha};
  if(acao==='sair'){p.liberado=true;return {};}
  throw Error(acao);
};
const lan=new PersistenciaLan(pedir,reino);
const completo=process.argv.includes('--atlas');
const servidor=await iniciarServidor({porta:0,regiao:'teste',lan,aquecerMundo:completo});
if(completo) while(!(await fetch('http://127.0.0.1:'+servidor.porta+'/saude/mundo')).ok)await new Promise(r=>setTimeout(r,500));
const ponte=await iniciarPonte(pedir,lan,servidor.porta,servidor.aguardarGravacao);
const b=await chromium.launch();
let ocupado=false;
const timer=setInterval(async()=>{if(!ocupado){ocupado=true;try{await ponte.pulso();}finally{ocupado=false;}}},300);
try{
  const script=await build({entryPoints:['src/plataforma/lan.ts'],bundle:true,write:false,format:'iife',globalName:'lan',define:{'import.meta.env.VITE_SUPABASE_URL':'"https://lan.invalid"'}});
  await Promise.all(jogadores.map(async (j,i)=>{
  const page=await b.newPage();
  await page.route('https://lan.invalid/**',async route=>{
    if(route.request().method()==='GET')return route.fulfill({contentType:'text/html',body:'<main></main>'});
    const p=route.request().postDataJSON();
    if(p.acao==='oferecer')j.oferta=p.oferta;
    return route.fulfill({json:p.acao==='oferecer'?{id:j.id}:{resposta:j.resposta}});
  });
  await page.goto('https://lan.invalid/?jogo=mundo&lan='+sala);
  await page.addScriptTag({content:script.outputFiles[0].text});
  const r=await page.evaluate(async ({versaoConteudo,completo,i})=>{
    // Um dos clientes simula 5 ms adicionais em cada direção.
    if(i){
      const {RTCDataChannel}=globalThis;
      const send=RTCDataChannel.prototype.send;
      RTCDataChannel.prototype.send=function(t){setTimeout(()=>{if(this.readyState==='open')send.call(this,t);},5);};
      const on=Object.getOwnPropertyDescriptor(RTCDataChannel.prototype,'onmessage');
      Object.defineProperty(RTCDataChannel.prototype,'onmessage',{...on,set(fn){on.set.call(this,e=>setTimeout(()=>fn(e),5));}});
    }
    const c=await globalThis.lan.conectarLan('teste',{lugar:completo?'mundo':'regiao:vila_do_centro',slot:1});
    let bem=false;
    const rtts=[];
    c.transporte.aoReceber(t=>{
      const m=JSON.parse(t);
      if(m.t==='bemVindo')bem=true;
      if(m.t==='pong') rtts.push(Math.round(performance.now()-m.enviadoMs));
    });
    c.transporte.enviar(JSON.stringify({t:'entrar',nome:'Teste',pedidoFicha:null,versaoConteudo}));
    for(let id=0;id<24;id++){
      await new Promise(r=>setTimeout(r,250));
      c.transporte.enviar(JSON.stringify({t:'ping',id,enviadoMs:performance.now()}));
    }
    await new Promise(r=>setTimeout(r,300));
    await c.encerrar();
    return {bem,rtts,pendente:c.salvamentoPendente};
  },{versaoConteudo:versaoDoConteudo(),completo,i});
  const amostras=r.rtts.slice(4).sort((a,b)=>a-b);
  const mediana=(amostras[Math.floor((amostras.length-1)/2)]+amostras[Math.floor(amostras.length/2)])/2;
  console.log({acrescimoMs:i*10,mediana,...r});
  assert.ok(r.bem&&r.rtts.length>=10);
  assert.equal(r.pendente,false);
  assert.ok(j.gravada?.jogadoEm&&j.liberado);
  assert.equal(j.gravada.personagem.bolsa.personagemId,j.ficha.personagem.bolsa.personagemId);
  }));
  console.log('OK: WebRTC, entrada, jogo, saída, gravação e liberação.');
}finally{
  clearInterval(timer);
  await b.close();
  await ponte.encerrar();
  await servidor.encerrar();
}
