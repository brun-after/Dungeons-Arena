import { complementoDeOuro } from '../../src/progression/precos';
import { precoDeVenda } from '../../src/progression/itens';
import { saqueDoCovil } from '../../src/mundo/saque-covil';
import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { criarRng } from '../../src/core/rng';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { fatorDosServos } from '../../src/combat/basico';
import { novoObjeto } from '../../src/world/objeto-novo';
import { armaNaMao, FAMILIAS_DE_ARMA } from '../../src/progression/armas';
import { equiparNaCriacao, recalcularFicha } from '../../src/progression/derivados';
import { guardarItem, equipar, desequipar } from '../../src/progression/inventario';
import { atenderServico, livrosParaEstudo } from '../../src/progression/servicos-loja';
import { sortearItensDoAbate } from '../../src/progression/morte';
import { catalogoLoot, equipamentoDe, familiaSorteada, perfilComum } from '../../src/progression/origens-loot';
import { iniciarViagem, iniciais } from '../../src/progression/viagem';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { mostruario } from '../../src/progression/abastecimento';
import { CONTEUDO as c, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v:T):NonNullable<T> {
  if(v==null) throw new Error('Dado necessário ausente');
  return v;
}
const ctx = contexto(faseDeTexto(SALA_ABERTA),undefined,'mundo');
function cena(){
  const e=criarJogador(obter(c.classes.get('necromante')),'j',2,2,ctx.balance);
  const estado=criarEstado({semente:123,faseId:'reforma'});
  estado.entidades.push(e);
  estado.objetos.push(novoObjeto('v','loja',2,2,{ref:'ferreiro'}));
  e.interacao={tipo:'loja',objetoId:'v',ateTick:100000};
  const b=obter(e.bolsa);
  b.personagemId='personagem-estavel';
  iniciarViagem(b);
  const dar=(id:string)=>guardarItem(b,obter(c.itens.get(id)),1,ctx.balance.inventario);
  return {estado,e,b,dar};
}

describe('Reforma de equipamentos e comércio',()=>{
  it('as sete classes conseguem iniciar nas oito famílias e o servo não perde poder',()=>{
    expect(c.classes.size).toBe(7);
    for(const classe of c.classes.values()){
      const familias=new Set();
      for(const id of iniciais){
        const e=criarJogador(classe,'j',2,2,ctx.balance);
        const b=obter(e.bolsa);
        equiparNaCriacao(e,ctx);
        expect(e.hp).toBe(e.hpMax);
        expect(e.mana).toBe(e.manaMax);
        b.viagem=id;
        b.equipamento.arma_principal=null;
        recalcularFicha(e,ctx);
        familias.add(obter(armaNaMao(ctx,e,'arma_principal')).familia);
        expect(c.habilidades.has(e.ataqueBasico)).toBe(true);
        expect(fatorDosServos(ctx,e)).toBe(1);
        expect(c.itens.get(obter(e.bolsa?.equipamento.arma_principal).itemId)?.valorBase).toBe(0);
      }
      expect(familias).toEqual(new Set(FAMILIAS_DE_ARMA));
    }
  });
  it('guardar a reserva manualmente não a duplica ao recalcular e permite reequipar',()=>{
    const {e,b}=cena();
    desequipar(e,ctx,'arma_principal',0,[]);
    recalcularFicha(e,ctx);
    expect(b.equipamento.arma_principal).toBeNull();
    expect(b.mochila.filter(i=>i.itemId.startsWith('viagem_'))).toHaveLength(1);
    equipar(e,ctx,'viagem','arma_principal',0,[]);
    expect(b.equipamento.arma_principal?.itemId).toBe('viagem_'+obter(b.viagem));
    expect(b.mochila.some(i=>i.itemId.startsWith('viagem_'))).toBe(false);
  });
  it('o pacote cooperativo acompanha o grupo, sem repetir garantias por aliado',()=>{
    const coop=contexto(faseDeTexto(SALA_ABERTA),undefined,'cooperativo');
    const {estado,e,b}=cena();
    const aliado=criarJogador(obter(c.classes.get('guerreiro')),'aliado',2,3,coop.balance);
    aliado.equipe=e.equipe;
    estado.entidades.push(aliado);
    const m=criarInimigo(obter(c.presets.get('goblin')),'m',3,3,coop.balance);
    b.semArma=18;
    const itens:string[]=[];
    for(const autor of [e,aliado]) sortearItensDoAbate(estado,coop,m,id=>itens.push(id),0,1,autor);
    expect(itens.filter(id=>c.itens.get(id)?.slotPadrao==='arma_principal')).toHaveLength(1);
    expect(estado.lootGrupo?.turno).toBe(2);
    expect(b.semArma).toBe(0);
    expect(aliado.bolsa?.semArma).toBe(0);
  });
  it('preserva arma e proteção ao reentrar sem duplicar a reserva',()=>{
    const {e,b}=cena();
    b.semLivro=34.25;b.semArma=17.5;b.abatesLoot=62.5;
    const novo=obter(conferirPersonagem(pedidoDoPersonagem(e),ctx,e.id,'j',0)).entidade;
    expect(novo.bolsa).toMatchObject({semLivro:34.25,semArma:17.5,abatesLoot:62.5,viagem:b.viagem});
    expect(novo.bolsa?.equipamento.arma_principal).toEqual(b.equipamento.arma_principal);
    expect(novo.bolsa?.mochila.some(i=>i.itemId.startsWith('viagem_'))).toBe(false);
  });
  it('amostra 300 mil armas, com 5% pessoais e duas rotas temáticas',()=>{
    const rng=criarRng(45);
    for(const [preset,meta] of [['neutro',0.16875],['esqueleto',0.21375],['goblin',0.15375]] as const){
      let cajados=0,pessoais=0;
      for(let k=0;k<100000;k++){
        const a=familiaSorteada(rng,preset,'cajado');
        if(a.familia==='cajado')cajados++;
        if(a.pessoal)pessoais++;
      }
      expect(Math.abs(cajados/100000-meta)).toBeLessThan(0.005);
      expect(Math.abs(pessoais/100000-0.05)).toBeLessThan(0.003);
    }
  });
  it('novas qualidades resolvem em todas as famílias sem mudar o ataque e sem forma Última aleatória',()=>{
    for(const f of FAMILIAS_DE_ARMA) for(const q of ['comum','incomum','raro','epico','lendario'] as const){
      const id=obter(equipamentoDe(ctx,criarRng(90),30,q,f));
      const i=obter(c.itens.get(id));
      expect(i.raridade).toBe(q);
      expect(c.armas.familias.get(obter(i.arma))).toBe(f);
    }
    for(const n of [1,10,11,30,31,60,61,100]){
      const p=perfilComum(n).pesoRaridade;
      expect(Object.values(p).reduce((a,v)=>a+v,0)).toBeCloseTo(100);
      expect(p.ultima).toBe(0);
    }
  });
  it('garante categorias no limite sem depender da coleta e varia a runa entre gerações',()=>{
    const {estado,e,b}=cena();
    const m=criarInimigo(obter(c.presets.get('goblin')),'m',3,3,ctx.balance);
    b.semArma=19;b.semLivro=79;
    const itens:string[]=[];
    sortearItensDoAbate(estado,ctx,m,id=>itens.push(id),0,1,e);
    expect(itens.some(id=>c.itens.get(id)?.slotPadrao==='arma_principal')).toBe(true);
    expect(itens.some(id=>c.itens.get(id)?.ensina)).toBe(true);
    expect([b.semArma,b.semLivro]).toEqual([0,0]);
    m.arquetipo='boss';
    let runas=0;
    for(let k=0;k<300;k++){
      m.geracao=k;
      sortearItensDoAbate(estado,ctx,m,id=>{if(id==='runa_de_transmutacao')runas++;},1,1);
    }
    expect(runas).toBeGreaterThan(25);
    expect(runas).toBeLessThan(100);
  });
  it('a encomenda é atômica, só após 60 abates, com família e nível determinados no servidor',()=>{
    const {estado,e,b,dar}=cena();
    b.ouro=300;
    const pedir=()=>{ atenderServico(estado,ctx,e,'encomenda','cajado',[]); };
    dar('minerio_ferro');pedir();
    expect(b.ouro).toBe(300);
    b.abatesLoot=60;
    pedir();pedir();
    expect(b.ouro).toBe(100);
    const item=obter(c.itens.get(obter(b.mochila.find(i=>i.itemId.startsWith('vinc_'))).itemId));
    expect(item.valorBase).toBe(0);
    expect(c.armas.familias.get(obter(item.arma))).toBe('cajado');
  });
  it('o escriba exige três títulos diferentes e não gasta insumos numa confirmação obsoleta',()=>{
    const {estado,e,b,dar}=cena();
    const [alvo,...outros]=obter(catalogoLoot(ctx).escolas.get('telecinese'));
    for(const i of outros.slice(0,3)) dar(i.id);
    dar('cristal_arcano');b.ouro=300;
    const insumos=livrosParaEstudo(ctx,b,obter(alvo));
    const pedir=(ids:string[])=>{ atenderServico(estado,ctx,e,'escriba',obter(alvo).id,[],ids); };
    pedir(insumos.slice(0,2));
    expect(b.ouro).toBe(300);
    pedir(insumos);
    expect(b.ouro).toBe(60);
    expect(b.mochila.some(m=>m.itemId==='vinc_'+obter(alvo).id)).toBe(true);
  });
  it('o molde do Ancestral exige eliminar o exército e só cai uma vez',()=>{
    const {estado,b,e}=cena();
    const chefe=criarInimigo(obter(c.presets.get('necromante_ancestral')),'boss',3,3,ctx.balance);
    const servo=criarInimigo(obter(c.presets.get('goblin')),'servo',2,3,ctx.balance);
    servo.invocacao={donoId:chefe.id,expiraTick:100,dominado:false,comportamento:'agressivo',avatar:false,golpesRestantes:0,abates:0,criadoTick:0,nivelDominacao:0,exercitoBoss:true};
    estado.entidades.push(servo);
    const itens:string[]=[];
    const vencer=()=>{sortearItensDoAbate(estado,ctx,chefe,id=>itens.push(id),1,1,e);};
    vencer();
    expect(itens).not.toContain('receita_cajado_do_ossuario');
    b.vitorias={necromante_ancestral:1};
    servo.morto=true;
    vencer();
    vencer();
    expect(itens.filter(id=>id==='receita_cajado_do_ossuario')).toHaveLength(1);
    expect(c.moldes.has('cajado_do_ossuario')).toBe(true);
  });

  it('o primeiro desafio rende só um troféu extra e o original encerra o ciclo',()=>{
    const {estado,b,e}=cena();
    const covil={...obter([...c.reinos.values()].flatMap(r=>r.covis)[0]),chanceDropPct:0};
    let premios=0;
    const vencer=()=>{ saqueDoCovil(estado,covil,'chefe',10,new Map([[e.id,100]]),new Set(),()=>true,(_s,_e,_d,original)=>{
      if(original) premios++;
    }); };
    vencer();
    vencer();
    expect(b.trofeus?.[covil.dropExclusivo]).toBe(3);
    covil.chanceDropPct=100;
    vencer();
    expect(premios).toBe(1);
    expect(b.trofeus?.[covil.dropExclusivo]).toBeUndefined();
  });

  it('a rota de referência preserva ao menos 85% da renda de combate e venda',()=>{
    // Mesma semente e três mil encontros por nível medidos antes da reforma.
    const campanha=contexto(faseDeTexto(SALA_ABERTA));
    for(const [nivel,antes] of [[1,39.25],[10,64.47],[30,173.41],[60,295.06],[100,468.88]] as const){
      const e=criarJogador(obter(c.classes.get('necromante')),'j',2,2,campanha.balance);
      const estado=criarEstado({semente:27729,faseId:'diag'});
      const m=criarInimigo(obter(c.presets.get('goblin')),'g',3,3,campanha.balance,{nivel});
      let venda=0;
      for(let k=0;k<3000;k++){
        m.id='mob-'+String(k);
        estado.tick=k*120;
        sortearItensDoAbate(estado,campanha,m,(id,q=1)=>{
          const i=obter(c.itens.get(id));
          venda+=q*precoDeVenda(i,campanha.balance.economia.vendaPct);
        },1,1,e);
      }
      const renda=m.xpBase*campanha.balance.drops.ouroPorXp+complementoDeOuro(nivel)+venda/3000;
      expect(renda).toBeGreaterThanOrEqual(antes*0.85);
      expect(renda).toBeLessThanOrEqual(antes*1.15);
    }
  },30000);

  it('dez mil rodadas respeitam os limites de oferta e progressão',()=>{
    for(const [nivel,meta] of [[2,0],[20,0.03],[45,0.07],[69,0.12]] as const){
      let lendarios=0;
      for(let k=0;k<2500;k++){
        const ids=mostruario(c,'loja/'+String(k),nivel,'dungeon');
        const itens=ids.map(id=>obter(c.itens.get(id)));
        if(itens.length!==4 || itens.some(i=>i.nivelMinimo<nivel-1||i.nivelMinimo>nivel+3)) throw new Error('faixa de nível');
        const n=itens.filter(i=>i.raridade==='lendario').length;
        if(n>1) throw new Error('lendário duplicado');
        lendarios+=n;
      }
      expect(Math.abs(lendarios/2500-meta)).toBeLessThan(0.02);
    }
  },30000);
});
