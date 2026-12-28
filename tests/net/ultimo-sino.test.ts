import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { type Reino } from '../../src/mundo/reino';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const relogio = 1_000_000;

class SalaDeTeste extends SalaMundo {
  golpear(fonteId: string, alvoId: string) {
    this.eventosDeFora.push({ t: 'impacto', fonteId, alvoId, tick: this.estado.tick, acaoId: 1, habilidadeId: 'ataque',
      chave: 'ataque', dano: 1, cura: 0, d20: 10, mult: 1, falha: false, critico: false, imune: false, indice: 0, sinergias: [] });
  }
}

function sala(lugar: string) {
  return new SalaDeTeste(REINO, obter(lerLugar(REINO, lugar), lugar), CONTEUDO, { semente: 9, agora: () => relogio });
}

function ficha(nivel=10): FichaDoMundo {
  const f=obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Tester', 'pers-0001-teste'), 'ficha');
  f.personagem.nivel=nivel;
  return f;
}

function entrar(s: SalaMundo, identidade: string, f: FichaDoMundo = ficha(), chegada: { x: number; y: number } | null = null) {
  s.reservar(identidade, f, chegada);
  const recebidas: MensagemServidor[] = [];
  const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), identidade);
  conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = recebidas.find((m) => m.t === 'bemVindo');
  if (bem?.t !== 'bemVindo') throw new Error(`não entrou: ${JSON.stringify(recebidas.slice(0, 2))}`);
  const avisos = () => recebidas.flatMap((m): AvisoDoMundo[] => (m.t === 'mundo' ? [m.aviso] : []));
  const e = (): Entidade => obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade');
  const enviar = (msg: unknown) => {
    conexao.receber(JSON.stringify(msg));
  };
  return { conexao, recebidas, bem, avisos, e, enviar, seq: { n: 0 } };
}

const rodar = (s: SalaMundo, n = 1) => {
  for (let i = 0; i < n; i++) s.tick(DT_MS);
};


import { ABERTURA, AUXILIARES, FORJA, ID_VESPERA, JORNADA, PORTAO, VOLTA } from '../../src/mundo/ultimo-sino';
import { ExpedicoesReino } from '../../src/mundo/expedicoes-reino';

function taverna(s:SalaMundo,c:ReturnType<typeof entrar>){
  const npc=obter(s.estado.objetos.find(o=>o.tipo==='npc'&&o.ref==='missoes'),'taverneira');
  posicionar(c.e(),npc.x,npc.y+1);
  c.enviar({ t:'cmd', pacote:{ sessaoId:c.bem.sessaoId,seq:++c.seq.n,epocaSala:s.epoca,tickCliente:s.estado.tick,cmd:{t:'interagir'} } });
  rodar(s,4);
  expect(c.avisos().some(a=>a.tipo==='quadro'&&a.nivelSino===c.e().nivel)).toBe(true);
}

describe('O Último Sino no Mundo',()=>{
  it('exige nível 10 e uma conversa com a taverneira ainda em alcance ao começar',()=>{
    const s=sala('regiao:vila_do_centro');
    const a=entrar(s,'lider',ficha(9));
    const iniciar=()=>{a.enviar({t:'acaoMundo',acao:{a:'sino',op:'entrar'}});};
    taverna(s,a);iniciar();
    expect(a.e().expedicaoSino).toBeUndefined();
    expect(a.avisos().some(m=>m.tipo==='sino'&&m.mensagem.includes('nível 10'))).toBe(true);
    a.e().nivel=10;
    const {x,y}=a.e();
    posicionar(a.e(),x+20,y);iniciar();
    expect(a.e().expedicaoSino).toBeUndefined();
    taverna(s,a);iniciar();
    expect(a.e().expedicaoSino).toBeTruthy();
  },60000);

  it('bloqueia o atalho e transmite a ficha ao exterior exclusivo pelo portal nos dois sentidos',()=>{
    const vale=sala('regiao:vale_dos_sinos');
    const a=entrar(vale,'p1',{...ficha(),sino:{etapa:0,ativo:true,extras:[]}},PORTAO);
    a.enviar({t:'acaoMundo',acao:{a:'sino',op:'entrar'}});
    a.enviar({t:'acaoMundo',acao:{a:'sino',op:'portal'}});
    expect(vale.retirarPendencias().some(p=>p.tipo==='trocar')).toBe(false);
    a.conexao.encerrar();
    const b=entrar(vale,'p2',{...ficha(),sino:{etapa:ABERTURA,ativo:true,extras:[]}},PORTAO);
    rodar(vale,ticksDe(1000));
    expect(vale.estado.objetos.some(o=>o.ref==='ultimo_sino')).toBe(true);
    b.enviar({t:'acaoMundo',acao:{a:'sino',op:'portal'}});
    const troca=obter(vale.retirarPendencias().find(p=>p.tipo==='trocar'),'bilhete');
    expect(troca.destino).toBe(ID_VESPERA);
    expect(troca.instancia).toBe(troca.ficha.sino?.expedicao);
    const v=sala(troca.destino);
    expect(v.ctx.fase.exterior).toBe(true);
    expect(v.ctx.fase.largura).toBe(384);
    const c=entrar(v,'p2',troca.ficha,troca.chegada);
    expect(c.avisos().some(x=>x.tipo==='sino'&&x.etapa===ABERTURA)).toBe(true);
    c.enviar({t:'acaoMundo',acao:{a:'sino',op:'portal'}});
    expect(v.retirarPendencias().find(p=>p.tipo==='trocar')?.destino).toBe('regiao:vale_dos_sinos');
  },60000);
  it('três guardiões, horda e ritual exigem ações locais. A morte do rei não cria respawn comum',()=>{
    const v=sala(ID_VESPERA);
    const c=entrar(v,'p2',{...ficha(),sino:{etapa:ABERTURA,ativo:true,extras:[1,2,3,4,5,6]}},VOLTA);
    const agir=()=> { c.enviar({t:'acaoMundo',acao:{a:'sino',op:'avancar'}}); };
    agir();
    expect(v.estado.entidades.some(e=>e.preset==='sino_barqueira')).toBe(false);
    const chefes:string[]=[];
    for(const m of JORNADA.slice(ABERTURA)){
      posicionar(c.e(),m.x,m.y);
      expect(v.estado.entidades.some(e=>e.preset==='sino_vaelthor')).toBe(false);
      agir();
      const chefe=v.estado.entidades.find(e=>e.preset===m.chefe);
      if(!m.combate){
        expect(chefe?.nivel,m.titulo).toBe(c.e().nivel+5);
        chefes.push(obter(chefe,'chefe').preset);
      }
      if (chefe?.preset === 'sino_vaelthor') {
        v.golpear(c.e().id, chefe.id);
        rodar(v);
      }
      for(let i=0;i<(m.combate?v.ctx.balance.mundo.sino.ondas:1);i++){
        for(const inimigo of v.estado.entidades.filter(e=>e.id.startsWith('sino-')))inimigo.hp=0;
        rodar(v,ticksDe(1000));
      }
    }
    const acessos = c.avisos().filter(a => a.tipo === 'acessoVilas');
    const vila = (i: number) => acessos.at(i)?.entradas.find(a => a.regiao === 'encosta_do_leste');
    expect(vila(0)?.ouro).toBe(50);
    expect(vila(-1)).toMatchObject({ ouro: 0, passeAte: relogio + 365 * duracaoDoCiclo(v.ctx.balance.mundo.ciclo) });
    expect(chefes).toEqual(['sino_barqueira','sino_astrolabio','sino_cerva','sino_vaelthor']);
    expect(v.estado.respawns.some(r=>r.id.startsWith('sino-'))).toBe(false);
    expect(c.avisos().some(x=>x.tipo==='sino'&&x.etapa===JORNADA.length)).toBe(true);
  },60000);
  it('a sineira precisa chegar viva ao portal e Ivo melhora apenas uma arma',()=>{
    const v=sala(ID_VESPERA), extra=obter(AUXILIARES[3],'Lia');
    const c=entrar(v,'p3',{...ficha(),sino:{etapa:ABERTURA,ativo:true,extras:[]}},extra);
    c.enviar({t:'acaoMundo',acao:{a:'sino',op:'auxiliar',indice:3}});
    const lia=obter(v.estado.entidades.find(e=>e.nome==='Lia, a sineira'),'sineira');
    expect(lia.invocacao?.comportamento).toBe('escoltado');
    posicionar(lia,VOLTA.x,VOLTA.y);posicionar(c.e(),VOLTA.x+1,VOLTA.y);
    rodar(v,ticksDe(1000));
    expect(c.avisos().some(a=>a.tipo==='sino'&&a.extras.includes(3))).toBe(true);
    const vila=sala('regiao:vila_do_centro'), forja=obter(vila.estado.objetos.find(o=>o.ref==='ferreiro'),'forja');
    const d=entrar(vila,'p4',{...ficha(),sino:{etapa:FORJA,ativo:true,extras:[]}},forja);
    const anterior=d.e().danoItensPct??0;
    for(let i=0;i<2;i++)d.enviar({t:'acaoMundo',acao:{a:'sino',op:'forjar'}});
    expect(d.e().danoItensPct).toBeCloseTo(anterior+vila.ctx.balance.mundo.sino.bonus);
  },60000);
  it('convoca só uma vez e só no mesmo reino, inclusive em outra sala',()=>{
    const sino=new ExpedicoesReino();
    const nova=(id:string)=>new SalaMundo(REINO,obter(lerLugar(REINO,id),id),CONTEUDO,{semente:9,agora:()=>relogio,sino,convocarSino:j=> { sino.convidar(j,['a','b','b','c','d']); }});
    const vila=nova('regiao:vila_do_centro');
    const a=entrar(vila,'a');
    const b=entrar(nova('regiao:campos_do_oeste'),'b');
    const c=entrar(nova('regiao:pico_gelado'),'c');
    const d=entrar(vila,'d',ficha(9));
    obter(sino.presentes.get('c'),'c').central=()=>false;
    a.enviar({t:'acaoMundo',acao:{a:'sino',op:'entrar'}});
    expect(a.e().expedicaoSino).toBeUndefined();
    taverna(vila,a);
    a.enviar({t:'acaoMundo',acao:{a:'sino',op:'entrar'}});
    expect(b.avisos().filter(x=>x.tipo==='sino'&&x.convite)).toHaveLength(1);
    expect(c.avisos().filter(x=>x.tipo==='sino'&&x.convite)).toHaveLength(0);
    expect(d.avisos().filter(x=>x.tipo==='sino'&&x.convite)).toHaveLength(0);
    const convite=obter(a.e().expedicaoSino,'expedição');
    const aceitar={t:'acaoMundo',acao:{a:'sino',op:'entrar',convite}};
    d.enviar(aceitar);
    expect(d.e().expedicaoSino).toBeUndefined();
    b.e().nivel=9;b.enviar(aceitar);
    expect(b.e().expedicaoSino).toBeUndefined();
    b.e().nivel=10;b.enviar(aceitar);
    expect(b.e().expedicaoSino).toBe(convite);
  },60000);
});

it('duas expedições ocupam a mesma clareira sem compartilhar nível, alvo, crédito, convite ou portal',()=>{
  const sino=new ExpedicoesReino();
  const id='regiao:floresta_antiga';
  const s=new SalaMundo(REINO,obter(lerLugar(REINO,id),id),CONTEUDO,{semente:1,agora:()=>relogio,sino,
    convocarSino:j=>{if(j.p.identidade==='a')sino.convidar(j,['c']);}});
  const ponto=obter(JORNADA[2],'Orvel');
  const a=entrar(s,'a',{...ficha(),sino:{etapa:2,expedicao:'alfa',ativo:true,extras:[]}},ponto);
  const b=entrar(s,'b',{...ficha(),sino:{etapa:2,expedicao:'beta',ativo:true,extras:[]}},ponto);
  const c=entrar(s,'c',ficha(),ponto);
  const acao=(j:ReturnType<typeof entrar>,op:string,convite?:string)=>{
    j.enviar({t:'acaoMundo',acao:{a:'sino',op,convite}});
  };
  acao(a,'convocar');
  acao(c,'entrar','beta');
  expect(c.e().expedicaoSino).toBeUndefined();
  acao(c,'entrar','alfa');
  expect(c.e().expedicaoSino).toBe('alfa');
  c.e().nivel=21;
  acao(a,'avancar');acao(b,'avancar');
  const chefes=s.estado.entidades.filter(e=>e.preset==='sino_escrivao');
  expect(chefes.map(e=>[e.expedicaoSino,e.nivel])).toEqual([['alfa',21],['beta',15]]);
  const visao=obter(s.visaoParty('a'),'visão');
  expect(visao.estado.entidades.filter(e=>e.preset==='sino_escrivao').map(e=>e.expedicaoSino)).toEqual(['alfa']);
  for(const e of s.estado.entidades)if(e.id.startsWith('sino-')&&e.expedicaoSino==='alfa')e.hp=0;
  rodar(s,ticksDe(1000));
  const etapa=(k:string)=>sino.presentes.get(k)?.p.ficha.sino?.etapa;
  expect([etapa('a'),etapa('b'),etapa('c')]).toEqual([3,2,3]);
  expect(s.estado.entidades.some(e=>e.preset==='sino_escrivao'&&e.expedicaoSino==='beta')).toBe(true);
},60000);
