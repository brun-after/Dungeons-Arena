import { afterEach, describe, it, expect, vi } from 'vitest';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador } from '../../src/entities/fabrica';
import { ConjuracoesGuia, GUIA } from '../../src/render/vivos/conjuracao-guia';
import { AnimationMixer, Box3, Euler, SkinnedMesh, Vector3 } from 'three';
import { magoComClipes } from '../apoio/mago-com-clipes';
import { CLASSES } from '../../src/render/vivos/classes-vivas';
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
  it('aumenta a altura em 20% e a largura do corpo em 70% desse aumento',()=>{
    const guia = CLASSES[GUIA];
    if (!guia) throw new Error('Guia ausente');
    const fatorAltura = guia.altura / 1.15;
    const fatorLargura = fatorAltura * guia.largura / 0.935;
    expect(fatorAltura).toBeCloseTo(1.2, 6);
    expect(fatorLargura - 1).toBeCloseTo(0.7 * (fatorAltura - 1), 6);
  });
  it('mantém o aumento de 20% em todos os eixos da cabeça e do pescoço',async()=>{
    const guia = CLASSES[GUIA];
    const objeto = (await magoComClipes('mago-guia')).scene.getObjectByName('CorpoGuia');
    if (!guia || !(objeto instanceof SkinnedMesh)) throw new Error('Corpo do Guia ausente');
    const corpo = objeto as SkinnedMesh;
    const position = corpo.geometry.getAttribute('position');
    const skinIndex = corpo.geometry.getAttribute('skinIndex');
    const skinWeight = corpo.geometry.getAttribute('skinWeight');
    const head = corpo.skeleton.bones.findIndex(osso => osso.name === 'Head');
    const cabeca = new Box3(), pescoco = new Box3(), ponto = new Vector3();
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== head) continue;
      const peso = skinWeight.getX(i);
      if (peso > 0) (peso === 1 ? cabeca : pescoco).expandByPoint(ponto.fromBufferAttribute(position,i));
    }
    // Dimensões da malha V5 na pose de referência, antes da escala da skin de 1,15.
    const escala = new Vector3(guia.largura / 0.935, 1, guia.largura / 0.935).multiplyScalar(guia.altura / 1.15);
    function conferir(regiao: Box3, original: Vector3) {
      const ganho = regiao.getSize(new Vector3()).multiply(escala).divide(original);
      for (const fator of ganho.toArray()) expect(fator).toBeCloseTo(1.2, 4);
    }
    conferir(cabeca, new Vector3(0.25898407, 0.24278045, 0.25534065));
    conferir(pescoco, new Vector3(0.10194116, 0.04331887, 0.15436767));
  });
  it('usa só o corpo do Guia, com os clipes e as juntas do mago', async()=>{
    expect(CLASSES[GUIA]).toMatchObject({glb:'mago-guia', veste:null, arma:null});
    expect(CLASSES.mago?.glb).toBe('mago');
    const guia=await magoComClipes('mago-guia'), mago=await magoComClipes();
    expect(guia.animations.map(c=>c.name)).toEqual(mago.animations.map(c=>c.name));
    const objeto=guia.scene.getObjectByName('CorpoGuia');
    if (!(objeto instanceof SkinnedMesh)) throw new Error('Corpo sem esqueleto');
    const corpo = objeto as SkinnedMesh;
    expect(corpo.userData.inicioCapa).toBeGreaterThan(0);
    expect((corpo.geometry.index?.count ?? Infinity) / 3).toBeLessThan(50_000);
    const nomes=corpo.skeleton.bones.map(o=>o.name);
    const peso=corpo.geometry.getAttribute('skinWeight'), junta=corpo.geometry.getAttribute('skinIndex');
    const usados=new Set<string>();
    let erro=0;
    for(let i=0;i<peso.count;i++) {
      let soma=0;
      for(let k=0;k<4;k++){
        const w=peso.getComponent(i,k);
        if (!w) continue;
        const nome=nomes[junta.getComponent(i,k)];
        if (!nome || w<0) throw new Error('Peso inválido');
        usados.add(nome);
        soma+=w;
      }
      erro=Math.max(erro,Math.abs(soma-1));
    }
    expect(erro).toBeLessThan(.00001);
    for (const nome of ['Head','spine_03','pelvis','upperarm_l','upperarm_r','hand_l','hand_r','foot_l','foot_r']) {
      expect(usados.has(nome),nome).toBe(true);
    }
    const mixer=new AnimationMixer(guia.scene);
    const conjurar=guia.animations.find(c=>c.name==='Spell_Simple_Shoot');
    if (!conjurar) throw new Error('Falta a animação de conjuração');
    const i=Array.from({length:peso.count},(_,k)=>k).find(k=>nomes[junta.getY(k)]==='hand_r' && peso.getY(k)>.99);
    if (i===undefined) throw new Error('Mão ausente');
    guia.scene.updateMatrixWorld(true);
    const antes=corpo.getVertexPosition(i,new Vector3());
    mixer.clipAction(conjurar).play();
    mixer.setTime(conjurar.duration*.5);
    guia.scene.updateMatrixWorld(true);
    expect(antes.distanceTo(corpo.getVertexPosition(i,new Vector3()))).toBeGreaterThan(.05);
  });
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
