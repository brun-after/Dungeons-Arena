import { expect,it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { nivelDaCampanha } from '../../src/mundo/expedicao-sino';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

it('calcula a média arredondada sem truncar o bônus de cinco níveis',()=>{
  expect(nivelDaCampanha([20,24,26,30,25],5)).toBe(30);
  expect(nivelDaCampanha([100,100],5)).toBe(105);
});
it('cada uma das 16 criaturas conjura sua assinatura em combate real',()=>{
  const ctx=contexto(faseDeTexto(Array.from({length:28},()=>'.'.repeat(28))),undefined,'mundo');
  const classe=CONTEUDO.classes.get('guerreiro');
  if(!classe)throw Error('classe');
  const usaram=new Set<string>();
  for(const p of CONTEUDO.presets.values()){
    if(!p.id.startsWith('sino_')) continue;
    const estado=criarEstado({semente:18,faseId:'teste'});
    const jogador=criarJogador(classe,'teste',12,12,ctx.balance);
    jogador.autoAtaque=false;jogador.hp=jogador.hpMax=100000;
    const e=criarInimigo(p,'sino-1',14,12,ctx.balance,{nivel:25});
    estado.entidades.push(jogador,e);
    for(let i=0;i<ticksDe(25000);i++){
      const eventos:EventoSimulacao[]=[];
      simular(estado,ctx,[],eventos,DT_MS);
      if(eventos.some(ev=>ev.t==='impacto'&&ev.dano>0&&ev.habilidadeId===p.id+'_magia')){
        usaram.add(p.id);break;
      }
    }
    expect.soft(usaram.has(p.id),p.id).toBe(true);
  }
  expect(usaram.size).toBe(16);
},60000);

import { ExpedicaoSino, FrenteSino, type Aventureiro } from '../../src/mundo/expedicao-sino';
import { ABERTURA, JORNADA } from '../../src/mundo/ultimo-sino';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { posicionar } from '../../src/entities/entidade';

it('percorre a história em dupla, preserva as ondas, o nível do encontro, as três fases de reforços e a recompensa',()=>{
  const ctx=contexto(faseDeTexto(Array.from({length:64},()=>'.'.repeat(64))),undefined,'mundo');
  const reino=reinoDoConteudo(CONTEUDO);
  let agora=0;
  const ex=new ExpedicaoSino('teste',()=>agora), frente=new FrenteSino(ex);
  const estado=criarEstado({semente:16,faseId:'teste'});
  const equipe:Aventureiro[]=[];
  for(const id of ['g','m']){
    const ficha=fichaNova(ctx,reino,'mago',id,id), classe=CONTEUDO.classes.get('mago');
    if(!ficha||!classe)throw Error('personagem');
    const e=criarJogador(classe,id,32,32,ctx.balance);
    e.nivel=id==='g'?10:30;
    const j={p:{identidade:id,ficha,grupo:null,morreu:false},e,avisar:()=>undefined,central:()=>true};
    equipe.push(j);estado.entidades.push(e);frente.registrar(j);
  }
  const cena={estado,ctx,vespera:false,ponto:()=>({x:32,y:32})};
  for(const j of equipe)frente.agir(cena,j.e.id,{a:'sino',op:'entrar'},()=>undefined,()=>undefined);
  const eu=equipe[0];if(!eu)throw Error('líder');
  const ouro=eu.e.bolsa?.ouro??0;
  let chefes=0, ondas=0;
  for(const [i,m] of JORNADA.entries()){
    expect(ex.etapa).toBe(i);
    if(i===7||i===ABERTURA){
      expect(ex.preparando).toBe(true);
      frente.agir(cena,'g',{a:'sino',op:'avancar'},()=>undefined,()=>undefined);
      expect(ex.etapa).toBe(i);
      agora+=24*3600000;
    }
    cena.vespera=i>=ABERTURA;
    posicionar(eu.e,32,32);
    frente.agir(cena,'g',{a:'sino',op:'avancar'},()=>undefined,()=>undefined);
    if(m.chefe){
      const chefe=estado.entidades.find(e=>e.preset===m.chefe);
      if(!chefe)throw Error(m.titulo);
      expect(chefe.nivel).toBe(25);
      chefes++;
      if(m.chefe==='sino_vaelthor'){
        for(const pct of [.74,.49,.24]){
          chefe.hp=Math.floor(chefe.hpMax*pct);
          const antes=estado.entidades.length;
          frente.atualizar(cena,equipe);
          expect(estado.entidades.length).toBeGreaterThan(antes);
        }
      }
    }
    for(let passo=0;passo<14&&ex.etapa===i;passo++){
      const tropa=estado.entidades.filter(e=>e.id.startsWith('sino-'));
      expect(tropa.length,m.titulo).toBeGreaterThan(0);
      if(m.combate)ondas++;
      if(i<ABERTURA)expect(tropa.every(e=>e.nivel===25)).toBe(true);
      for(const e of tropa){
        frente.contribuir(estado,'g',e.id,10,0);
        if(i<JORNADA.length-1)frente.contribuir(estado,'m','g',0,20);
        frente.morte(e.id);
      }
      estado.entidades=estado.entidades.filter(e=>!tropa.includes(e));
      eu.e.nivel=12;
      frente.atualizar(cena,equipe);
      eu.e.nivel=10;
    }
    expect(ex.etapa,m.titulo).toBe(i+1);
    for(const j of equipe)expect(lerFichaDoMundo(j.p.ficha,reino)?.sino?.etapa).toBe(i+1);
  }
  expect(equipe[1]?.p.ficha.sino?.premio).toBeUndefined();
  expect(agora).toBe(48*3600000);
  expect(chefes).toBe(10);
  expect(ondas).toBe(60);
  expect(eu.e.bolsa?.ouro).toBe(ouro+ctx.balance.mundo.sino.ouro);
});

import { ExpedicoesReino } from '../../src/mundo/expedicoes-reino';
import { PersistenciaEmMemoria } from '../../server/persistencia-mundo';

function conselho(){
  const ctx=contexto(faseDeTexto(Array.from({length:64},()=>'.'.repeat(64))),undefined,'mundo');
  const reino=reinoDoConteudo(CONTEUDO),estado=criarEstado({semente:19,faseId:'teste'});
  let hora=100;
  const db=new PersistenciaEmMemoria();
  const g=new ExpedicaoSino('teste',()=>hora,(id,l)=>{void db.gravarSino(id,l);});
  const f=new FrenteSino(g);
  const cena={ctx,estado,vespera:false,ponto:()=>({x:32,y:32})};
  const jogadores:Aventureiro[]=[];
  function entrar(id:string){
    const ficha=fichaNova(ctx,reino,'mago',id,id),classe=CONTEUDO.classes.get('mago');
    if(!ficha||!classe)throw Error('personagem');
    const e=criarJogador(classe,id,32,32,ctx.balance);
    e.nivel=10;
    const j={p:{identidade:id,ficha,grupo:null,morreu:false},e,avisar:()=>undefined,central:()=>true};
    jogadores.push(j);estado.entidades.push(e);f.registrar(j);
    f.agir(cena,id,{a:'sino',op:'entrar'},()=>undefined,()=>undefined);
    return j;
  }
  const a=entrar('a');
  return {g,f,a,jogadores,cena,entrar,db,passar:(h:number)=>{hora+=h*3600000;}};
}

it('permite novas tentativas e favores após um recuo, sem estender o prazo principal',()=>{
  const {g,f,a,jogadores,cena,passar}=conselho();
  const agir=(op:'avancar'|'auxiliar')=>{f.agir(cena,'a',{a:'sino',op,indice:0},()=>undefined,()=>undefined);};
  agir('avancar');agir('avancar');
  expect(cena.estado.entidades.length).toBeGreaterThan(1);
  posicionar(a.e,160,160);f.atualizar(cena,jogadores);
  expect(cena.estado.entidades).toHaveLength(1);
  passar(70);posicionar(a.e,32,32);agir('auxiliar');agir('avancar');
  expect(g.extras.has(0)).toBe(true);
  expect(g.etapa).toBe(1);
  expect(cena.estado.entidades.length).toBeGreaterThan(1);
  passar(2);f.atualizar(cena,jogadores);
  expect(a.p.ficha.sino).toMatchObject({etapa:0,ativo:false,extras:[]});
  expect(cena.estado.entidades).toHaveLength(1);
});

it('exige maioria absoluta, permite retirar votos e preserva a campanha dos demais na saída individual',()=>{
  const {g,a,entrar}=conselho();
  const b=entrar('b'),c=entrar('c');
  g.votar('a');g.votar('a');expect(g.votos).toBe(0);
  g.abandonar('c');
  expect(c.p.ficha.sino?.ativo).toBe(false);
  g.votar('a');expect(g.fim).toBe('');
  g.votar('b');
  expect(g.fim).toContain('rendição');
  expect([a,b].every(j=>!j.p.ficha.sino?.ativo)).toBe(true);
});

it('conta faltas offline e restaura o registro coletivo, mesmo quando a primeira ficha a voltar é antiga',async()=>{
  const {g,a,entrar,db}=conselho();
  const b=entrar('b');
  g.sair('b',b.e);
  for(let i=0;i<4;i++)g.concluir(new Set(['a']));
  expect(g.painel('b')?.faltas).toBe(4);
  g.concluir(new Set(['a']));
  const nova=new ExpedicoesReino(undefined,()=>100);
  await nova.carregar('teste',id=>db.lerSino(id));
  nova.registrar(b);nova.registrar(a);
  expect(b.p.ficha.sino?.ativo).toBe(false);
  expect(nova.atual(a)?.etapa).toBe(5);
  expect(nova.atual(a)?.maioria).toBe(1);
});

it('um favor interrompe a sequência de ausências, e o voto expira ao avançar',()=>{
  const {g,entrar}=conselho();entrar('b');
  g.votar('a');
  for(let i=0;i<4;i++)g.concluir(new Set(['a']));
  g.concluir(new Set(['b']),0);
  g.concluir(new Set(['a']));
  expect(g.painel('b')).toMatchObject({faltas:0,votos:0});
});
