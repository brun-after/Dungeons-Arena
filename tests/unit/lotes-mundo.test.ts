import { expect, it } from 'vitest';
import { LotesMundo, type Lote, type Entrega, type Pedido } from '../../server/lotes-mundo';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { conteudoOficial } from '../../src/core/conteudo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { reinoDoMundo } from '../../server/coordenador-mundo';

const id='a#1';
const pedido:Pedido={tipo:'mercado',identidade:id,nome:'Ana',acao:{a:'mercado',op:'receber'},reserva:{ouro:0,item:null}};
const entrega:Entrega={identidade:id,ouro:0,ouroNoBanco:42,itens:[],motivo:null};
const criar=()=>{
  const conteudo=conteudoOficial();
  const f=fichaNova({conteudo,balance:BALANCE_PADRAO},reinoDoMundo(conteudo),'mago','Ana','a');
  if (!f) throw new Error('ficha');
  return f;
};

it('repete o lote imutável e incorpora o crédito uma única vez à saída que chegou durante o envio',async()=>{
  const ficha=criar(), lotes:Lote[]=[];
  let entregues=0;
  const fila=new LotesMundo({
    reservado:()=>true,
    integrar:l=>{
      lotes.push(structuredClone(l));
      if (lotes.length===1) return Promise.reject(new Error('resposta perdida'));
      return Promise.resolve(l.pedidos.length?[entrega]:[]);
    },
  },()=>{fila.ficha(id,ficha);},(e,pendente)=>{
    entregues++;
    if (pendente) pendente.banco.ouro+=e.ouroNoBanco;
  });
  fila.mercado(pedido);
  expect(await fila.esperar(id)).toBe(false);
  expect(entregues).toBe(0);
  ficha.personagem.xp+=10;
  fila.ficha(id,ficha);
  expect(await fila.esperar(id)).toBe(true);
  expect(lotes[1]).toEqual(lotes[0]);
  expect(lotes[2]?.id).not.toBe(lotes[0]?.id);
  expect(lotes[2]?.pedidos).toEqual([]);
  expect(lotes[2]?.fichas[0]?.ficha.banco.ouro).toBe(42);
  expect(lotes[2]?.fichas[0]?.ficha.personagem.xp).toBe(ficha.personagem.xp);
  expect(entregues).toBe(1);
});

it('captura os dois jogadores antes de enviar e só anuncia a troca após o commit',async()=>{
  let confirmar!:()=>void, feita=false;
  const aguardar=new Promise<void>(resolve=>{confirmar=resolve;});
  const a=criar(),b=criar();
  const fila=new LotesMundo({
    reservado:()=>true,
    integrar:async l=>{
      expect(l.fichas.map(f=>f.identidade)).toEqual([id,'b#1']);
      await aguardar;
      return [];
    },
  },()=>{fila.ficha(id,a);fila.ficha('b#1',b);},()=>{throw new Error('entrega inesperada');});
  const lado=(id:string)=>({id,itens:[],ouro:0,cobra:0,confirmou:true});
  fila.troca({ids:[id,'b#1'],troca:{a:lado('a'),b:lado('b'),aberta:true},antes:[],depois:[]},()=>{feita=true;});
  await Promise.resolve();
  expect(fila.pendente('b#1')).toBe(true);
  expect(feita).toBe(false);
  confirmar();
  expect(await fila.esperar(id)).toBe(true);
  expect(feita).toBe(true);
});
