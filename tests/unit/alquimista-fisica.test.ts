import { potenciaNaDistancia, raioDeRuptura } from '../../src/combat/alquimista/alcance';
import { beber, processarCorpo } from '../../src/combat/alquimista/corpo';
import { posicaoTracao } from '../../src/render/vfx/ultimates/retorta-tracao';
import { deslocar } from '../../src/combat/alquimista/impactos';
import { describe, expect, it } from 'vitest';
import type { Celula, Comando } from '../../src/core/comandos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { criarBomba, detonarNoComando, interagirComBomba, manipular, processarBombas } from '../../src/combat/alquimista/bombas';
import { comandoDaFormula } from '../../src/combat/alquimista/controles';
import { recargaRestante } from '../../src/combat/acao';
import { deixarResiduo, processarCampos } from '../../src/combat/alquimista/campos';
import { idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined): T {
  if (v === undefined) throw Error('Faltou uma peça do cenário de teste');
  return v;
}

function cena(a: Formula, b: Formula, x?: number, muro=false) {
  const mapa = [...SALA_ABERTA];
  if (muro) mapa[5] = '#....#.....#';
  const ctx = contexto(faseDeTexto(mapa));
  const s = criarEstado({semente:92,faseId:'teste'});
  const j = comKit(criarJogador(obter(CONTEUDO.classes.get('alquimista')),'j',3,5,ctx.balance),[idFormula(a),idFormula(b)]);
  j.mana = j.manaMax = 999;
  const alvo = criarInimigo(obter(CONTEUDO.presets.get('boneco')),'o',x ?? 7,5,ctx.balance);
  alvo.hp = alvo.hpMax = 10000;
  s.entidades.push(j);
  if (x !== undefined) s.entidades.push(alvo);
  function passo(...comandos: Comando[]) {
    simular(s,ctx,comandos.map(cmd=>({tick:s.tick,entidadeId:j.id,cmd})),[],DT_MS);
  }
  const avancar = (n:number) => { for (let i=0;i<n;i++) passo(); };
  const tecla = (f: Formula, mira: Celula=alvo): Comando => ({ t:'usarHabilidade',id:idFormula(f),alvo:{x:mira.x,y:mira.y} });
  const arremessar = (f: Formula, outra?: Formula) => {
    passo(tecla(f),...(outra ? [tecla(outra)] : []),tecla(f));
    for (let i=0;i<30 && !s.bombas?.some(c=>c.a===f);i++) passo();
    return obter(s.bombas?.find(c=>c.a===f));
  };
  const criar = (f: Formula, mira: Celula=alvo) => obter(criarBomba(s,ctx,j,f,undefined,mira));
  return {s,ctx,j,alvo,passo,avancar,tecla,arremessar,criar};
}

describe('Tempo para comandar frascos em combate',()=>{
  it('dar tempo ao comando preserva o impulso anterior na colisão',()=>{
    const {criar,avancar,alvo,passo} = cena('fulminato','eter',7);
    const b = criar('fulminato');
    expect(b.vx).toBeLessThan(0.2);
    expect(b.impulsoInicial).toBeCloseTo(0.2);
    avancar(32);
    expect(alvo.hp).toBe(alvo.hpMax);
    passo({t:'movimentoClasse',botao:2});
    expect(alvo.hp).toBeLessThan(alvo.hpMax);
  });

  it('o arremesso curto permanece visível e X na conjuração tem uma só abertura',()=>{
    const {s,alvo,tecla,passo,avancar} = cena('fulminato','cristal',4);
    passo(tecla('fulminato'),tecla('fulminato'));
    passo({t:'movimentoClasse',botao:2});
    for (let i=0;i<30 && !s.bombas?.length;i++) passo();
    const b = obter(s.bombas?.[0]);
    expect(b.chegada-b.desdeTick).toBeGreaterThanOrEqual(ticksDe(500));
    const marcado = b.acionarEm;
    expect(marcado).toBe(b.desdeTick+ticksDe(200));
    avancar(6);
    detonarNoComando(s,b);
    expect(s.bombas).toContain(b);
    expect(b.acionarEm).toBe(marcado);
    expect(alvo.hp).toBe(alvo.hpMax);
    avancar(8);
    expect(s.bombas).toBeUndefined();
    expect(alvo.hp).toBeLessThan(alvo.hpMax);
  });

  it('o Éter pousa em chão livre e ainda obedece a 1, 2 e X com ambas as fórmulas em recarga',()=>{
    const {s,j,passo,avancar,tecla,arremessar} = cena('eter','fulminato');
    const b = arremessar('eter','fulminato');
    avancar(36);
    expect(b.pousada).toBe(true);
    expect(b.x).toBeCloseTo(7);
    const ate = b.ateTick;
    passo(tecla('eter'));
    expect(b.vx).toBeLessThan(0);
    avancar(18);
    expect(b.x).toBe(j.x);
    expect(b.vx).toBe(0);
    passo(tecla('fulminato'));
    expect(b.vx).toBeGreaterThan(0);
    expect(b.ateTick).toBe(ate);
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
    expect(s.residuos?.some(r=>r.a==='eter' && r.b==='fulminato')).toBe(true);
  });

  it('o frasco pousado aguarda X mesmo após a recarga e o antigo prazo de explosão',()=>{
    const {s,j,ctx,arremessar,avancar,passo} = cena('eter','oleo');
    const b = arremessar('eter');
    avancar(b.ateTick-s.tick+2);
    expect(s.bombas).toContain(b);
    expect(comandoDaFormula(s,ctx,j,'eter')).toBe('preparar');
    expect(s.residuos).toBeUndefined();
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
    expect(s.residuos?.some(r=>r.a==='eter' && r.x===7)).toBe(true);
  });

  it.each([undefined,7])('1 recolhe a Resina após o pouso, até o último tick da recarga (alvo em %s)',x=>{
    const {s,j,ctx,arremessar,avancar,passo,tecla,alvo} = cena('resina','eter',x);
    const b = arremessar('resina');
    avancar(45);
    if (x) expect(b.presa).toBe(alvo.id);
    else expect(b.fixada).toBe(true);
    expect(comandoDaFormula(s,ctx,j,'eter')).toBe('preparar');
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('atrair');
    avancar(recargaRestante(s,j.id,idFormula('resina'))-1);
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('atrair');
    expect(s.bombas).toContain(b);
    j.mana=0;
    passo(tecla('resina'));
    expect(b.presa).toBe(x ? alvo.id : undefined);
    expect(b.fixada).toBeUndefined();
    if (!x) expect(b.vx).toBeLessThan(0);
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('preparar');
    avancar(20);
    expect(b.x).toBe(x ? j.x+1 : j.x);
    if (x) expect(alvo.x).toBe(b.x);
    expect(b.y).toBe(j.y);
    expect(s.bombas).toContain(b);
  });

  it('2 repele a vítima com a Resina e preserva o outro preparo',()=>{
    const {s,j,ctx,arremessar,avancar,passo,tecla,alvo} = cena('eter','resina',5);
    const b = arremessar('resina');
    avancar(40);
    expect(b.presa).toBe(alvo.id);
    expect(s.residuos?.some(r=>r.frascoId===b.id)).toBe(true);
    passo(tecla('eter'));
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('repelir');
    passo(tecla('resina'));
    avancar(15);
    expect(alvo.x).toBe(9);
    expect(b.x).toBe(alvo.x);
    expect(b.presa).toBe(alvo.id);
    expect(s.residuos?.filter(r=>r.frascoId===b.id && r.presa===alvo.id)).toHaveLength(1);
    expect(j.retorta?.preparo).toEqual({a:'eter'});
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('repelir');
  });

  it('a adesão dura até X, incorpora contatos tardios em cadeia e carrega todos nos dois sentidos',()=>{
    const {s,j,ctx,criar,avancar,passo,alvo}=cena('resina','eter',7);
    const bomba=criar('resina');
    avancar(bomba.ateTick+65);
    expect(bomba.presa).toBe(alvo.id);
    expect(s.residuos).toBeUndefined();
    const vizinho=(id:string,x:number)=>criarInimigo(obter(ctx.conteudo.presets.get('boneco')),id,x,5,ctx.balance);
    const b=vizinho('b',8), c=vizinho('c',9);
    s.entidades.push(b,c);
    avancar(7);
    expect(bomba.aderidos).toEqual([{id:b.id,de:alvo.id},{id:c.id,de:b.id}]);
    const copia=clonarEstado(s);
    expect(copia.bombas?.[0]?.aderidos?.[0]).not.toBe(bomba.aderidos?.[0]);
    manipular(s,j,true);
    passo();
    expect([alvo.x,b.x,c.x]).toEqual([4,5,6]);
    expect(alvo.tracao?.x).toBe(7);
    expect(bomba).toMatchObject({x:4,presa:alvo.id});
    manipular(s,j,false);
    passo();
    expect([alvo.x,b.x,c.x]).toEqual([8,9,10]);
    expect(bomba).toMatchObject({x:8,presa:alvo.id});
    s.entidades.splice(s.entidades.indexOf(alvo),1);
    passo();
    expect(bomba).toMatchObject({x:9,presa:b.id});
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
  });

  it('Atrair e X no mesmo tick atingem o alvo mesmo após mudar de bloco em uma sala cheia',()=>{
    const {s,j,alvo}=cena('resina','eter',16);
    const ctx=contexto(faseDeTexto(['#'.repeat(26),...Array<string>(12).fill('#'+'.'.repeat(24)+'#'),'#'.repeat(26)]));
    j.x=j.px=10;
    const b=obter(criarBomba(s,ctx,j,'resina',undefined,alvo));
    Object.assign(b,{presa:alvo.id,x:16,y:5,vx:0,vy:0});
    for(let i=0;i<62;i++) s.entidades.push(criarInimigo(obter(ctx.conteudo.presets.get('boneco')),
      'distante'+String(i),1+i%23,9+Math.floor(i/23),ctx.balance));
    s.tick=100;
    manipular(s,j,true);
    detonarNoComando(s,b);
    processarBombas(s,ctx,[]);
    expect(alvo.x).toBe(11);
    expect(alvo.hp).toBeLessThan(alvo.hpMax);
    expect(s.bombas).toBeUndefined();
  });

  it('uma parede para o conjunto e várias bombas na mesma vítima dão um impulso por comando',()=>{
    const {s,j,criar,passo,alvo}=cena('resina','eter',7,true);
    const bombas=[criar('resina'),criar('resina')];
    for(const b of bombas) Object.assign(b,{presa:alvo.id,x:7,y:5,vx:0,vy:0});
    manipular(s,j,true);
    passo();
    expect(alvo.x).toBe(6);
    expect(bombas.every(b=>b.presa===alvo.id && b.x===6)).toBe(true);
    const livre=cena('resina','eter',4);
    for(let i=0;i<2;i++) Object.assign(livre.criar('resina'),{presa:livre.alvo.id,x:4,y:5,vx:0,vy:0});
    manipular(livre.s,livre.j,false);
    livre.passo();
    expect(livre.alvo.x).toBe(8);
    expect(livre.s.bombas?.every(b=>b.x===8)).toBe(true);
  });

  it('não arrasta uma vítima que virou aliada',()=>{
    const {s,j,criar,avancar,passo,alvo}=cena('resina','eter',7);
    const b=criar('resina');
    avancar(45);
    expect(b.presa).toBe(alvo.id);
    alvo.equipe=j.equipe;
    manipular(s,j,true);
    passo();
    expect(b.presa).toBeUndefined();
    expect(alvo.x).toBe(7);
  });

  it('ao perder a vítima a Resina cai, ignora tiros mágicos e aguarda Detonar',()=>{
    const {s,j,ctx,arremessar,avancar,passo,alvo} = cena('resina','eter',7);
    const b = arremessar('resina');
    avancar(45);
    expect(b.presa).toBe(alvo.id);
    s.entidades.splice(s.entidades.indexOf(alvo),1);
    passo();
    expect(b.presa).toBeUndefined();
    interagirComBomba(s,ctx,{x:b.x,y:b.y,dirX:1,dirY:0,donoId:j.id,habilidadeId:idFormula('eter')});
    passo();
    expect(s.bombas).toEqual([b]);
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
  });

  it('atrair no instante do lançamento mantém o frasco junto ao dono e repelir vertical não desvia para o lado',()=>{
    const {s,j,criar,avancar} = cena('cristal','fulminato');
    const b = criar('cristal',{x:3,y:9});
    manipular(s,j,true);
    avancar(4);
    expect(b.x).toBe(j.x); expect(b.y).toBe(j.y);
    manipular(s,j,false);
    expect(b.vx).toBe(0);
    expect(b.vy).toBeGreaterThan(0);
    avancar(4);
    manipular(s,j,true);
    j.x=j.px=4;
    avancar(12);
    expect(b.x).toBe(4); expect(b.y).toBe(5);
    manipular(s,j,false,{x:4,y:1});
    expect(b.vx).toBe(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('a repulsão vence o pulso de um campo, mas nunca atravessa uma parede',()=>{
    const {s,j,criar,avancar} = cena('fulminato','eter',undefined,true);
    const b = criar('fulminato',{x:4,y:5});
    deixarResiduo(s,j,{x:2,y:5},'eter');
    manipular(s,j,false);
    avancar(4);
    expect(b.x).toBeGreaterThan(4);
    avancar(3);
    expect(s.bombas).toContain(b);
    expect(b.vx).toBe(0);
    expect(b.x).toBeLessThan(4.5);
  });

  it('o ricochete do Mercúrio encerra a atração antes de reencontrar a mesma parede',()=>{
    const {s,j,criar,avancar} = cena('mercurio','resina',undefined,true);
    const b = criar('mercurio');
    b.x=6;
    manipular(s,j,true);
    avancar(6);
    expect(b.quicou).toBe(1);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.x).toBeGreaterThan(6);
  });

  it('X detona a Resina no ponto da vítima mesmo se ela se mover no mesmo passo',()=>{
    const {s,alvo,criar,avancar,passo} = cena('resina','eter',7);
    const b = criar('resina');
    avancar(35);
    expect(b.presa).toBe(alvo.id);
    alvo.x=alvo.px=10;
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
    expect(b.x).toBe(alvo.x);
    expect(alvo.hp).toBeLessThan(alvo.hpMax);
  });
});

describe('A matéria da Retorta continua reagindo após o combo de papel',()=>{
  it('Éter + Resina cria o polo em apenas uma ação e sem carga adesiva anterior',()=>{
    const {s,j,arremessar,avancar,alvo,passo} = cena('eter','resina',7);
    arremessar('eter','resina');
    avancar(36);
    expect(s.bombas).toHaveLength(1);
    expect(s.residuos).toBeUndefined();
    passo({t:'movimentoClasse',botao:2});
    expect(s.bombas).toBeUndefined();
    expect(s.residuos?.find(r=>r.b)).toMatchObject({presa:alvo.id,a:'eter',b:'resina'});
    expect(j.retorta?.reacao).toBeUndefined();
  });

  it('a Resina presa continua independente, segue a vítima e recebe Éter mesmo após perder a gota',()=>{
    const {s,j,alvo,arremessar,avancar,passo} = cena('resina','eter',7);
    const cola = arremessar('resina');
    avancar(36);
    expect(cola.presa).toBe(alvo.id);
    alvo.x=alvo.px=6;
    avancar(4);
    expect(cola.x).toBe(alvo.x);
    for (let i=1;i<=4;i++) deixarResiduo(s,j,{x:i,y:1},'oleo');
    delete j.ultimaDePapel;
    const eter = arremessar('eter');
    expect(eter.combo).toBeUndefined();
    expect(j.retorta?.reacao).toBeUndefined();
    avancar(36);
    expect(s.bombas).toEqual([cola,eter]);
    passo({t:'movimentoClasse',botao:2});
    expect(j.retorta?.reacao?.id).toBe('nucleo_gravitacional');
    expect(j.retorta?.reacao?.tick).toBeGreaterThan(eter.desdeTick);
    expect(s.residuos?.find(r=>r.combo==='nucleo_gravitacional')).toMatchObject({presa:alvo.id,x:alvo.x});
    expect(s.bombas).toBeUndefined();
    expect(s.residuos?.some(r=>!r.b && r.a==='resina')).toBe(false);
  });

  it('na ordem inversa, Resina entra no Éter ativo e liga os corpos, sem ficar em voo para sempre',()=>{
    const {s,j,arremessar,avancar,alvo,passo} = cena('eter','resina',7);
    arremessar('eter');
    avancar(36);
    passo({t:'movimentoClasse',botao:2});
    delete j.ultimaDePapel;
    arremessar('resina');
    avancar(45);
    passo({t:'movimentoClasse',botao:2});
    const grupo = obter(s.residuos?.find(r=>r.combo==='massa_compacta'));
    expect(j.retorta?.reacao).toEqual({ id:'massa_compacta',tick:grupo.desdeTick });
    expect(grupo.corpos).toContain(alvo.id);
    expect(s.bombas).toBeUndefined();
  });

  it('o Éter retirado da Resina antes de X não abre o núcleo longe da gota',()=>{
    const {s,j,criar,avancar,passo} = cena('resina','eter');
    const gota = deixarResiduo(s,j,{x:7,y:5},'resina');
    criar('eter');
    avancar(40);
    manipular(s,j,true);
    avancar(20);
    passo({t:'movimentoClasse',botao:2});
    expect(s.residuos).toContain(gota);
    expect(s.residuos?.some(r=>r.a==='eter' && !r.b && r.x===j.x)).toBe(true);
    expect(j.retorta?.reacao).toBeUndefined();
  });

  it('uma Resina do outro lado de cobertura não reage',()=>{
    const {s,j,criar,avancar} = cena('resina','eter',undefined,true);
    const r = deixarResiduo(s,j,{x:6,y:5},'resina');
    r.raio=4;
    criar('eter');
    avancar(45);
    expect(s.residuos).toContain(r);
    expect(s.residuos?.some(g=>g.b)).toBe(false);
    expect(j.retorta?.reacao).toBeUndefined();
  });

  it('Éter encontra a carga a meio caminho, mesmo apontado para trás dela',()=>{
    const {s,alvo,criar,avancar,passo} = cena('resina','eter',5);
    const cola = criar('resina');
    avancar(35);
    expect(cola.presa).toBe(alvo.id);
    criar('eter',{x:9,y:5});
    avancar(20);
    expect(s.bombas).toHaveLength(2);
    passo({t:'movimentoClasse',botao:2});
    expect(s.residuos?.find(g=>g.combo==='nucleo_gravitacional')?.presa).toBe(alvo.id);
    expect(s.bombas).toBeUndefined();
  });

  it('o comando preparado só altera a carga criada após o índice salvo',()=>{
    const {s,j,criar} = cena('resina','eter');
    const anterior = criar('eter');
    const vx = anterior.vx;
    const nova = criar('resina');
    manipular(s,j,false,{x:3,y:2},1);
    expect(nova.vy).toBeLessThan(0);
    expect(anterior.vx).toBe(vx);
    expect(anterior.manipulada).toBeUndefined();
  });
});

describe('Origem e direção do arrasto alquímico',()=>{
  it('o corpo percorre o espaço vencido sem alterar as colisões já resolvidas',()=>{
    const {s,ctx,j,alvo} = cena('resina','eter',7);
    const polo = deixarResiduo(s,j,{x:4,y:5},'resina','eter');
    expect(deslocar(s,ctx,alvo,polo,-1)).toBe(true);
    // Dois impulsos na mesma atualização devem preservar o primeiro ponto.
    expect(deslocar(s,ctx,alvo,polo,-1)).toBe(true);
    expect(alvo.x).toBe(5);
    expect(alvo.tracao?.centro).toBe(polo.id);
    const xs=[0,3,7,10,14].map(t=>posicaoTracao(alvo,s.tick+t)?.x ?? alvo.x);
    expect(xs[0]).toBe(7);
    expect(xs[2]).toBe(6);
    expect(xs[4]).toBe(5);
    expect(xs).toEqual([...xs].sort((a,b)=>b-a));
    expect(alvo.x).toBe(5);
  });
  it('uma parede impede o puxão sem inventar um trajeto visual',()=>{
    const {s,ctx,j,alvo} = cena('resina','eter',6,true);
    expect(deslocar(s,ctx,alvo,j,-2)).toBe(false);
    expect(alvo.tracao).toBeUndefined();
    expect(posicaoTracao(alvo,s.tick)).toBeUndefined();
  });
});

describe('Alcance, controle e contato da Retorta',()=>{
  it('as receitas respeitam a ordem inversa, o raio extra e a queda de potência da borda',()=>{
    expect(raioDeRuptura({a:'fulminato'})).toBe(2.85);
    expect(raioDeRuptura({a:'eter',b:'resina'})).toBe(raioDeRuptura({a:'resina',b:'eter'}));
    expect(raioDeRuptura({a:'resina',ajusteRaio:1})).toBeCloseTo(2.85);
    expect(raioDeRuptura({a:'fulminato',ajusteRaio:3})).toBe(4);
    expect(potenciaNaDistancia(1,2)).toBe(1);
    expect(potenciaNaDistancia(2,2)).toBeCloseTo(.65);
  });

  it.each(['cristal','mercurio'] as const)('%s preserva o dano da fratura ou do ricochete',f=>{
    const {criar,avancar,alvo,passo}=cena(f,'resina',7);
    criar(f);
    avancar(34);
    if (f==='cristal') {
      expect(alvo.hp).toBe(alvo.hpMax);
      passo({t:'movimentoClasse',botao:2});
    }
    expect(alvo.hp).toBeLessThan(alvo.hpMax);
  });

  it('o Fulminato atinge uma diagonal de duas casas e o Enxofre concentra no centro',()=>{
    for(const f of ['fulminato','enxofre'] as const) {
      const {criar,passo,alvo}=cena(f,'resina',7);
      Object.assign(criar(f),{x:5,y:3,detonar:true});
      passo();
      expect(alvo.hp<alvo.hpMax).toBe(f==='fulminato');
    }
  });

  it('o fogo não dispara uma carga do outro lado da parede',()=>{
    const {criar,passo,s}=cena('fulminato','resina',undefined,true);
    Object.assign(criar('fulminato'),{x:4,y:5,detonar:true});
    const protegida=Object.assign(criar('resina'),{x:6,y:5,fixada:true});
    passo();
    expect(protegida.detonar).toBeFalsy();
    expect(s.bombas).toContain(protegida);
  });

  it('a repulsão repetida não prorroga indefinidamente o impulso',()=>{
    const {s,j,criar}=cena('fulminato','resina');
    const b=criar('fulminato');
    manipular(s,j,false);
    expect(b.chegada-s.tick).toBe(12);
    b.x=j.x+9.5;
    manipular(s,j,false);
    expect(b.chegada-s.tick).toBe(1);
    b.x+=.36;
    const fim=b.chegada;
    s.tick++;
    manipular(s,j,false);
    expect(b.chegada).toBe(fim);
    manipular(s,j,true);
    expect(b.vx).toBeLessThan(0);
  });

  it('o Éter puro alcança quatro células e puxa com mais força na faixa interna',()=>{
    for (const [x,fim] of [[9,9],[8,7],[7,5]] as const) {
      const {s,ctx,j,alvo}=cena('eter','resina',x);
      expect(deixarResiduo(s,j,{x:4,y:5},'eter').raio).toBeCloseTo(3.25*1.3);
      processarCampos(s,ctx,[]);
      expect(alvo.x).toBe(fim);
    }
  });

  it('a Resina propaga pelos vizinhos, puxa pelo contato anterior e expira sem gerar campos',()=>{
    const {s,ctx,j,alvo}=cena('resina','eter',4);
    const criar=(id:string,x:number)=>criarInimigo(obter(ctx.conteudo.presets.get('boneco')),id,x,5,ctx.balance);
    const b=criar('b',5), c=criar('c',6), d=criar('d',9);
    s.entidades.push(b,c,d);
    const r=deixarResiduo(s,j,alvo,'resina');
    r.presa=alvo.id;
    processarCampos(s,ctx,[]);
    expect(r.aderidos).toEqual([{id:b.id,de:alvo.id},{id:c.id,de:b.id}]);
    expect(c.efeitos.some(f=>f.tipo==='atolado')).toBe(true);
    const copia=clonarEstado(s);
    expect(copia.residuos?.[0]?.aderidos?.[0]).not.toBe(r.aderidos?.[0]);
    c.x=c.px=8;
    s.tick+=6;
    processarCampos(s,ctx,[]);
    expect(r.aderidos?.at(-1)).toEqual({id:d.id,de:c.id});
    expect(c.x).toBe(7);
    expect(s.residuos).toHaveLength(1);
    s.tick=r.ateTick;
    processarCampos(s,ctx,[]);
    expect(s.residuos).toBeUndefined();
  });

  it('o rastro da dose também transmite a cola, sem atravessar a parede',()=>{
    const {s,ctx,j,alvo}=cena('resina','eter',4,true);
    const protegido=criarInimigo(obter(ctx.conteudo.presets.get('boneco')),'outro',6,5,ctx.balance);
    s.entidades.push(protegido);
    beber(s,ctx,j,'resina',undefined,[]);
    j.y=j.py=6;
    s.tick+=12;
    processarCorpo(s,ctx,[]);
    processarCampos(s,ctx,[]);
    expect(s.residuos?.[0]).toMatchObject({escorreAte:{x:3,y:6},aderidos:[{id:alvo.id}]});
    expect(protegido.efeitos).toEqual([]);
  });

  it('o Éter com Resina acelera no segundo pulso ao se aproximar do polo',()=>{
    const {s,ctx,j,alvo}=cena('eter','resina',8);
    const host=criarInimigo(obter(ctx.conteudo.presets.get('boneco')),'host',4,5,ctx.balance);
    s.entidades.push(host);
    const polo=deixarResiduo(s,j,host,'resina','eter');
    polo.presa=host.id;
    expect(polo.raio).toBe(5.2);
    processarCampos(s,ctx,[]);
    expect(alvo.x).toBe(7);
    s.tick+=18;
    processarCampos(s,ctx,[]);
    expect(alvo.x).toBe(5);
  });

  it('beber o núcleo exige caminhar para puxar, sem criar uma cadeia de implosões',()=>{
    const {s,ctx,j,alvo}=cena('resina','eter',6);
    beber(s,ctx,j,'resina','eter',[]);
    s.tick+=12;
    processarCorpo(s,ctx,[]);
    expect(alvo.x).toBe(6);
    j.x=j.px=4;
    s.tick+=12;
    processarCorpo(s,ctx,[]);
    expect(alvo.x).toBe(5);
    expect(s.residuos).toHaveLength(1);
    expect(s.residuos?.[0]?.a).toBe('resina');
    expect(s.residuos?.[0]?.b).toBeUndefined();
  });

  it('o Verniz prende apenas uma vez e a lentidão da poça não congela por acúmulo',()=>{
    const {s,ctx,j,alvo}=cena('resina','oleo',6);
    const r=deixarResiduo(s,j,alvo,'resina','oleo');
    r.endureceEm=s.tick;
    processarCampos(s,ctx,[]);
    const fim=obter(alvo.efeitos.find(f=>f.tipo==='sem_movimento')).ateTick;
    for(let i=0;i<10;i++) {
      s.tick+=18;
      processarCampos(s,ctx,[]);
      expect(alvo.efeitos.some(f=>f.tipo==='congelado'||f.tipo==='sem_movimento' && f.ateTick>fim)).toBe(false);
    }
    expect(fim).toBeLessThan(s.tick);
    expect(alvo.efeitos.some(f=>f.tipo==='atolado' && f.ateTick>s.tick)).toBe(true);
  });
});
