import { describe,expect,it } from 'vitest';
import { Compensador } from '../../tools/lan/atraso';
import { salaLan } from '../../src/plataforma/lan';
import { canalLan } from '../../src/plataforma/canal-lan';
import { PersistenciaLan } from '../../tools/lan/persistencia';
import { conteudoOficial } from '../../src/core/conteudo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { reinoDoMundo } from '../../server/coordenador-mundo';
import { fichaNova } from '../../src/mundo/ficha-mundo';

describe('LAN do Mundo', () => {
  const sala='2db85e1b-ec13-4038-9b61-4854b3810109';
  it('separa o link do convite e recusa parâmetros ambíguos', () => {
    expect(salaLan('?jogo=mundo&servidor=ws://localhost:2567')).toBeNull();
    expect(salaLan('?jogar=1&lan='+sala)).toBeNull();
    expect(salaLan('?jogo=mundo&lan='+sala)).toBe(sala);
    expect(salaLan('?jogo=mundo&lan='+sala+'&lan='+sala)).toBe('');
    expect(salaLan('?jogo=mundo&lan=ws://localhost')).toBe('');
  });
  it('iguala a ida e a volta para 0, 2, 10 e 24 ms, sem transferir o atraso de outro cliente', () => {
    for (const rtt of [0,2,10,24,70]) {
      const c=new Compensador();
      for (const v of [rtt, rtt, 300, rtt]) c.medir(v);
      expect(c.atrasar(0,100)+c.atrasar(1,105)+rtt).toBe(Math.max(24,rtt));
    }
  });
  it('mantém a ordem quando a margem diminui', () => {
    const c=new Compensador();
    expect(c.atrasar(0,100)).toBe(12);
    c.medir(40);
    expect(c.atrasar(0,103)).toBe(9);
    expect(c.atrasar(1,103)).toBe(0);
  });
  it('reconstitui estados grandes mesmo quando há emojis na fronteira dos pedaços', () => {
    const partes:string[]=[];
    const rtc={ readyState:'open', send:(t:string)=>partes.push(t) } as unknown as RTCDataChannel;
    const recebidas:string[]=[];
    const enviar=canalLan(rtc,t=>recebidas.push(t));
    const msg='a'.repeat(11999)+'🎲'+'b'.repeat(30000);
    enviar(msg);
    for (const p of partes) rtc.onmessage?.(new MessageEvent('message',{data:new TextDecoder().decode(new TextEncoder().encode(p))}));
    expect(recebidas).toEqual([msg]);
  });
  it('nega a conta de teste, isola o slot e repete o checkpoint sem perder a revisão seguinte',async()=>{
    const conteudo=conteudoOficial(), reino=reinoDoMundo(conteudo);
    const ficha=fichaNova({conteudo,balance:BALANCE_PADRAO},reino,'mago','Teste','id');
    if(!ficha) throw new Error('ficha');
    const revisoes:unknown[]=[];
    const p=new PersistenciaLan((a,d)=>{
      if(a==='entrar') return Promise.resolve({conta:'conta',slot:7,ficha});
      const l=d?.lote as {id:string;fichas:{revisao:number}[]};
      revisoes.push(l.fichas[0]?.revisao);
      if(revisoes.length===1) return Promise.reject(new Error('timeout'));
      return Promise.resolve({id:l.id,entregas:[]});
    },reino);
    const e=await p.receber(sala);
    expect(await p.autenticar('local:visitante')).toBeNull();
    expect(await p.autenticar(e.senha)).toBe('conta');
    expect(await p.carregar('conta',1)).toBeNull();
    const salvar=(id:string,slot=7)=>p.integracao.integrar({id,fichas:[{identidade:'conta#'+String(slot),ficha}],livros:[],pedidos:[],trocas:[]});
    await expect(salvar('a',1)).rejects.toThrow('sem_conta');
    await expect(salvar('a')).rejects.toThrow('timeout');
    await expect(p.soltar(sala)).rejects.toThrow('gravacao_pendente');
    await expect(salvar('b')).rejects.toThrow('gravacao_pendente');
    await salvar('a');
    await salvar('b');
    expect(revisoes).toEqual([1,1,2]);
  });
});
