// Execute com node --import tsx tools/lan/testar-banco.mjs. Não lê configuração da nuvem.
import { PGlite } from '../../tmp/lan-verificacao/node_modules/@electric-sql/pglite/dist/index.js';
import { readFileSync } from 'node:fs';
import { randomUUID, generateKeyPairSync, sign } from 'node:crypto';
import assert from 'node:assert/strict';
import { servirLan } from '../../server/servicos-lan.ts';
import { versaoDoConteudo } from '../../src/arena/protocolo.ts';
import { reservaDoMercado } from '../../src/mundo/mercado.ts';
import { executarTroca } from '../../src/mundo/troca.ts';
import { contextoDaArena } from '../../src/arena/contexto-arena.ts';
import { criarSessao } from './assinatura.ts';
import { atender } from '../../supabase/functions/mundo-lan/protocolo.ts';
import { fichaNova } from '../../src/mundo/ficha-mundo.ts';
import { reinoDoMundo } from '../../server/coordenador-mundo.ts';
import { conteudoOficial } from '../../src/core/conteudo.ts';
import { BALANCE_PADRAO } from '../../src/core/contexto.ts';

const db=new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create table public.slots_mundo(user_id uuid,limite int);
    create table public.personagens_mundo(user_id uuid,slot int, ficha jsonb, resumo jsonb, atualizado_em timestamptz,
      vila_salva text,primary key (user_id,slot));`);
  for(const arq of ['20261031120000_mercado_mundo','20261224140000_expedicoes_mundo'])
    await db.exec(readFileSync('supabase/migrations/'+arq+'.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261229030000_lan_privada.sql','utf8'));
  const dono=randomUUID(), jogador=randomUUID(), processo=randomUUID();
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const sessao=criarSessao(async d=>sign('sha256',Buffer.from(d),privateKey).toString('base64'));
  const conteudo=conteudoOficial();
  const ficha=fichaNova({conteudo,balance:BALANCE_PADRAO},reinoDoMundo(conteudo),'mago','Mago LAN',randomUUID());
  await db.query('insert into auth.users values($1),($2)',[dono,jogador]);
  await db.query('insert into dungeon_lan.pc(dono,publica,habilitado) values($1,$2,true)',[dono,publicKey.export({format:'jwk'})]);
  await db.query('insert into public.personagens_mundo values($1,1,$2,$3,now(),$4)',[jogador,ficha,{slot:1},ficha.vilaSalva]);
  const web=async acao=>(await db.query('select public.mundo_web($1,$2,$3,1) ok',[acao,processo,jogador])).rows[0].ok;
  const servicos={
    usuario:async t=>t.slice(7),
    rpc:async ({p,usuario,pin,efemera})=>{
      try {return (await db.query('select public.mundo_lan($1,$2,$3,$4) r',[p,usuario,pin,efemera])).rows[0].r;}
      catch(e){if(!['P0001','23505','P0002'].includes(e.code)) console.error(e.message,e.where);throw e;}
    }
  };
  const chamar=async (obj,uid='',esperado=200)=>{
    const r=await atender(new Request('https://teste.invalid',{method:'POST',headers:{authorization:'Bearer '+uid},body:JSON.stringify(obj)}),servicos);
    const v=await r.json();
    assert.equal(r.status,esperado,JSON.stringify(v).slice(0,80));
    return v;
  };
  const pc=async (a,d={},status=200)=>chamar(await sessao.envelope(a,d),'',status);
  const c={conteudo,reino:reinoDoMundo(conteudo),acampados:new Map(),prepararAcampamentos:async()=>{},sino:{esquecer(){}}};
  const vm=async (acao,d={},status=200)=>{
    const env=await sessao.envelope(acao,{...d,conteudo:versaoDoConteudo()});
    const r=await servirLan(new Request('https://teste.invalid',{method:'POST',body:JSON.stringify(env)}),c,servicos.rpc);
    const valor=await r.json();
    assert.equal(r.status,status,JSON.stringify(valor).slice(0,130));
    return valor;
  };
  const aba=(acao,uid,d={},status=200)=>chamar({sala:sessao.sala,acao,conteudo:versaoDoConteudo(),...d},uid,status);
  const envelope=await sessao.envelope('abrir',{conteudo:versaoDoConteudo()});
  await chamar({...envelope,corpo:envelope.corpo+' '},'',403);
  await chamar(envelope);
  await chamar(envelope,'',403);
  await aba('aprovar',jogador,{},403);
  await aba('salvar',jogador,{},403);
  await aba('aprovar',dono);
  assert.equal((await aba('listar',jogador)).personagens.length,1);
  assert.equal((await aba('listar',dono)).personagens.length,0);
  const {id}=await aba('oferecer',jogador,{slot:1,oferta:'sdp'});
  assert.equal((await pc('pulso',{ativos:[]})).ofertas[0].id,id);
  await pc('responder',{id,resposta:'sdp2'});
  await aba('resposta',dono,{id},403);
  assert.equal((await aba('resposta',jogador,{id})).resposta,'sdp2');
  assert.equal(await web('entrar'),true);
  await pc('entrar',{id},403);
  await vm('entrar',{id},403);
  await web('sair');
  const entrada=await vm('entrar',{id});
  const identidade=jogador+'#1';
  const foto=(revisao,ficha)=>({identidade,id,revisao,ficha});
  const lote=(fichas,pedidos=[],livros=[])=>({id:randomUUID(),fichas,pedidos,livros,trocas:[]});
  const gravar=(x,status=200)=>vm('integrar',{lote:x},status);
  const ler=async()=> (await db.query('select ficha from public.personagens_mundo where user_id=$1',[jogador])).rows[0].ficha;
  await pc('integrar',{lote:lote([foto(1,ficha)])},403);
  await pc('salvar',{id,revisao:1,ficha},403);
  assert.equal(entrada.conta,jogador);
  assert.equal(await web('entrar'),false);
  await assert.rejects(db.query('delete from public.personagens_mundo where user_id=$1',[jogador]),/ja_jogando/);
  await gravar(lote([foto(2,ficha)]),403);
  const outra=structuredClone(ficha);
  outra.personagem.bolsa.personagemId=randomUUID();
  await gravar(lote([foto(1,outra)]),403);
  for (const alterar of [
    x=>{x.personagem.xp=9999999;},
    x=>{x.banco.ouro=9999999;},
    x=>{x.banco.itens.push({itemId:'teste',invId:'teste',qtd:9999999});},
  ]) {
    const invalida=structuredClone(ficha);
    alterar(invalida);
    await gravar(lote([foto(1,invalida)]),403);
  }
  ficha.personagem.xp+=7;
  const primeiro=lote([foto(1,structuredClone(ficha))]);
  await gravar(primeiro);
  await gravar(primeiro);
  await gravar(lote([foto(1,ficha)]),403);
  const falso=structuredClone(primeiro);
  falso.fichas[0].ficha.personagem.xp++;
  await gravar(falso,403);
  assert.equal((await ler()).personagem.xp,ficha.personagem.xp);
  // A Web anuncia e a LAN compra. O depósito de recuperação existe mesmo perdendo a resposta.
  const vendedor=dono+'#1', outro=structuredClone(ficha);
  outro.personagem.bolsa.personagemId=randomUUID();
  const item={itemId:conteudo.itens.keys().next().value,invId:'i1',qtd:1,ref:null};
  const regras=BALANCE_PADRAO.mundo.mercado;
  const webLote=async l=>(await db.query('select public.mundo_lote($1,false,$2) r',[processo,{...l,regras}])).rows[0].r;
  const webFoto=()=>({ficha:outro,identidade:vendedor,resumo:{slot:1}});
  await db.query("select public.mundo_web('entrar',$1,$2,1)",[processo,dono]);
  const anuncio={identidade:vendedor,nome:'Vendedor',acao:{a:'mercado',op:'anunciar',invId:'i1',qtd:1,preco:100},reserva:{ouro:2,item}};
  const venda=lote([webFoto()],[anuncio]);
  await webLote(venda);
  await webLote(venda);
  const anuncios=await db.query('select * from public.mercado_mundo');
  assert.equal(anuncios.rows.length,1);
  const comprar={a:'mercado',op:'comprar',preco:100,id:anuncios.rows[0].id};
  const bolsa=ficha.personagem.bolsa;
  bolsa.ouro=150;
  const antes={ouro:150,mochila:structuredClone(bolsa.mochila)};
  const reserva=reservaDoMercado(bolsa,comprar,regras);
  const pedido={identidade,acao:comprar,reserva,debito:{antes,depois:{ouro:50,mochila:antes.mochila}}};
  const compra=lote([foto(2,structuredClone(ficha))],[pedido]);
  const adulterada=structuredClone(compra);
  adulterada.pedidos[0].reserva.ouro=0;
  await gravar(adulterada,403);
  const r=await gravar(compra);
  assert.deepEqual(await gravar(compra),r);
  assert.equal(r.entregas[0].itens.length,1);
  assert.equal((await ler()).banco.itens.length,1);
  assert.equal((await ler()).personagem.bolsa.ouro,50);
  // Outro comprador, agora na Web, já tinha reservado ouro contra o mesmo anúncio.
  const atrasado=randomUUID(), terceiro=structuredClone(outro);
  terceiro.personagem.bolsa.personagemId=randomUUID();
  await db.query("select public.mundo_web('entrar',$1,$2,1)",[processo,atrasado]);
  const perdido=lote([{identidade:atrasado+'#1',ficha:terceiro,resumo:{slot:1}}],
    [{...pedido,identidade:atrasado+'#1'}]);
  const estorno=await webLote(perdido);
  assert.deepEqual(await webLote(perdido),estorno);
  assert.equal(estorno.entregas[0].motivo,'anuncio_indisponivel');
  assert.equal(estorno.entregas[0].ouro,100);
  assert.equal(estorno.entregas[0].itens.length,0);
  const banco=(await db.query('select ficha from public.personagens_mundo where user_id=$1',[atrasado])).rows[0].ficha.banco;
  assert.equal(banco.ouro,terceiro.banco.ouro+100);
  assert.equal(banco.itens.length,0);
  const cobrar=()=>lote([webFoto()],[{identidade:vendedor,acao:{a:'mercado',op:'receber'}}]);
  const pagamento=cobrar();
  const pago=await webLote(pagamento);
  assert.deepEqual(await webLote(pagamento),pago);
  assert.equal(pago.entregas[0].ouroNoBanco,92);
  outro.banco.ouro+=92;
  assert.equal((await webLote(cobrar())).entregas[0].ouroNoBanco,0);
  ficha.banco=(await ler()).banco;
  const livroId=randomUUID();
  const livro={etapa:1,extras:[],libera:0,prazo:0,fim:'',membros:[[identidade,{faltas:0,voto:false,ajudou:false}]]};
  ficha.sino={expedicao:livroId,etapa:1,ativo:true,extras:[]};
  ficha.acampamento={regiao:ficha.vilaSalva,caixa:{itens:[],ouro:3}};
  await gravar(lote([foto(3,ficha)],[],[{id:livroId,livro,anterior:null}]));
  assert.deepEqual((await vm('livro',{id,livro:livroId})).livro,livro);
  ficha.acampamento.caixa.ouro=99;
  await gravar(lote([foto(4,ficha)],[],[{id:livroId,livro,anterior:null}]),403);
  assert.equal((await ler()).acampamento.caixa.ouro,3);
  assert.equal((await db.query('select * from public.acampamentos_web() where user_id=$1',[jogador])).rows.length,0);
  ficha.acampamento.caixa.ouro=3;
  // Os dois lados trocam de origem. Uma falha no segundo participante desfaz o primeiro.
  await db.query("select public.mundo_web('sair',$1,$2,1)",[processo,dono]);
  const segundo=await aba('oferecer',dono,{slot:1,oferta:'sdp'});
  const parceiro=(await vm('entrar',{id:segundo.id})).ficha;
  const lado=(id,ouro)=>({id,ouro,itens:[],cobra:0,confirmou:true});
  const troca={aberta:true,a:lado('a',25),b:lado('b',0)};
  const bolsas=[ficha.personagem.bolsa,parceiro.personagem.bolsa];
  const registro={ids:[identidade,vendedor],troca,antes:structuredClone(bolsas)};
  assert.equal(executarTroca(contextoDaArena(),troca,...bolsas),null);
  registro.depois=structuredClone(bolsas);
  const transacao=lote([foto(4,ficha),{identidade:vendedor,id:segundo.id,revisao:1,ficha:parceiro}]);
  transacao.trocas.push(registro);
  const incompleta=structuredClone(transacao);
  incompleta.fichas.pop();
  await gravar(incompleta,403);
  const errada=structuredClone(transacao);
  errada.trocas[0].depois[0].ouro++;
  await gravar(errada,403);
  const conflito=structuredClone(transacao);
  conflito.fichas[1].revisao=4;
  await gravar(conflito,403);
  assert.equal((await ler()).personagem.bolsa.ouro,50);
  await gravar(transacao);
  await gravar(transacao);
  assert.equal((await ler()).personagem.bolsa.ouro,25);
  const salvo=(await db.query('select ficha from public.personagens_mundo where user_id=$1',[dono])).rows[0].ficha;
  assert.equal(salvo.personagem.bolsa.ouro,registro.antes[1].ouro+25);
  await pc('sair',{id:segundo.id});
  await pc('pulso',{ativos:[id]});
  await pc('sair',{id});
  assert.equal((await db.query('select * from public.acampamentos_web() where user_id=$1',[jogador])).rows.length,1);
  assert.equal(await web('entrar'),true);
  assert.equal((await ler()).personagem.xp,ficha.personagem.xp);
  await gravar(lote([foto(4,ficha)]),403);
  await web('pulso');
  const salvarWeb=async ()=> (await db.query("select public.mundo_web('salvar',$1,$2,1,$3,$4) ok",
    [processo,jogador,{ficha},{slot:1}])).rows[0].ok;
  assert.equal(await salvarWeb(),true);
  await db.exec("update dungeon_lan.reserva set ate=now()-interval '1 minute'");
  assert.equal(await salvarWeb(),false);
  await db.exec('set role authenticated');
  await assert.rejects(db.query("select public.mundo_lote($1,false,'{}')",[processo]),/permission denied/);
  await assert.rejects(db.query('select * from public.acampamentos_web()'),/permission denied/);
  await assert.rejects(db.query("select public.mundo_lan('{}')"),/permission denied/);
  await db.exec('reset role');
  await db.exec('update dungeon_lan.pc set habilitado=false');
  await pc('pulso',{ativos:[]},403);
  console.log('OK: assinatura, isolamento, trava Web/LAN, revisão, mercado, troca, baú, Sino, reenvio, rollback e revogação.');
} finally {await db.close();}
