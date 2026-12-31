import { comandoDaFormula, comandoDeMovimento } from '../../src/combat/alquimista/controles';
import { receita } from '../../src/ui/formulas-alquimicas';
import { botaoDaFormula } from '../../src/ui/painel-retorta';
import { reagirAoAcerto } from '../../src/combat/alquimista/corpo';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clonarEstado } from '../../src/core/estado';
import { FORMULAS, idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import { fatorInstabilidade, raioDeRuptura } from '../../src/combat/alquimista/alcance';
import { criarBomba, interagirComBomba, manipular, processarBombas } from '../../src/combat/alquimista/bombas';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { erguer } from '../../src/combat/necromancia';
import { processarRiosDePrata } from '../../src/combat/movimento-alquimista';
import { pedraDe } from '../../src/render/circulos-alquimicos';
import type { Celula, Comando } from '../../src/core/comandos';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import type { Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { criarAlvoDeSuporte, dentroDoAlcance } from '../../src/ui/alvo-suporte';
import { ptBR } from '../../src/i18n/pt-BR';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | undefined, nome: string): T {
  if (v === undefined) throw new Error(`${nome} ausente`);
  return v;
}

/** O Alquimista em (2,5) e bonecos (sem IA) nas células pedidas. */
function arena(bonecos: Celula[] = [{ x: 6, y: 5 }], kit: readonly string[] = [idFormula('resina'),idFormula('eter')]) {
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = obter(CONTEUDO.classes.get('alquimista'), 'alquimista');
  const boneco = obter(CONTEUDO.presets.get('boneco'), 'boneco');
  estado.entidades.push(comKit(criarJogador(classe, 'j', 2, 5, ctx.balance), kit));
  bonecos.forEach((c, i) => {
    const b = criarInimigo(boneco, `b${String(i)}`, c.x, c.y, ctx.balance);
    b.hpMax = 5000;
    b.hp = 5000;
    estado.entidades.push(b);
  });
  const eventos: EventoSimulacao[] = [];
  const ent = (id: string): Entidade => obter(buscarEntidade(estado, id), id);
  const tick = (cmds: Comando[] = []) => {
    simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS);
  };
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((e): e is Extract<EventoSimulacao, { t: T }> => e.t === t);
  return { estado, eventos, ent, tick, ticks, de };
}

function usar(f: Formula, x=6, y=5): Comando { return { t:'usarHabilidade', id:idFormula(f), alvo:{ x,y } }; }
function movimento(botao:number):Comando { return {t:'movimentoClasse', botao}; }
describe('Manopla do Alquimista',()=>{
  afterEach(()=>{ vi.unstubAllGlobals(); });
  it.each(['resina','eter'] as const)('os dois botões confirmam a mistura e aceitam controle imediato por %s', botao=>{
    const a=arena([]), j=a.ent('j');
    a.tick([usar('resina')]);
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('lancar');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('misturar');
    expect(comandoDeMovimento(a.estado,j,1)).toBe('Beber');
    a.tick([usar('eter')]);
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('lancar');
    a.tick([usar(botao,7,5),usar(botao,7,5)]);
    expect(comandoDeMovimento(a.estado,j,1)).toBeUndefined();
    expect(comandoDeMovimento(a.estado,j,2)).toBe('Detonar');
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('atrair');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('repelir');
    expect(a.de('acaoIniciada').filter(x=>x.atorId===j.id)).toHaveLength(1);
    for(let i=0;i<30 && !a.estado.bombas?.length;i++) a.tick();
    expect(a.estado.bombas?.[0]).toMatchObject({a:'resina',b:'eter',controle:botao==='eter'?'repelir':'atrair'});
  });
  it('a explosão da mistura recebe o bônus uma vez e multiplica pela instabilidade', () => {
    const impacto = (mistura: boolean, cargas: number) => {
      const { estado, ent, eventos } = arena();
      const alvo = ent('b0');
      const b = obter(criarBomba(estado, ctx, ent('j'), 'resina', mistura ? 'eter' : undefined, alvo), 'bomba');
      Object.assign(b, { x: alvo.x, y: alvo.y, instabilidade: cargas, detonar: true, vx: 0, vy: 0 });
      b.fonte.d20Minimo = 20;
      b.fonte.bonusAtributo = 100;
      processarBombas(estado, ctx, eventos);
      return alvo.hpMax - alvo.hp;
    };
    const simples = impacto(false, 0);
    expect(simples).toBeGreaterThan(0);
    expect(impacto(true, 0) / simples).toBeCloseTo(1.56 * 1.2, 1);
    expect(impacto(true, 3) / impacto(true, 0)).toBeCloseTo(1.3, 1);
  });

  it('a instabilidade exige deslocamento, conta uma vez por gesto e limita dano e área a +30%', () => {
    const { estado, ent, eventos } = arena([]);
    const j = ent('j');
    const b = obter(criarBomba(estado, ctx, j, 'resina', 'eter', { x: 6, y: 5 }), 'mistura');
    const raio = raioDeRuptura(b);
    const avancar = () => { estado.tick++; processarBombas(estado, ctx, eventos); };
    manipular(estado, j, true);
    avancar();
    expect(b.instabilidade).toBeUndefined();
    for (const [i, puxar] of [false, true, false, true].entries()) {
      manipular(estado, j, puxar);
      avancar();
      avancar();
      const fator = 1 + Math.min(3, i + 1) / 10;
      expect(fatorInstabilidade(b)).toBeCloseTo(fator);
      expect((raioDeRuptura(b) / raio) ** 2).toBeCloseTo(fator);
    }
  });

  it('X antecipa o fechamento do Núcleo e só volta a saltar depois da implosão',()=>{
    const a=arena(), j=a.ent('j');
    a.tick([usar('eter'),usar('resina'),usar('eter')]);
    a.ticks(60);
    expect(comandoDeMovimento(a.estado,j,2)).toBe('Detonar');
    a.tick([movimento(2)]);
    expect(comandoDeMovimento(a.estado,j,2)).toBe('Implodir');
    expect(j.retorta?.reacao).toBeUndefined();
    const antes = a.ent('b0').hp;
    a.tick([movimento(2)]);
    expect(a.ent('b0').hp).toBeLessThan(antes);
    expect(a.de('movimentoClasse')).toHaveLength(0);
    expect(comandoDeMovimento(a.estado,j,2)).toBeUndefined();
  });
  it('uma bomba aderida aceita X e preserva a outra fórmula preparada',()=>{
    const a=arena(), j=a.ent('j');
    a.tick([usar('resina'),usar('resina')]); a.ticks(52);
    expect(a.estado.bombas?.[0]?.presa).toBe('b0');
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('atrair');
    a.tick([usar('eter'),movimento(2)]);
    expect(j.retorta?.preparo).toEqual({a:'eter'});
    expect(comandoDeMovimento(a.estado,j,1)).toBe('Beber');
    expect(comandoDeMovimento(a.estado,j,2)).toBeUndefined();
  });
  it('a mira de toque ignora o último cursor, troca aliado por inimigo e deixa marcar o chão',()=>{
    vi.stubGlobal('addEventListener',vi.fn());
    const a=arena(), j=a.ent('j');
    const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe=j.equipe;
    a.estado.entidades.push(g);
    const m=criarAlvoDeSuporte({ctx,estado:()=>a.estado,jogador:()=>j,toque:true,cursor:()=>({x:3,y:4}),aoEscolher:()=>{}});
    const id=idFormula('eter');
    expect(m.mirarChao({x:3,y:2})).toBe(false);
    a.tick([usar('resina'),usar('eter')]);
    expect(m.tocar({x:4,y:5})).toBe(true);
    expect(m.alvoPara(id)).toBe(g.id);
    m.esquecer();
    expect(m.alvoPara(id)).toEqual({x:6,y:5});
    expect(m.mirarChao({x:4,y:3})).toBe(true);
    expect(m.alvoPara(id)).toEqual({x:4,y:3});
    expect(m.alvoPara(idFormula('resina'))).toEqual({x:4,y:3});
  });
  it('a mistura debita e registra a mana das duas fórmulas em um só evento',()=>{
    const a=arena(), j=a.ent('j'), mana=j.mana;
    a.tick([usar('resina'),usar('eter'),usar('eter')]);
    const eventos=a.de('acaoIniciada').filter(e=>e.atorId===j.id);
    expect(eventos).toHaveLength(1);
    expect(eventos[0]?.custoMana).toBe(63); // (40 + 30) com 10% de desconto da afinidade mágica.
    expect(mana-j.mana).toBe(eventos[0]?.custoMana);
    const b=arena(), semMana=b.ent('j');
    semMana.mana=50;
    b.tick([usar('eter'),usar('resina'),movimento(1)]);
    expect(b.de('acaoRecusada').at(-1)?.motivo).toBe('recurso');
    expect(semMana.mana).toBe(50);
    expect(semMana.retorta?.preparo).toEqual({a:'eter',b:'resina'});
    expect(b.estado.recargas).toEqual({});
  });
  it('preparar não gasta recurso e a confirmação arremessa uma vez',()=>{
    const a=arena(), j=a.ent('j'), mana=j.mana;
    a.tick([usar('resina')]);
    expect(j.mana).toBe(mana);
    expect(j.retorta?.preparo?.a).toBe('resina');
    expect(a.estado.recargas).toEqual({});
    a.tick([usar('resina')]); a.ticks(40);
    expect(j.mana).toBeLessThan(mana);
    expect(j.retorta?.preparo).toBeUndefined();
    expect(a.estado.bombas?.[0]?.presa).toBe('b0');
    expect(a.estado.circulos).toBeUndefined();
  });
  it('cancelar descarta o preparo e V bebe durante a recarga do deslizamento',()=>{
    const a=arena(), j=a.ent('j');
    a.tick([usar('resina'),movimento(0)]);
    expect(j.retorta?.preparo).toBeUndefined();
    a.ticks(60);
    j.movimentoClasse={ativo:'caminho_de_prata',cargas:{caminho_de_prata:[a.estado.tick+300]}};
    a.tick([usar('resina'),usar('eter'),movimento(1)]); a.ticks(28);
    expect(j.retorta?.mutacoes?.[0]).toMatchObject({a:'resina',b:'eter'});
    expect(a.estado.bombas).toBeUndefined();
  });
  it('beber as duas fórmulas em ações separadas acumula curas mesmo trocando a mutação',()=>{
    const a=arena([]), j=a.ent('j');
    j.hp=10;
    j.hpMax=1000;
    a.tick([usar('resina'),movimento(1)]);
    a.ticks(80);
    a.tick([usar('eter'),movimento(1)]);
    a.ticks(45);
    expect(j.retorta?.mutacoes?.map(m=>m.a)).toEqual(['eter']);
    expect(j.retorta?.curas?.map(c=>c.a)).toEqual(['resina','eter']);
    a.ticks(380);
    const curas=a.de('efeitoResultado').filter(e=>e.alvoId==='j' && e.cura>0);
    for (const f of ['resina','eter'] as const) expect(curas.filter(c=>c.habilidadeId===idFormula(f))).toHaveLength(6);
    expect(j.retorta?.curas).toBeUndefined();
  });
  it('um aliado selecionado recebe o imbuimento e cruzar a linha de fogo não o aplica',()=>{
    const a=arena(), j=a.ent('j');
    const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe=j.equipe; a.estado.entidades.push(g);
    a.tick([usar('eter'),usar('eter')]); a.ticks(35);
    expect(g.retorta?.imbuida).toBeUndefined();
    expect(a.estado.bombas?.some(b=>b.presa===g.id)).toBeFalsy();
    a.tick([usar('resina'),{t:'usarHabilidade',id:idFormula('resina'),alvo:g.id}]); a.ticks(25);
    expect(g.retorta?.imbuida).toMatchObject({a:'resina',donoId:'j',cargas:5});
    expect(j.retorta?.imbuida).toBeUndefined();
  });
  it('no PvP só recolhe a Resina o jogador protegido pelo grupo, mesmo sem selecionar',()=>{
    const { estado, ent, eventos } = arena([]);
    const pvp = { ...ctx, modo: { ...ctx.modo, fogoAmigo: true } };
    const j = ent('j');
    const g = criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe = j.equipe;
    estado.entidades.push(g);
    const b = obter(criarBomba(estado,pvp,j,'resina',undefined,g),'resina');
    Object.assign(b, { fixada:true, x:g.x, y:g.y, vx:0, vy:0 });
    processarBombas(estado,pvp,eventos);
    expect(b.transportada).toBeUndefined();
    expect(g.retorta?.imbuida).toBeUndefined();
    j.grupo = g.grupo = 'dupla';
    processarBombas(estado,pvp,eventos);
    expect(b).toMatchObject({ transportada:true, presa:g.id });
    g.grupo = null;
    processarBombas(estado,pvp,eventos);
    expect(b.transportada).toBeUndefined();
    expect(b.pousada).toBe(true);
  });
  it('o Posto prioriza o servo com carga entre vários, tanto ao enviar como ao voltar com a bomba',()=>{
    const { estado, ent, eventos } = arena([]);
    const pvp = { ...ctx, modo: { ...ctx.modo, fogoAmigo: true } };
    const j = ent('j');
    const n = criarJogador(obter(CONTEUDO.classes.get('necromante'),'classe'),'n',5,5,ctx.balance);
    n.equipe = j.equipe;
    n.grupo = j.grupo = 'dupla';
    estado.entidades.push(n);
    expect(erguer(estado,pvp,n,'servo',null,eventos)).toBe(true);
    const primeiro = obter(estado.entidades.at(-1),'primeiro servo');
    expect(erguer(estado,pvp,n,'servo',null,eventos)).toBe(true);
    const segundo = obter(estado.entidades.at(-1),'segundo servo');
    segundo.hp = 1;
    const b = obter(criarBomba(estado,pvp,j,'eter',undefined,segundo),'éter');
    Object.assign(b, { pousada:true, x:segundo.x, y:segundo.y, vx:0, vy:0 });
    processarBombas(estado,pvp,eventos);
    expect(b).toMatchObject({ transportada:true, presa:segundo.id, aliadoXp:n.id });
    const destino = { x:9, y:4 };
    const origem = { x:n.x, y:n.y };
    const posto = () => {
      usarMovimento(estado,pvp,n,eventos,undefined,undefined,destino,1);
      processarBombas(estado,pvp,eventos);
    };
    posto();
    expect(primeiro.invocacao?.posto).toBeUndefined();
    expect(segundo.invocacao?.posto).toBeUndefined();
    expect(estado.entidades.at(-1)?.invocacao).toMatchObject({ copiaPostoDe: segundo.id, posto: destino });
    expect(b).toMatchObject(destino);
    posto();
    expect(n).toMatchObject(destino);
    expect(b).toMatchObject({ ...origem, pousada:true });
    expect(b.presa).toBeUndefined();
    b.detonar = true;
    processarBombas(estado,pvp,eventos);
    expect(segundo.hp).toBe(1);
    expect(estado.bombas).toBeUndefined();
  });
  it('entrega a Resina por célula mesmo quando o lançamento rompe a pressão da Manopla', () => {
    const a = arena([]), j = a.ent('j');
    const aliado = criarJogador(obter(CONTEUDO.classes.get('guerreiro'), 'classe'), 'aliado', 4, 5, ctx.balance);
    aliado.equipe = j.equipe;
    a.estado.entidades.push(aliado);
    j.retorta = { pressao: 99 };
    a.tick([usar('resina'), usar('resina', 4, 5)]);
    a.ticks(32);
    expect(a.estado.bombas?.[0]).toMatchObject({ presa: aliado.id, transportada: true });
    expect(j.retorta.pressao).toBe(0);
    expect(j.retorta.rupturaAte).toBeGreaterThan(a.estado.tick);
  });

  it('após seis segundos a bomba cai do aliado e espera X para ferir o inimigo no destino',()=>{
    const a=arena([{x:4,y:4},{x:9,y:5}]), j=a.ent('j');
    const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe=j.equipe; a.estado.entidades.push(g);
    const vida=g.hp;
    a.tick([usar('resina'),{t:'usarHabilidade',id:idFormula('resina'),alvo:g.id}]);
    expect(comandoDeMovimento(a.estado,j,2)).toBe('Detonar');
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('recarga');
    a.ticks(ticksDe(3000));
    const carga=obter(a.estado.bombas?.[0],'carga no aliado');
    expect(carga).toMatchObject({presa:g.id,x:g.x,y:g.y});
    expect(carga.ateTick-carga.desdeTick).toBe(ticksDe(6000));
    g.x=7;
    a.tick();
    expect(carga.x).toBe(7);
    a.ticks(carga.ateTick-a.estado.tick);
    expect(a.estado.bombas).toHaveLength(1);
    expect(a.ent('b1').hp).toBe(5000);
    g.x=8;
    a.tick();
    expect(carga.transportada).toBeUndefined();
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('atrair');
    expect(a.ent('b1').hp).toBe(5000);
    a.tick([movimento(2)]);
    expect(a.estado.bombas).toBeUndefined();
    expect(a.ent('b0').hp).toBe(5000);
    expect(a.ent('b1').hp).toBeLessThan(5000);
    expect(g.hp).toBe(vida);
    expect(g.retorta?.imbuida?.cargas).toBe(5);
  });
  it('tiro e explosão próximos preservam a carga e a saída do aliado a deixa no último local',()=>{
    const a=arena([{x:9,y:5}],[idFormula('eter'),idFormula('fulminato')]), j=a.ent('j');
    const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe=j.equipe; a.estado.entidades.push(g);
    a.tick([usar('eter'),{t:'usarHabilidade',id:idFormula('eter'),alvo:g.id}]);
    a.ticks(40);
    const carga=obter(a.estado.bombas?.[0],'carga no aliado');
    interagirComBomba(a.estado,ctx,{x:g.x,y:g.y,dirX:1,dirY:0,donoId:j.id,habilidadeId:idFormula('eter')});
    const outra=obter(criarBomba(a.estado,ctx,j,'fulminato',undefined,g),'fulminato');
    outra.x=g.x; outra.y=g.y; outra.detonar=true;
    a.tick();
    expect(carga.detonar).toBeFalsy();
    g.x=8;
    a.tick();
    expect(a.estado.bombas).toEqual([carga]);
    a.estado.entidades.splice(a.estado.entidades.indexOf(g),1);
    a.tick();
    expect(a.estado.bombas).toEqual([carga]);
    expect(carga).toMatchObject({x:8,y:5,pousada:true});
    expect(a.ent('b0').hp).toBe(5000);
    a.tick([movimento(2)]);
    expect(a.estado.bombas).toBeUndefined();
    expect(a.ent('b0').hp).toBeLessThan(5000);
  });
  it('X detona a mistura no aliado em movimento sem arremessá-lo com a Resina e o Mercúrio',()=>{
    const a=arena([{x:9,y:5}],[idFormula('resina'),idFormula('mercurio')]);
    const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    g.equipe=a.ent('j').equipe; a.estado.entidades.push(g);
    a.tick([usar('resina'),usar('mercurio'),{t:'usarHabilidade',id:idFormula('mercurio'),alvo:g.id}]);
    a.ticks(40);
    g.x=6;
    a.tick();
    expect(g.x).toBe(6);
    expect(a.estado.bombas?.[0]).toMatchObject({a:'resina',b:'mercurio',presa:g.id,x:6});
    g.x=8;
    a.tick([movimento(2)]);
    expect(a.estado.bombas).toBeUndefined();
    expect(a.ent('b0').hp).toBeLessThan(5000);
    expect(a.de('movimentoClasse')).toHaveLength(0);
  });
  it('X abre os fragmentos, 1 atrai, 2 repele e o X seguinte limpa as cargas',()=>{
    const a=arena([], [idFormula('cristal'),idFormula('mercurio')]);
    a.tick([usar('cristal'),usar('mercurio'),usar('cristal')]);
    for(let i=0; i<32 && !a.estado.bombas?.length;i++) a.tick();
    a.ticks(6); a.tick([movimento(2)]);
    expect(a.estado.bombas).toHaveLength(8);
    expect(a.estado.bombas?.every(b=>b.fragmento)).toBe(true);
    a.tick([usar('cristal')]); expect(a.estado.bombas?.[0]?.vx).toBeLessThan(0);
    a.tick([usar('mercurio')]); expect(a.estado.bombas?.[0]?.vx).toBeGreaterThan(0);
    a.tick([movimento(2)]); a.ticks(4);
    expect(a.estado.bombas?.length??0).toBe(0);
  });
  it('clona por valor as cargas e o preparo iniciado abaixo do limite',()=>{
    const a=arena([]), j=a.ent('j');
    for(let i=0;i<3;i++) criarBomba(a.estado,ctx,j,'oleo',undefined,{x:6,y:5});
    a.tick([usar('resina')]);
    const copia=clonarEstado(a.estado);
    expect(copia.bombas).toEqual(a.estado.bombas);
    expect(copia.bombas?.[0]).not.toBe(a.estado.bombas?.[0]);
    expect(copia.entidades[0]?.retorta?.preparo).toEqual({a:'resina'});
    expect(copia.entidades[0]?.retorta?.preparo).not.toBe(j.retorta?.preparo);
  });
  it('no limite, 1 atrai e 2 repele sem custo mesmo com ambas as fórmulas prontas, até X liberar espaço',()=>{
    const a=arena([]), j=a.ent('j');
    for(let i=0;i<9;i++) criarBomba(a.estado,ctx,j,'eter',undefined,{x:6,y:5});
    a.ticks(45);
    expect(a.estado.bombas).toHaveLength(4);
    const um=botaoDaFormula(a.estado,ctx,j,'resina');
    const dois=botaoDaFormula(a.estado,ctx,j,'eter');
    expect(um).toMatchObject({legenda:'Atrair',tempo:'',mana:0,semMana:false,recarga:0});
    expect(dois).toMatchObject({legenda:'Repelir',tempo:'',mana:0,semMana:false,recarga:0});
    expect(um.dica).toContain('Limite');
    expect(dois.dica).not.toContain('0s');
    const mana=j.mana;
    a.tick([usar('resina')]);
    expect(a.estado.bombas?.every(b=>b.vx<0)).toBe(true);
    a.tick([usar('eter')]);
    expect(a.estado.bombas?.every(b=>b.vx>0)).toBe(true);
    expect(j.retorta?.preparo).toBeUndefined();
    expect(j.retorta?.pressao).toBe(0);
    expect(j.mana).toBe(mana);
    expect(a.estado.recargas).toEqual({});
    expect(a.de('acaoIniciada')).toHaveLength(0);
    expect(a.de('acaoRecusada')).toHaveLength(0);
    a.tick([movimento(2)]);
    expect(a.estado.bombas).toBeUndefined();
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('preparar');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('preparar');
  });
  it('a última vaga já permite repelir durante o gesto de lançamento e X mantém a recarga real',()=>{
    const a=arena([]), j=a.ent('j');
    for(let i=0;i<3;i++) criarBomba(a.estado,ctx,j,'eter',undefined,{x:6,y:5});
    a.tick([usar('resina'),usar('resina')]);
    expect(a.estado.bombas).toHaveLength(3);
    expect(botaoDaFormula(a.estado,ctx,j,'resina').tempo).toMatch(/^[1-9]\d*s$/);
    expect(botaoDaFormula(a.estado,ctx,j,'eter')).toMatchObject({legenda:'Repelir',tempo:''});
    a.tick([usar('eter')]);
    expect(j.acao?.uso?.comando).toBe('repelir');
    for(let i=0;i<30 && a.estado.bombas?.length===3;i++) a.tick();
    expect(a.estado.bombas).toHaveLength(4);
    expect(a.estado.bombas?.[3]?.controle).toBe('repelir');
    a.ticks(10);
    a.tick([movimento(2)]);
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('recarga');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('preparar');
  });
  it('trocar de Retorta preserva a vaga do sexto arremesso já confirmado',()=>{
    const a=arena([]), j=a.ent('j');
    if (!j.bolsa) throw Error('Bolsa ausente');
    j.bolsa.equipamento.arma_secundaria = { itemId:'retorta_multiplicacao', invId:'retorta', qtd:1, ref:null };
    for(let i=0;i<5;i++) criarBomba(a.estado,ctx,j,'eter',undefined,{x:6,y:5});
    a.tick([usar('resina'),usar('resina')]);
    expect(j.acao?.uso?.limiteBombas).toBe(6);
    j.bolsa.equipamento.arma_secundaria = null;
    a.ticks(30);
    expect(a.estado.bombas).toHaveLength(6);
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('repelir');
    expect(criarBomba(a.estado,ctx,j,'eter',undefined,{x:6,y:5})).toBeUndefined();
  });
  it('no limite só com cargas em órbita ou no aliado, orienta a detonar e não abre preparo',()=>{
    const a=arena([]), j=a.ent('j');
    const aliado=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'classe'),'aliado',4,5,ctx.balance);
    aliado.equipe=j.equipe;
    a.estado.entidades.push(aliado);
    for(let i=0;i<4;i++) {
      const b=obter(criarBomba(a.estado,ctx,j,'eter',undefined,aliado),'bomba');
      if(i===0) { b.presa=aliado.id; b.transportada=true; }
      else b.captura=42;
    }
    expect(botaoDaFormula(a.estado,ctx,j,'resina').dica).toContain('Use Detonar');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('aguardar');
    a.tick([usar('resina'),usar('eter'),usar('resina')]);
    expect(j.retorta?.preparo).toBeUndefined();
    expect(a.estado.bombas?.every(b=>!b.controle)).toBe(true);
    expect(a.de('acaoRecusada')).toHaveLength(0);
    expect(comandoDeMovimento(a.estado,j,2)).toBe('Detonar');
  });
  it('cacos e bombas de outro dono não ocupam vagas',()=>{
    const a=arena([]), j=a.ent('j');
    const outro=criarJogador(obter(CONTEUDO.classes.get('alquimista'),'classe'),'outro',4,5,ctx.balance);
    a.estado.entidades.push(outro);
    for(let i=0;i<3;i++) criarBomba(a.estado,ctx,j,'eter',undefined,{x:6,y:5});
    const caco=obter(criarBomba(a.estado,ctx,j,'cristal',undefined,{x:6,y:5}),'caco');
    caco.fragmento=true;
    criarBomba(a.estado,ctx,outro,'eter',undefined,{x:6,y:5});
    expect(a.estado.bombas).toHaveLength(5);
    expect(comandoDaFormula(a.estado,ctx,j,'resina')).toBe('preparar');
    expect(comandoDaFormula(a.estado,ctx,j,'eter')).toBe('preparar');
  });
  for(const [i,f] of FORMULAS.entries()) for(const g of FORMULAS.slice(i+1)){
    it('mistura '+f+' com '+g+' nos dois sentidos sem círculos ou laço infinito',()=>{
      for(const [a,b] of [[f,g],[g,f]] as const){
        const z=arena(undefined,[idFormula(f),idFormula(g)]);
        z.tick([usar(a),usar(b),usar(b)]);
        expect(z.ent('j').retorta?.preparo).toBeUndefined();
        z.ticks(22);
        expect(z.ent('j').retorta?.pressao).toBeGreaterThan(0);
        expect(z.estado.circulos).toBeUndefined();
        z.ticks(680);
        expect(z.estado.bombas).toHaveLength(1);
        z.tick([movimento(2)]);
        if (z.estado.bombas?.length) {
          expect(z.estado.bombas.every(c=>c.fragmento)).toBe(true);
          z.tick([movimento(2)]);
          z.ticks(4);
        }
        expect(z.estado.bombas?.length??0).toBe(0);
        expect(z.estado.entidades.every(p=>Number.isFinite(p.hp+p.x+p.y))).toBe(true);
      }
    });
  }
  for (const [i,a] of FORMULAS.entries()) for (const b of [undefined,...FORMULAS.slice(i+1)]) {
    const dose = { a, ...(b && { b }) };
    const nome = receita(dose).nome;
    it(nome+' funciona no corpo e no ataque de outra classe',()=>{
      const kit=[idFormula(a),idFormula(b ?? (a==='eter'?'resina':'eter'))];
      const z=arena([{x:6,y:5},{x:7,y:6}],kit);
      const u=arena([{x:6,y:5},{x:7,y:6}],kit);
      const g=criarJogador(obter(CONTEUDO.classes.get('guerreiro'),'guerreiro'),'amigo',4,5,ctx.balance);
      g.equipe=u.ent('j').equipe; u.estado.entidades.push(g);
      vi.stubGlobal('addEventListener',vi.fn());
      const escolha=criarAlvoDeSuporte({ctx,estado:()=>u.estado,jogador:()=>u.ent('j'),cursor:()=>({x:6,y:5}),aoEscolher:()=>{}});
      expect(escolha.alvoPara(idFormula(a))).toEqual({x:6,y:5});
      expect(escolha.tocar({x:4,y:5})).toBe(true);
      expect(escolha.alvoPara(idFormula(a))).toBe(g.id);
      const preparo=b ? [usar(a),usar(b)] : [usar(a)];
      z.ent('j').hp = 10;
      z.tick([...preparo,movimento(1)]); z.ticks(24);
      expect(z.ent('j').retorta?.mutacoes?.[0]).toMatchObject(dose);
      u.tick([...preparo,{t:'usarHabilidade',id:idFormula(a),alvo:g.id}]); u.ticks(24);
      expect(g.retorta?.imbuida).toMatchObject({...dose,cargas:5});
      expect(u.estado.bombas?.[0]).toMatchObject({...dose,presa:g.id,x:g.x,y:g.y});
      const hab=obter(CONTEUDO.habilidades.get(idFormula(a)),'habilidade');
      for(const id of [210,211,210,211]) reagirAoAcerto(u.estado,ctx,g,u.ent('b0'),hab,id,u.eventos);
      expect(g.retorta?.imbuida?.cargas).toBe(3);
      expect(u.estado.entidades.every(p=>Number.isFinite(p.hp+p.x+p.y))).toBe(true);
      z.ticks(380);
      expect(z.ent('j').retorta?.mutacoes).toHaveLength(0);
      expect(z.de('efeitoResultado').some(e=>e.alvoId==='j' && e.habilidadeId===idFormula(a) && e.cura>0)).toBe(true);
    });
  }
  it('a mira do cursor é puxada para dentro do alcance', () => {
    expect(dentroDoAlcance({ x: 2, y: 5 }, { x: 20, y: 5 }, 6)).toEqual({ x: 8, y: 5 });
    expect(dentroDoAlcance({ x: 2, y: 5 }, { x: 4, y: 6 }, 6)).toEqual({ x: 4, y: 6 });
  });

  it('toda melhoria de estilo do Alquimista tem o texto da ficha', () => {
    const chaves = (CONTEUDO.estilos.get('alquimista') ?? []).flatMap((e) => e.melhorias.map((m) => m.chave));
    expect(chaves.length).toBeGreaterThan(5);
    const dicionario: Readonly<Record<string, string>> = ptBR;
    for (const c of chaves) expect(dicionario[`marco.${c}`], c).toBeTypeOf('string');
  });

  it('o rio do Caminho de Prata acelera os aliados em cima dele, atola os hostis e seca no fim', () => {
    const a = arena([{ x: 7, y: 5 }]);
    const classe = obter(CONTEUDO.classes.get('guerreiro'), 'guerreiro');
    const aliado = criarJogador(classe, 'g', 5, 5, ctx.balance);
    aliado.equipe = a.ent('j').equipe;
    a.estado.entidades.push(aliado);
    const j = a.ent('j');
    const p = ctx.balance.circulosAlquimicos.prata;
    a.estado.tick = ticksDe(p.pulsoMs) * 4;
    j.alquimia = { rio: { celulas: [5, 6, 7].map((x) => ({ x, y: 5 })), ateTick: a.estado.tick + ticksDe(p.rastroMs) } };
    processarRiosDePrata(a.estado, ctx, []);
    expect(aliado.efeitos.some((f) => f.tipo === 'acelerado' && f.pct === p.aliadosPct)).toBe(true);
    expect(a.ent('b0').efeitos.some((f) => f.tipo === 'atolado')).toBe(true);
    expect(j.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    a.estado.tick += ticksDe(p.rastroMs) + 1;
    processarRiosDePrata(a.estado, ctx, []);
    expect(j.alquimia.rio).toBeUndefined();
  });

  it('a pedra pinta o corpo: inteiro no petrificado, aos poucos com as doses', () => {
    const a = arena([{ x: 6, y: 5 }]);
    const b = a.ent('b0');
    expect(pedraDe(a.estado, b, () => 3)).toBe(0);
    aplicarEfeito(a.estado, ctx, b, construirEfeito('petrificado', { duracaoMs: 1000 }), { id: 'j', x: 2, y: 5 }, null, []);
    expect(pedraDe(a.estado, b, () => 3)).toBe(1);
  });
});
