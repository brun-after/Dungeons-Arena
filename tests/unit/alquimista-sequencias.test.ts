import { describe, expect, it } from 'vitest';
import { criarBomba, processarBombas } from '../../src/combat/alquimista/bombas';
import { deixarResiduo, processarCampos } from '../../src/combat/alquimista/campos';
import { movimentoRetorta, pedirFormula } from '../../src/combat/alquimista/comandos';
import { FORMULAS, idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import { processarAcoes } from '../../src/combat/acao';
import { criarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function exigir<T>(v: T | undefined | null): T {
  if (!v) throw Error('Fixture ausente');
  return v;
}

function arena(a: Formula, b: Formula) {
  const s = criarEstado({ semente: 33, faseId: 'teste' });
  const j = comKit(criarJogador(exigir(CONTEUDO.classes.get('alquimista')), 'j', 2, 5, ctx.balance), [idFormula(a), idFormula(b)]);
  const o = criarInimigo(exigir(CONTEUDO.presets.get('boneco')), 'presa', 5, 5, ctx.balance);
  o.hp = o.hpMax = 10000;
  j.mana = j.manaMax = 10000;
  s.entidades.push(j,o);
  // Começamos no último passo de voo, já fora da janela de saída da mão.
  s.tick = ticksDe(500);
  const bomba = (f: Formula, segunda?: Formula) => {
    const carga = exigir(criarBomba(s,ctx,j,f,segunda,o));
    carga.desdeTick = s.tick - ticksDe(500);
    carga.x = o.x - 0.2;
    carga.y = o.y;
    carga.vx = 0.2;
    carga.vy = 0;
    carga.chegada = s.tick + 1;
    return carga;
  };
  const passo = () => { s.tick++; processarBombas(s,ctx,[]); };
  const detonar = () => {
    expect(movimentoRetorta(s,ctx,j,2,[])).toBe(true);
    passo();
  };
  const seq = () => {
    const carga = bomba(a,b);
    carga.sequencia = true;
    passo();
    expect(s.bombas).toEqual([carga]);
    expect(carga).toMatchObject({a,b,sequencia:true});
    detonar();
    return carga;
  };
  return { s, j, o, bomba, passo, detonar, seq };
}

describe('Fórmulas em sequência e Decantação', () => {
  it('Resina e Éter formam Núcleo Gravitacional somente em contato com a matéria do lançador', () => {
    const {s,j,o,bomba,passo,detonar} = arena('resina','eter');
    bomba('resina');
    passo();
    bomba('eter').combo = 'nucleo_gravitacional';
    passo();
    expect(s.bombas).toHaveLength(2);
    expect(s.residuos?.some(r=>r.b)).toBeFalsy();
    detonar();
    expect(s.residuos?.find(r => r.combo === 'nucleo_gravitacional')).toMatchObject({a:'resina',b:'eter',presa:o.id,donoId:j.id});
    const outro = arena('resina','eter');
    deixarResiduo(outro.s,outro.o,outro.o,'resina');
    outro.bomba('eter').combo = 'nucleo_gravitacional';
    outro.passo();
    outro.detonar();
    expect(outro.s.residuos?.some(r=>r.b)).toBe(false);
  });

  it('Éter e Resina ligam os corpos da Massa Compacta à criatura que se mover', () => {
    const {s,o,seq} = arena('eter','resina');
    const outra = criarInimigo(exigir(CONTEUDO.presets.get('boneco')),'segundo',4,6,ctx.balance);
    s.entidades.push(outra);
    seq();
    const r = exigir(s.residuos?.find(g=>g.combo === 'massa_compacta'));
    expect(r.corpos).toContain(outra.id);
    o.x = o.px = 7;
    processarCampos(s,ctx,[]);
    expect(r.x).toBe(7);
    expect(outra.x).toBeGreaterThan(4);
  });

  it('Barril Vivo gruda no contato entre as duas fórmulas puras e aguarda a detonação', () => {
    const {s,o,bomba,passo,detonar} = arena('resina','fulminato');
    bomba('resina');
    passo();
    const b = bomba('fulminato');
    b.combo = 'barril_vivo';
    passo();
    expect(b.presa).toBe(o.id);
    expect(s.bombas).toHaveLength(2);
    detonar();
    expect(s.bombas).toBeUndefined();
  });

  it('a Decantação separa os reagentes de Barril Vivo e Chuva de Piche apenas ao detonar', () => {
    const {s,seq} = arena('resina','fulminato');
    expect(seq().combo).toBe('barril_vivo');
    expect(s.bombas).toBeUndefined();
    const outra = arena('fulminato','resina');
    outra.seq();
    expect(outra.s.residuos?.find(r=>r.combo === 'chuva_de_piche')).toMatchObject({raio:3,a:'fulminato',b:'resina'});
  });

  it('Estilhaço de Retorno usa a direção registrada do Mercúrio', () => {
    const {s,j,o,bomba,passo,detonar} = arena('mercurio','cristal');
    const r = deixarResiduo(s,j,o,'mercurio');
    r.rumoX = -1; r.rumoY = 0;
    bomba('cristal').combo = 'estilhaco_de_retorno';
    passo();
    expect(s.bombas).toHaveLength(1);
    detonar();
    expect(s.bombas).toHaveLength(8);
    expect(s.bombas?.every(c=>c.fragmento && c.vx<0)).toBe(true);
  });

  it.each([['mercurio','bilhares_de_vidro'], ['oleo','varredura']] as const)('Cristal e %s aproveitam cacos sem multiplicá-los', (f,id) => {
    const {s,seq} = arena('cristal',f);
    expect(seq().combo).toBe(id);
    const cacos = s.bombas?.filter(o=>o.fragmento);
    expect(cacos).toHaveLength(8);
    expect(cacos?.every(o=>o.b===f && o.ressoou)).toBe(true);
    if (f==='oleo') expect(cacos?.every(o=>o.vx>0)).toBe(true);
  });

  it('Rastro de Caça conduz o Enxofre pelo Óleo', () => {
    const {s,j,bomba,passo} = arena('oleo','enxofre');
    deixarResiduo(s,j,{x:3,y:5},'oleo');
    deixarResiduo(s,j,{x:3,y:6},'oleo');
    const b = bomba('enxofre');
    b.x=3; b.combo='rastro_de_caca_alquimico';
    passo();
    expect(b.vy).toBeGreaterThan(0);
  });

  it('Trilha Marcada segue a direção de fuga da vítima rastreada', () => {
    const {s,o,seq} = arena('enxofre','oleo');
    o.rumoX = 1000;
    seq();
    expect(s.residuos?.some(g=>g.x===7 && g.a==='oleo')).toBe(true);
  });

  it('Órbita de Prata contorna o polo e sai pela tangente uma vez', () => {
    const {s,j,o,bomba,passo} = arena('eter','mercurio');
    const r = deixarResiduo(s,j,o,'eter');
    const b = bomba('mercurio');
    b.combo='orbita_de_prata';
    passo();
    expect(b.polo).toBe(r.id);
    for (let i=0;i<24;i++) passo();
    expect(b.polo).toBeUndefined();
    expect(b.manipulada).toBe(true);
    expect(b.vx).toBeGreaterThan(0);
  });

  it('a mistura preparada não relê a assinatura de uma comum nem gera segunda conjuração', () => {
    const {s,j,o} = arena('resina','eter');
    const frasco = idFormula('resina');
    const misturar = idFormula('eter');
    j.ultimaDePapel = {id:'chuva_acida', tick:s.tick, miraX:5, miraY:5, alvos:[o.id], papel:'area', alvoId:o.id, atingidos:1, abateu:false};
    pedirFormula(s,ctx,j,frasco,o.id,[]);
    pedirFormula(s,ctx,j,misturar,o.id,[]);
    expect(j.retorta?.preparo).toEqual({a:'resina',b:'eter'});
    expect(j.acao).toBeNull();
    pedirFormula(s,ctx,j,frasco,o.id,[]);
    s.tick = exigir(j.acao).lancamentoTick;
    processarAcoes(s,ctx,[]);
    expect(s.bombas).toHaveLength(1);
    expect(s.bombas?.[0]?.oficio).toBeUndefined();
    expect(s.bombas?.[0]?.combo).toBeUndefined();
  });
});

describe('Trajetórias de arremessos mistos', () => {
  const pares = FORMULAS.flatMap(a=>FORMULAS.filter(b=>b!==a).map(b=>[a,b] as const));
  it.each(pares)('%s + %s conserva o frasco no contato e só abre com Detonar', (a,b) => {
    const {s,j,o,bomba,passo,detonar} = arena(a,b);
    const antes = o.hp;
    const f = bomba(a,b);
    const tem = (x: Formula) => x===a || x===b;
    if (tem('cristal') && tem('enxofre')) s.entidades.push(criarInimigo(exigir(CONTEUDO.presets.get('boneco')),'outra',7,7,ctx.balance));
    passo();
    expect(s.bombas).toEqual([f]);
    expect(s.residuos?.some(r=>r.b)).toBeFalsy();
    if (!tem('mercurio')) expect(o.hp).toBe(antes);
    if (!tem('cristal')) {
      if (tem('resina') && !tem('eter') && !tem('oleo')) {
        expect(f.presa).toBe(o.id);
        expect(f.ateTick).toBeGreaterThan(s.tick);
        if (tem('fulminato')) expect(o.efeitos.some(ef=>ef.tipo==='queimando')).toBe(true);
      } else if (tem('mercurio')) {
        expect(f.quicou).toBe(1);
        if (tem('fulminato')) expect(o.hp).toBeLessThan(antes);
        if (tem('oleo')) expect(o.x).toBeGreaterThan(5);
      }
    }
    detonar();
    expect(s.bombas ?? []).not.toContain(f);
    if (tem('cristal')) {
      const cacos = exigir(s.bombas);
      expect(cacos).toHaveLength(8);
      expect(cacos.every(c=>c.origem===f.id && c.fragmento && c.a===a && c.b===b)).toBe(true);
      if (tem('fulminato')) expect(new Set(cacos.map(c=>c.ateTick)).size).toBe(8);
      if (tem('enxofre')) expect(new Set(cacos.map(c=>c.alvo)).size).toBe(2);
      if (tem('eter')) {
        for (let t=0; t<26; t++) passo();
        expect(s.residuos?.filter(r=>r.b)).toHaveLength(3);
      }
    } else {
      const campo = exigir(s.residuos?.find(r=>r.a===a && r.b===b));
      expect(campo.donoId).toBe(j.id);
      if (tem('resina') && tem('eter')) expect(campo.presa).toBe(o.id);
      if (tem('resina') && tem('oleo')) expect(campo.endureceEm).toBeGreaterThan(s.tick);
    }
    expect(j.bolsa?.barra.filter(Boolean)).toHaveLength(2);
  });

  it('o Óleo endurecido deixa de arrastar e passa a prender', () => {
    const {s,j,o} = arena('resina','oleo');
    const r = deixarResiduo(s,j,o,'oleo');
    r.endureceEm = s.tick + 8;
    processarCampos(s,ctx,[]);
    expect(o.efeitos.some(f=>f.tipo==='sem_movimento')).toBe(false);
    s.tick += 18;
    processarCampos(s,ctx,[]);
    expect(o.efeitos.some(f=>f.tipo==='sem_movimento')).toBe(true);
  });

  it('o Rastro de Pólvora acende a própria trilha de trás para frente', () => {
    const {s,j,o,bomba,passo,detonar} = arena('fulminato','oleo');
    const b = bomba('fulminato','oleo');
    const de = deixarResiduo(s,j,j,'oleo');
    const ate = deixarResiduo(s,j,o,'oleo');
    de.rastro = ate.rastro = b.id;
    passo();
    expect(ate.acendeEm).toBeUndefined();
    detonar();
    processarCampos(s,ctx,[]);
    expect(ate.inflamou).toBe(true);
    expect(de.inflamou).toBeUndefined();
    s.tick+=4;
    processarCampos(s,ctx,[]);
    expect(de.inflamou).toBe(true);
  });
});

describe('Cristal e tetos da Retorta', () => {
  it.each([['a','a'],['b','a'],['a','b'],['b','b']] as const)('caminho III %s e V %s conserva a matéria do IV', (terceiro,quinto) => {
    const {s,j,bomba,detonar} = arena('cristal','mercurio');
    const h = exigir(j.bolsa?.conhecidas.find(c=>c.id===idFormula('cristal')));
    h.rank = 5;
    h.caminhos = ['formula_inversao_3'+terceiro,'formula_inversao_5'+quinto];
    bomba('cristal','mercurio');
    detonar();
    const cacos = exigir(s.bombas);
    expect(cacos.every(c=>c.herdou)).toBe(true);
    expect(cacos.filter(c=>c.combo==='guarda')).toHaveLength(quinto==='b' ? 2 : 0);
    expect(cacos.filter(c=>c.combo==='convergencia')).toHaveLength(quinto==='a' ? 8 : 0);
    expect(cacos.filter(c=>c.combo!=='guarda').every(c=>c.vx>0)).toBe(terceiro==='a');
  });

  it('o lado livre do II evita cacos apontados contra a primeira parede', () => {
    const {s,j,bomba,detonar} = arena('cristal','mercurio');
    exigir(j.bolsa?.conhecidas.find(c=>c.id===idFormula('cristal'))).rank=2;
    const f = bomba('cristal');
    f.x=1;
    detonar();
    expect(s.bombas?.every(c=>c.vx > -0.001)).toBe(true);
  });

  it('uma segunda divisão lotada vira impacto sem apagar cacos nem criar netos', () => {
    const {s,bomba,passo,detonar} = arena('cristal','oleo');
    const primeira = bomba('cristal');
    bomba('cristal');
    detonar();
    expect(s.bombas).toHaveLength(8);
    for (const b of s.bombas ?? []) expect(b.origem).toBe(primeira.id);
    detonar();
    expect(s.bombas).toHaveLength(4);
    passo();
    expect(s.bombas).toBeUndefined();
  });

  it('a quarta reação só aplica o impacto e a quinta gota substitui apenas a mais antiga', () => {
    const {s,j} = arena('eter','resina');
    for (let x=1;x<=5;x++) {
      deixarResiduo(s,j,{x,y:3},'resina');
      deixarResiduo(s,j,{x,y:3},'resina','eter');
    }
    expect(s.residuos?.filter(r=>r.b).map(r=>r.x)).toEqual([1,2,3]);
    expect(s.residuos?.filter(r=>!r.b).map(r=>r.x)).toEqual([2,3,4,5]);
  });

  it('uma origem reserva no máximo doze detonações, sem atingir a mesma vítima duas vezes', () => {
    const {s,o,bomba,passo} = arena('fulminato','resina');
    const inicial = bomba('fulminato');
    inicial.detonar = true;
    // Cinco minas e oito fragmentos de uma divisão anterior podem entrar na cadeia.
    for (let i=0;i<13;i++) exigir(s.bombas).push({...inicial,id:80+i,fixada:true,detonar:false,mina:i<5,fragmento:i>=5});
    passo();
    const vida = o.hp;
    expect(s.bombas?.filter(c=>c.fila===inicial.id)).toHaveLength(12);
    passo(); passo(); passo();
    expect(s.bombas).toHaveLength(1);
    expect(s.bombas?.[0]?.detonar).toBe(false);
    expect(o.hp).toBe(vida);
  });

  it('o Fulminato de uma mina não detona um frasco de Resina preso ao inimigo', () => {
    const {s,bomba,passo,detonar} = arena('fulminato','resina');
    const resina = bomba('resina');
    passo();
    const mina = bomba('fulminato');
    mina.mina = mina.fixada = true;
    mina.ateTick = s.tick + 1;
    passo();
    passo();
    expect(s.bombas).toEqual([resina]);
    expect(resina.detonar).toBeFalsy();
    detonar();
    expect(s.bombas).toBeUndefined();
  });

  it('detonações diretas de X têm prioridade sobre os retornos da cadeia', () => {
    const {s,bomba,passo,detonar} = arena('fulminato','resina');
    const inicial = bomba('fulminato');
    inicial.detonar = true;
    for (let i=0;i<4;i++) exigir(s.bombas).push({...inicial,id:80+i,fixada:true,detonar:false,fragmento:true});
    passo();
    const direta = bomba('resina');
    detonar();
    expect(s.bombas).not.toContain(direta);
    expect(s.bombas?.[0]?.fila).toBe(inicial.id);
  });
});
