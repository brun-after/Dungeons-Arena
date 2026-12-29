import { afterEach, describe, it, expect, vi } from 'vitest';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador } from '../../src/entities/fabrica';
import { ConjuracoesGuia, GUIA } from '../../src/render/vivos/conjuracao-guia';
import { Euler, Vector3 } from 'three';
import { faseDoTomo, orientarTomo, portaTomo } from '../../src/render/vivos/tomo-guia';
import { pedidoVivo } from '../../src/render/vivos/pedido-vivo';
import { gestoDoPedido } from '../../src/render/vivos/gesto-da-arma';
import { TOMOS } from '../../src/render/equipamento-3d';
import { contexto, faseDeTexto, CONTEUDO } from '../apoio/fases';

function pedido(modelo: string, arma: string, secundaria: string | null = null) {
  return pedidoVivo('j',modelo,{arma,secundaria,cabeca:null,corpo:null,capa:null,formaArma:null,elementoArma:null,formaMaxima:null},{
    camadas: [], corElemento:null, arma:{modelo:arma,grau:2},
    secundaria: secundaria ? {modelo:secundaria,grau:1} : null,
  },'golpe',0,0,0,{preparo:null,desdeMs:30,comPreparo:false,variacao:0});
}

describe('Guia',()=>{
  afterEach(()=>{ vi.unstubAllGlobals(); });
  it('mantém a escrita voltada para o Guia e o topo da página longe dele durante a flutuação',()=>{
    const rotacao = new Euler();
    for (const t of [0,.8,1.6,2.4,3.2,4]) {
      orientarTomo(rotacao,t);
      const frente = new Vector3(0,0,1).applyEuler(rotacao);
      const topo = new Vector3(0,1,0).applyEuler(rotacao);
      expect(frente.z).toBeLessThan(-.45);
      expect(frente.y).toBeGreaterThan(.82);
      expect(topo.z).toBeGreaterThan(.82);
      expect(topo.y).toBeGreaterThan(.45);
    }
  });
  it('mantém as duas armas e os gestos do mago, sem sobrepor a vestimenta',()=>{
    vi.stubGlobal('location',{search:''});
    for (const arma of ['cajado','espada','arco','lanca']) {
      const p = pedido(GUIA,arma,'escudo');
      const normal = pedido('mago',arma,'escudo');
      expect(p.arma).toEqual(normal.arma);
      expect(p.secundaria).toEqual(normal.secundaria);
      expect(p.pecas).toEqual({});
      expect(portaTomo(p)).toBe(false);
      expect(p.desenhos).toEqual(normal.desenhos);
      expect(gestoDoPedido(p)).toBeDefined();
      expect(gestoDoPedido(p)).toEqual(gestoDoPedido(normal));
    }
    expect(pedido('skin:mago-sombra-rubra','cajado').arma).toBeNull();
  });
  it('reconhece os tomos em cada mão',()=>{
    for(const arma of TOMOS) {
      expect(portaTomo(pedido(GUIA,arma))).toBe(true);
      expect(portaTomo(pedido(GUIA,'cajado',arma))).toBe(true);
    }
  });
  it('renova o tempo mesmo repetindo a skill e usa a última cor nas brasas e na capa',()=>{
    const ctx = contexto(faseDeTexto(['#####','#...#','#####']));
    const mago=CONTEUDO.classes.get('mago');
    if (!mago) throw new Error('Mago ausente');
    const e=criarJogador(mago,'j',1,1,ctx.balance);
    const bus=new Barramento<EventosDaSimulacao>();
    const guia=new ConjuracoesGuia(bus);
    const usar=(chave:string, tick:number, acaoId:number)=>{
      bus.emitir('acaoIniciada',{t:'acaoIniciada',atorId:e.id,acaoId,chave,habilidadeId:chave,
        alvoId:null,alvoX:2,alvoY:1,tick,inicioTick:tick,lancamentoTick:tick,impactoPrevistoTick:tick});
      const pulso=guia.quadro(e,ctx,tick);
      guia.fimDoQuadro(new Set([e.id]));
      return pulso;
    };
    expect(guia.quadro(e,ctx,0)).toBeUndefined();
    expect(usar('bola_de_fogo',1,1)?.cor).toBe(0xff7b39);
    expect(usar('bola_de_fogo',ticksDe(2400),2)?.desdeMs).toBe(0);
    const gelo=ticksDe(4100);
    expect(usar('lanca_de_gelo',gelo,3)?.cor).toBe(0x74b9ff);
    expect(faseDoTomo(2999).aberto).toBe(true);
    expect(faseDoTomo(3000)).toEqual({aberto:false,brasas:0});
    const fim=guia.quadro(e,ctx,gelo+ticksDe(4000));
    expect(fim?.cor).toBe(0x74b9ff);
    expect(faseDoTomo(fim?.desdeMs ?? 0).brasas).toBeGreaterThan(1);
    guia.fimDoQuadro(new Set());
    expect(guia.quadro(e,ctx,0)).toBeUndefined();
  });
});
