import { chamarBancada } from '../../src/progression/bancadas';
import { alternarResultado, avancar, desafio, lerDesafios } from '../../src/progression/desafios-oficios';
import dados from '../../src/data/obras-forja.json';
import { combinacao, ressoar } from '../../src/combat/ressonancias-forja';
import { guardarDisco } from '../../src/combat/tiros-forja';
import { protecaoDeObra } from '../../src/progression/vestes';
import { investigar, lembrada, procedimento } from '../../src/progression/ligas';
import { processarPulsos } from '../../src/combat/pulsos-forja';
import { lerComando } from '../../src/arena/protocolo';
import { idEngastado, semEngastes } from '../../src/progression/engaste';
import { xpDoNivel } from '../../src/progression/profissoes';
import { bancadaMaisProxima, raridadeDaBase } from '../../src/progression/estacoes';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { reacoesDasVestes } from '../../src/combat/vestes';
import { empurrar } from '../../src/combat/efeitos-instantaneos';
import { ticksDe } from '../../src/core/tempo';
import { ativarItem } from '../../src/combat/ativar-item';
import { ativasEquipadas, priorizarItem, poderesDisponiveis } from '../../src/progression/ativas-equipamento';
import { impactoDaForja } from '../../src/combat/impacto-forja';
import { obrasAtivas, familiasDaPeca, plano, trabalharMetal } from '../../src/progression/bigorna';
import { linhaDaPeca, idInscrito, obras, chaveObra, vagas } from '../../src/progression/obras-forja';
import { describe, expect, it } from 'vitest';
import { criarEstado, clonarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
const ctx = contexto(faseDeTexto(SALA_ABERTA));

function cena() {
  const s = criarEstado({ semente: 5, faseId: 'teste' });
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error();
  const j = criarJogador(classe, 'j', 3, 3, ctx.balance);
  const b = j.bolsa;
  if (!b) throw Error();
  b.mochila = [{ invId: 'm', itemId: 'minerio_ferro', qtd: 2, ref: null }, { invId: 'c', itemId: 'couro_de_troll', qtd: 1, ref: null }];
  b.ouro = 100;
  s.entidades.push(j);
  s.objetos.push(novoObjeto('l1', 'loja', 2, 2));
  j.interacao = { tipo: 'loja', objetoId: 'l1', ateTick: 2 ** 31 - 1 };
  const out: EventoSimulacao[] = [];
  return { s, j, b, out };
}

describe('Bigorna', () => {
  it('escolhe três poderes entre os equipados e mantém a recarga ao reordenar', () => {
    const {j,b,s,out} = cena();
    const item = (obra:string) => ({ itemId:chaveObra(obra), invId:obra, qtd:1, ref:null });
    b.equipamento.maos = item('F45');
    b.equipamento.cabeca = item('F38');
    b.equipamento.pernas = item('F48');
    b.equipamento.pes = item('F51');
    j.interacao = null;
    const todos = poderesDisponiveis(j,ctx);
    expect(todos).toHaveLength(4);
    const id = todos.at(-1)?.id;
    if (!id) throw Error();
    expect(ativasEquipadas(j,ctx)).toHaveLength(3);
    expect(ativarItem(s,ctx,j,id,out)).toBe(false);
    priorizarItem(j,ctx,id);
    expect(ativarItem(s,ctx,j,id,out)).toBe(true);
    const cmd = {t:'priorizarItem',poder:id};
    expect(lerComando(cmd)).toEqual(cmd);
    for (const p of todos) priorizarItem(j,ctx,p.id);
    expect(ativasEquipadas(j,ctx)[0]?.id).toBe(id);
    expect(ativarItem(s,ctx,j,id,out)).toBe(false);
    priorizarItem(j,ctx,'poder_0');
    expect(b.prioridadeItens?.[0]).toBe(id);
    b.equipamento.pes = null;
    expect(poderesDisponiveis(j,ctx)).toHaveLength(3);
  });
  it.each(['local', 'portátil'])('fabrica cada uma das 60 obras na forja %s com o custo previsto', tipo => {
    const mundo = contexto(faseDeTexto(SALA_ABERTA),undefined,'mundo');
    expect(obrasAtivas).toHaveLength(60);
    for (const p of obras.values()) {
      const {s,j,b,out} = cena();
      b.mochila = [];
      b.profissoes = { ferraria: { pontos: xpDoNivel(100)*100, trabalhos: { 'obra:f01_1': 1 } } };
      const raridade = raridadeDaBase(p.grau);
      if (tipo === 'portátil') {
        j.interacao = null;
        s.objetos = [];
        chamarBancada(s, mundo, j, 'Forja');
      } else if (p.estacao) {
        j.interacao = null;
        s.objetos.push(novoObjeto('b','poste_tocha',5,3,{ref:'forja:'+String(p.estacao)}));
      }
      if (raridade) {
        const base = [...CONTEUDO.itens.values()].find(i => i.tipo==='equipamento' && i.raridade===raridade && !i.obra && !i.inscricoes);
        if (!base) throw Error(p.id);
        b.mochila.push({invId:'base',itemId:base.id,qtd:1,ref:null});
      }
      const tecnica = procedimento(p.id);
      if (!tecnica) throw Error(p.id);
      const pedido = {obra:p.id,base:raridade ? 'base' : null,manual:true as const,tecnica};
      const r = plano(b,mundo,pedido);
      if (!r) throw Error(p.id);
      b.ouro = r.ouro;
      for (const [itemId,qtd] of r.materiais) {
        expect(CONTEUDO.itens.has(itemId),itemId).toBe(true);
        b.mochila.push({itemId,qtd,ref:null,invId:itemId});
      }
      const tentar = () => trabalharMetal(s,mundo,j,pedido,out);
      expect(tentar() || tentar(),p.id).toBe(true);
      expect(b.ouro,p.id).toBe(0);
      expect(b.mochila,p.id).toMatchObject([{itemId:chaveObra(p.id),qtd:1}]);
      expect(lembrada(b,p.id),p.id).toBe(true);
    }
  });

  it.each(['F07','F14','F20','F23','F27','F31','F35','F36','F38','F53'])('usa a ativa de %s e respeita a recarga', obra => {
    const {s,j,b,out} = cena();
    j.interacao = null;
    j.olhando = 'E';
    const itemId = chaveObra(obra);
    const slot = CONTEUDO.itens.get(itemId)?.slotPadrao;
    if (!slot) throw Error(obra);
    b.equipamento[slot] = {invId:'x',itemId,ref:null,qtd:1};
    const poder = ativasEquipadas(j,ctx)[0];
    if (!poder) throw Error(obra);
    const ativar = () => ativarItem(s,ctx,j,poder.id,out);
    if (obra==='F20') {
      expect(ativar()).toBe(false);
      for (let i=0;i<4;i++) guardarDisco({s,ctx,out},j);
      expect(j.guardia?.discos).toHaveLength(3);
    }
    expect(ativar()).toBe(true);
    expect(ativar()).toBe(false);
    if (obra==='F20') expect(s.pulsosForja).toHaveLength(3);
    if (obra==='F36') expect(j.guardia?.parede?.pontos).toHaveLength(5);
    if (obra==='F23' || obra==='F53') expect(j.guardia?.isca).toBeTruthy();
    if (obra==='F35') {
      s.tick = ticksDe(1000);
      reacoesDasVestes(s,ctx,out,out.length);
      expect(j.guardia?.isca).toBeTruthy();
    }
  });
  it('retorna sem desfazer dano, mana ou recarga e impede uma segunda viagem', () => {
    const { s,j,b,out } = cena();
    j.interacao = null;
    b.equipamento.anel = { invId:'a', itemId:'obra_f57', ref:null, qtd:1 };
    const voltar = () => ativarItem(s,ctx,j,'poder_57',out);
    expect(voltar()).toBe(true);
    expect(voltar()).toBe(false);
    j.x = 10;
    expect(voltar()).toBe(false);
    j.x = 8;
    j.hp = 7;
    j.mana = 3;
    expect(voltar()).toBe(true);
    expect([j.x,j.y,j.hp,j.mana]).toEqual([3,3,7,3]);
    expect(voltar()).toBe(false);
    s.tick += ticksDe(31000);
    expect(voltar()).toBe(true);
    s.tick += ticksDe(4100);
    j.x = 6;
    expect(voltar()).toBe(false);
    expect(j.x).toBe(6);
  });
  it('compartilha apenas cura efetiva e encerra o pacto após quatro segundos', () => {
    const { s,j,b,out } = cena();
    j.interacao = null;
    const a = cena().j;
    a.id = 'aliado';
    a.x = 8;
    a.hp = 1;
    s.entidades.push(a);
    b.equipamento.amuleto = { invId:'a', itemId:'obra_f59', ref:null, qtd:1 };
    j.alvoSelecionado = a.id;
    const ligar = () => ativarItem(s,ctx,j,'poder_59',out);
    expect(ligar()).toBe(false);
    a.x = 6;
    expect(ligar()).toBe(true);
    const curar = (cura: number) => { reacoesDasVestes(s,ctx,[{ t:'efeitoResultado', tick:s.tick, alvoId:j.id, origemId:j.id, tipo:'cura', dano:0, mana:0, cura }],0); };
    curar(0);
    expect(a.hp).toBe(1);
    curar(9);
    expect(a.hp).toBe(4);
    s.tick += ticksDe(4100);
    curar(9);
    expect(a.hp).toBe(4);
  });
  it('desperta a couraça ao perder um quarto da vida em cinco segundos e só protege a frente', () => {
    const { s,j,b,out } = cena();
    j.olhando = 'E';
    b.equipamento.corpo = { invId:'a',itemId:'obra_f42',ref:null,qtd:1 };
    const modelo = CONTEUDO.presets.get('goblin');
    if (!modelo) throw Error();
    const a = criarInimigo(modelo,'a',6,3,ctx.balance);
    s.entidades.push(a);
    j.hpMax = 100;
    const golpe: EventoSimulacao = { t:'impacto',tick:0,acaoId:1,fonteId:a.id,alvoId:j.id,habilidadeId:a.ataqueBasico,
      chave:'teste',dano:13,cura:0,d20:10,mult:1,falha:false,critico:false,imune:false,indice:0,sinergias:[] };
    const acertar = () => { out.push(golpe); reacoesDasVestes(s,ctx,out,out.length-1); };
    const protecao = () => protecaoDeObra(ctx,j,a,s.tick);
    acertar();
    s.tick += ticksDe(5100);
    acertar();
    expect(protecao()).toBe(0);
    acertar();
    expect(protecao()).toBe(25);
    a.x = 1;
    expect(protecao()).toBe(0);
    a.x = 6;
    s.tick += ticksDe(4100);
    expect(protecao()).toBe(0);
  });
  it('todas as obras abertas têm uma sequência descoberta sem colisão', () => {
    for (const id of obrasAtivas) {
      const [liga,componente,passos] = procedimento(id)?.split('.') ?? [];
      if (!liga || !componente || !passos) throw Error(id);
      expect(investigar(liga,componente,passos).id,id).toBe(id);
    }
  });
  it.each(['F02','F04','F05','F06','F08','F15','F22','F26'])('carrega e resolve a obra %s', obra => {
    const { b, s, j, out } = cena();
    const modelo = CONTEUDO.presets.get('goblin');
    if (!modelo) throw Error();
    const a = criarInimigo(modelo,'a',5,3,ctx.balance);
    const outro = criarInimigo(modelo,'b',obra === 'F26' ? 1 : 9,3,ctx.balance);
    a.hp = a.hpMax = outro.hp = outro.hpMax = 500;
    s.entidades.push(a,outro);
    b.equipamento.arma_principal = { invId:'m', itemId: chaveObra(obra), ref:null, qtd:1 };
    const golpear = (alvo = a) => { impactoDaForja(s,ctx,j,alvo,j.ataqueBasico,out); };
    if (obra === 'F02') {
      reacoesDasVestes(s,ctx,[{ t:'deslocado', id:j.id, tick:0, causa:'recuo', deX:6, deY:3, paraX:3, paraY:3, origemId:j.id }],0);
    }
    if (obra === 'F06') {
      for (let i=0; i<6; i++) reacoesDasVestes(s,ctx,[{ t:'moveu', id:j.id, tick:i, x:3, y:3 }],0);
      a.alvoSelecionado = j.id;
    }
    const vezes: Record<string,number> = { F04:6, F08:5, F15:3, F22:2, F26:3 };
    for (let i=0; i<(vezes[obra] ?? 1); i++) golpear();
    if (obra === 'F05') golpear(outro);
    if (obra === 'F26') {
      expect(outro.efeitos.some(e => e.tipo === 'resfriado')).toBe(true);
      return;
    }
    expect(s.pulsosForja?.length).toBe(obra === 'F08' ? 4 : 1);
    processarPulsos(s,ctx,out);
    if (obra === 'F05' || obra === 'F15' || obra === 'F22') outro.x = 6;
    for (let i=0; i<ticksDe(2000); i++) { s.tick++; processarPulsos(s,ctx,out); }
    if (obra === 'F05' || obra === 'F15' || obra === 'F22') {
      expect(outro.efeitos.some(e => e.tipo === (obra === 'F22' ? 'enraizado' : 'resfriado'))).toBe(true);
    } else expect(a.hp).toBeLessThan(500);
    expect(s.pulsosForja).toBeUndefined();
  });
  it('troca uma inscrição confirmada sem consumir outra vaga nem repetir a troca', () => {
    const { s, j, b, out } = cena();
    const inicial = [{ familia: 0, grau: 5 }, { familia: 1, grau: 2 }, { familia: 2, grau: 1 }];
    const antes = idInscrito('obra_f04', inicial);
    b.mochila = [{ invId: 'a', itemId: antes, qtd: 1, ref: null }];
    expect(plano(b,ctx,{ obra: 'selo_3', base: 'a' })).toBeNull();
    for (const [i,gravura] of inicial.entries()) {
      const pedido = { obra: 'selo_3', base: 'a', troca: { sai: gravura.familia, antes } };
      const p = plano(b,ctx,pedido);
      if (!p) throw Error();
      const resultado = inicial.slice();
      resultado[i] = { familia: 3, grau: 1 };
      expect(CONTEUDO.itens.get(p.item)?.inscricoes).toEqual(resultado);
      const cmd = { t: 'trabalharMetal', ...pedido };
      expect(lerComando(cmd)).toEqual(cmd);
      expect(lerComando({ ...cmd, troca: true })).toBeNull();
      expect(plano(b,ctx,{ ...pedido, obra: 'selo_0' })).toBeNull();
      if (i !== 2) continue;
      for (const [itemId,qtd] of p.materiais) b.mochila.push({ invId: itemId, itemId, qtd, ref: null });
      expect(trabalharMetal(s,ctx,j,pedido,out)).toBe(true);
      expect(b.mochila[0]?.itemId).toBe(p.item);
      expect(plano(b,ctx,pedido)).toBeNull();
    }
  });
  it('separa a experiência de uma receita secreta, valida o método e permite repetir depois', () => {
    for (const [obra,componente,passos] of [['F13','osso_antigo','022'],['F29','minerio_cobre','130']] as const) {
      const { b, j, s, out } = cena();
      b.mochila[1] = { invId: 'c', itemId: componente, qtd: 1, ref: null };
      const tecnica = ['minerio_ferro', componente, passos].join('.');
      expect(investigar('minerio_ferro', componente, passos).id).toBe(obra);
      expect(investigar('minerio_ferro', componente, '222').id).toBeUndefined();
      const base = { obra, base: null };
      const pedido = { ...base, manual: true as const, tecnica };
      expect(lerComando({ t: 'trabalharMetal', ...pedido })).toEqual({ t: 'trabalharMetal', ...pedido });
      expect(trabalharMetal(s,ctx,j,base,out)).toBe(false);
      expect(trabalharMetal(s,ctx,j,{ ...pedido, tecnica: tecnica + 'x' },out)).toBe(false);
      expect(b.ouro).toBe(100);
      expect(b.profissoes).toBeUndefined();
      b.profissoes = { ferraria: { pontos: xpDoNivel(100) * 100, trabalhos: { 'obra:f01_1': 1 } } };
      expect(trabalharMetal(s,ctx,j,pedido,out)).toBe(true);
      expect(b.ouro).toBe(65);
      expect(lembrada(b,obra)).toBe(true);
      expect(plano(b,ctx,base)?.item).toBe(chaveObra(obra));
      const p = b.mochila[0];
      if (!p) throw Error();
      b.equipamento.arma_principal = p;
      b.mochila = [];
      const eventos: EventoSimulacao[] = [{ t: 'morreu', tick: s.tick, id: 'a', porId: j.id, x: j.x, y: j.y }];
      reacoesDasVestes(s,ctx,eventos,0);
      expect(s.pulsosForja).toHaveLength(1);
      processarPulsos(s,ctx,eventos);
      expect(j.efeitos.some(e => e.tipo === 'escudo')).toBe(true);
      for (let i = 0; i < 17; i++) { s.tick += ticksDe(250); processarPulsos(s,ctx,eventos); }
      expect(s.pulsosForja).toBeUndefined();
      expect(eventos.filter(e => e.t === 'poderItem')).toHaveLength(2);
    }
  });
  it('executa as dezesseis ativas de arma, controla recarga e encerra os pulsos', () => {
    for (let familia = 0; familia < 16; familia++) {
      const { s, j, b, out } = cena();
      j.interacao = null;
      const g = CONTEUDO.presets.get('goblin');
      if (!g) throw Error();
      const a = criarInimigo(g, 'a', 6, 3, ctx.balance);
      s.entidades.push(a);
      a.hp = a.hpMax = 500;
      j.alvoSelecionado = a.id;
      const itemId = idInscrito('espada_curta', [{ familia, grau: 5 }]);
      b.equipamento.arma_principal = { invId: 'm', itemId, ref: null, qtd: 1 };
      const poder = 'poder_' + String(familia);
      for (let i = 0; i < 3; i++) impactoDaForja(s, ctx, j, a, j.ataqueBasico, out);
      expect(ativarItem(s, ctx, j, poder, out), poder).toBe(true);
      expect(ativarItem(s, ctx, j, poder, out), poder).toBe(false);
      expect(out.some(ev => ev.t === 'poderItem' && ev.familia === familia), poder).toBe(true);
      const copia = clonarEstado(s);
      const antes = JSON.stringify(copia.pulsosForja);
      s.tick += ticksDe(5000);
      processarPulsos(s, ctx, out);
      expect(s.pulsosForja).toBeUndefined();
      expect(JSON.stringify(copia.pulsosForja)).toBe(antes);
    }
  });

  it('agenda a reação tripla uma vez e mantém a ordem das três fases', () => {
    const { s, j, b, out } = cena();
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const a = criarInimigo(g, 'a', 5, 3, ctx.balance);
    s.entidades.push(a);
    const itemId = idInscrito('obra_f04', [0,1,2].map((familia, i) => ({ familia, grau: i ? 2 : 5 })));
    b.equipamento.arma_principal = { invId: 'm', itemId, ref: null, qtd: 1 };
    for (let i = 0; i < 2; i++) impactoDaForja(s, ctx, j, a, j.ataqueBasico, out);
    expect(s.pulsosForja?.map(p => p.familia)).toEqual([0, 1, 2]);
    processarPulsos(s, ctx, out);
    expect(s.pulsosForja?.map(p => p.familia)).toEqual([1, 2]);
    s.tick += ticksDe(1000);
    processarPulsos(s, ctx, out);
    expect(s.pulsosForja).toBeUndefined();
  });

  it('as lascas miram a posição do portador no retorno e cancelam ao morrer', () => {
    const { s, j, b, out } = cena();
    j.interacao = null;
    j.olhando = 'E';
    b.equipamento.arma_principal = { invId: 'm', itemId: 'obra_f03', ref: null, qtd: 1 };
    const cmd = { t: 'ativarItem', poder: 'poder_103' };
    expect(lerComando(cmd)).toEqual(cmd);
    expect(ativarItem(s, ctx, j, cmd.poder, out)).toBe(true);
    expect(s.pulsosForja).toHaveLength(3);
    const copia = clonarEstado(s);
    const dono = copia.entidades[0];
    if (!dono) throw Error();
    dono.morto = true;
    copia.tick += ticksDe(1000);
    const eventos: EventoSimulacao[] = [];
    processarPulsos(copia, ctx, eventos);
    expect(eventos).toEqual([]);
    j.y = 4;
    s.tick = copia.tick;
    processarPulsos(s, ctx, eventos);
    expect(eventos).toHaveLength(3);
    expect(eventos.every(e => e.t === 'poderItem' && e.pontos.at(-1)?.y === 4)).toBe(true);
  });
  it('mantém os engastes por fora da inscrição nas duas ordens de criação', () => {
    const { b } = cena();
    const base = 'couraca_de_obsidiana';
    const engastada = idEngastado(['couro_de_troll'], base);
    expect(CONTEUDO.itens.has(engastada)).toBe(true);
    b.mochila = [{ invId: 'a', itemId: engastada, qtd: 1, ref: null }];
    const p = plano(b, ctx, { obra: 'selo_0', base: 'a' });
    if (!p) throw Error();
    expect(semEngastes(p.item)).toEqual({ base: idInscrito(base, [{ familia: 0, grau: 1 }]), materiais: ['couro_de_troll'] });
    expect(CONTEUDO.itens.get(p.item)?.inscricoes).toEqual([{ familia: 0, grau: 1 }]);
  });
  it('valida localização, grau e base da reforja antes de transacionar', () => {
    const { s, b, j, out } = cena();
    const mundo = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
    b.ouro = 480;
    b.mochila = ['cota_malha', 'presa_de_orc', 'pedra_runica'].map((itemId, i) => ({ itemId, invId: 'i' + String(i), qtd: i === 2 ? 4 : 1, ref: null }));
    const obra = obras.get('F19');
    if (!obra || !b.mochila[1]) throw Error();
    b.mochila[1].itemId = obra.ingrediente;
    const tentar = (base = 'i0') => trabalharMetal(s, mundo, j, { obra: 'F19', base }, out);
    expect(tentar()).toBe(false);
    j.interacao = null;
    const forja = novoObjeto('b', 'poste_tocha', 5, 3, { ref: 'forja:2' });
    s.objetos.push(forja);
    expect(tentar()).toBe(false);
    forja.ref = 'forja:5';
    expect(bancadaMaisProxima(s, j)?.numero).toBe(5);
    expect(tentar()).toBe(false);
    b.profissoes = { ferraria: { pontos: xpDoNivel(40) * 100, trabalhos: { 'obra:f01': 1 } } };
    expect(tentar('i1')).toBe(false);
    forja.x = 8;
    expect(tentar()).toBe(false);
    forja.x = 5;
    expect(b.ouro).toBe(480);
    expect(b.mochila).toHaveLength(3);
    expect(tentar()).toBe(true);
    expect(b.ouro).toBe(0);
    expect(b.mochila).toMatchObject([{ itemId: 'obra_f19' }]);
  });
  it('integra as ativas exclusivas de pernas, pés e arma sem atravessar o limite da sala', () => {
    const { s, b, j, out } = cena();
    j.interacao = null;
    j.olhando = 'E';
    const item = (id: string) => ({ itemId: chaveObra(id), invId: id, ref: null, qtd: 1 });
    b.equipamento.pernas = item('F48');
    b.equipamento.pes = item('F51');
    b.equipamento.arma_principal = item('F19');
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const a = criarInimigo(g, 'a', 7, 3, ctx.balance);
    s.entidades.push(a);
    j.alvoSelecionado = a.id;
    expect(ativasEquipadas(j, ctx)).toHaveLength(3);
    expect(ativarItem(s, ctx, j, 'poder_19', out)).toBe(true);
    expect(a.x).toBe(5);
    expect(ativarItem(s, ctx, j, 'poder_48', out)).toBe(true);
    expect(j.x).toBe(7);
    j.olhando = 'E';
    expect(ativarItem(s, ctx, j, 'poder_51', out)).toBe(true);
    expect(j.x).toBe(10);
    expect(ativarItem(s, ctx, j, 'poder_48', out)).toBe(false);
  });
  it('cada equipamento do catálogo aceita pelo menos uma gravação funcional', () => {
    const { b } = cena();
    const tipos = new Set<number>();
    for (const item of CONTEUDO.itens.values()) {
      if (item.tipo !== 'equipamento') continue;
      const linha = linhaDaPeca(item);
      const familias = familiasDaPeca(linha);
      tipos.add(linha);
      expect(familias.length, item.id).toBeGreaterThan(0);
      b.mochila = [{ invId: 'base', itemId: item.id, ref: null, qtd: 1 }];
      for (const familia of familias) {
        const pedido = { base: 'base', obra: 'selo_' + String(familia) };
        const p = plano(b, ctx, pedido);
        expect(p?.item, item.id).toBe(idInscrito(item.id, [{ familia, grau: 1 }]));
        for (const material of p?.materiais.keys() ?? []) expect(CONTEUDO.itens.has(material), material).toBe(true);
      }
    }
    expect(tipos.size).toBe(10);
  });
  it('resiste ao estado correto, reduz sangramento só em passos novos e limita a âncora', () => {
    const { b, j, s, out } = cena();
    const item = (id: string, familia: number) => ({ invId: id, itemId: idInscrito(id, [{ familia, grau: 1 }]), qtd: 1, ref: null });
    b.equipamento.corpo = item('couraca_de_obsidiana', 0);
    b.equipamento.pernas = item('obra_f47', 9);
    aplicarEfeito(s, ctx, j, construirEfeito('queimando', { duracaoMs: 4000, valor: 2 }), j, null, out);
    expect(j.efeitos.find(e => e.tipo === 'queimando')?.ateTick).toBe(s.tick + ticksDe(3000));
    aplicarEfeito(s, ctx, j, construirEfeito('sangrando', { duracaoMs: 4000, valor: 2 }), j, null, out);
    const sangue = j.efeitos.find(e => e.tipo === 'sangrando');
    const fim = sangue?.ateTick ?? 0;
    out.push({ t: 'moveu', id: j.id, x: 3, y: 3, tick: s.tick });
    reacoesDasVestes(s, ctx, out, out.length - 1);
    reacoesDasVestes(s, ctx, out, out.length);
    expect(sangue?.ateTick).toBe(fim - ticksDe(300));
    expect(empurrar(s, ctx, j, { x: 2, y: 3 }, 3)).toBe(true);
    expect(j.x).toBe(4);
    // A âncora já reagiu. A proteção contra deslocamentos em sequência dura mais dois segundos.
    expect(empurrar(s, ctx, j, { x: 2, y: 3 }, 3)).toBe(false);
    s.tick += ticksDe(2000);
    expect(empurrar(s, ctx, j, { x: 2, y: 3 }, 3)).toBe(true);
    expect(j.x).toBe(7);
  });
  it('o broquel reage de frente e a costura não produz uma cadeia de escudos', () => {
    const { s, b, j, out } = cena();
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const a = criarInimigo(g, 'a', 4, 3, ctx.balance);
    s.entidades.push(a);
    j.olhando = 'E';
    b.equipamento.arma_secundaria = { invId: 'm', itemId: 'obra_f33', qtd: 1, ref: null };
    b.equipamento.corpo = { invId: 'c', itemId: 'obra_f40', qtd: 1, ref: null };
    const golpe: EventoSimulacao = { t: 'impacto', tick: s.tick, acaoId: 1, fonteId: a.id, alvoId: j.id,
      habilidadeId: a.ataqueBasico, chave: 'teste', dano: 2, absorvidoEscudo: 8, cura: 0, d20: 10,
      mult: 1, falha: false, critico: false, imune: false, indice: 0, sinergias: [] };
    out.push(golpe);
    reacoesDasVestes(s, ctx, out, 0);
    expect(a.x).toBe(5);
    expect(j.efeitos.find(e => e.tipo === 'escudo')?.valor).toBe(4);
    j.efeitos = [];
    out.push(golpe);
    reacoesDasVestes(s, ctx, out, out.length - 1);
    expect(j.efeitos).toEqual([]);
  });
  it('corrige uma têmpera manual sem cobrar pela falha', () => {
    const { s, j, b, out } = cena();
    const criar = () => trabalharMetal(s, ctx, j, { obra: 'F01', base: null, manual: true }, out);
    s.rng.a = -1;
    s.rng.b = s.rng.d = 0;
    expect(criar()).toBe(false);
    expect(b.ouro).toBe(100);
    expect(b.mochila).toHaveLength(2);
    expect(b.profissoes?.ferraria).toBeUndefined();
    expect(criar()).toBe(true);
    expect(b.ouro).toBe(65);
    expect(b.ajusteMetal).toBeUndefined();
  });
  it('libera o poder da espada comum só no grau V e impede ignorar a recarga trocando de item', () => {
    const { s, j, b, out } = cena();
    j.interacao = null;
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const alvo = criarInimigo(g, 'a', 5, 3, ctx.balance);
    s.entidades.push(alvo);
    j.alvoSelecionado = alvo.id;
    const vestir = (grau: number) => {
      b.equipamento.arma_principal = { itemId: idInscrito('espada_curta', [{ familia: 0, grau }]), invId: 'a' + String(grau), ref: null, qtd: 1 };
    };
    vestir(4);
    expect(ativasEquipadas(j, ctx)).toEqual([]);
    expect(ativarItem(s, ctx, j, 'poder_0', out)).toBe(false);
    vestir(5);
    expect(ativasEquipadas(j, ctx)[0]?.nome).toBe('Ira do Dragão');
    expect(ativarItem(s, ctx, j, 'poder_0', out)).toBe(true);
    expect(alvo.efeitos.some(e => e.tipo === 'queimando')).toBe(true);
    expect(out.filter(e => e.t === 'poderItem')).toHaveLength(1);
    vestir(1);
    vestir(5);
    expect(ativarItem(s, ctx, j, 'poder_0', out)).toBe(false);
    expect(ativarItem(s, ctx, j, 'poder_1', out)).toBe(false);
  });
  it.each([1, 2, 3, 9])('consome apenas marcas do próprio portador, família %s', familia => {
    const { s, j, b, out } = cena();
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const alvo = criarInimigo(g, 'a', 4, 3, ctx.balance);
    s.entidades.push(alvo);
    j.interacao = null;
    const poder = 'poder_' + String(familia);
    b.equipamento.arma_principal = { itemId: idInscrito('espada_curta', [{ familia, grau: 5 }]), invId: 'z', qtd: 1, ref: null };
    expect(ativarItem(s, ctx, j, poder, out)).toBe(false);
    impactoDaForja(s, ctx, j, alvo, j.ataqueBasico, out);
    expect(ativarItem(s, ctx, j, poder, out)).toBe(true);
    expect(out.some(e => e.t === 'poderItem')).toBe(true);
  });
  it('grava em arma não exclusiva sem consumir uma segunda peça e distingue o golpe da outra mão', () => {
    const { s, j, b, out } = cena();
    b.mochila = [
      { invId: 'a', itemId: 'espada_curta', qtd: 1, ref: null },
      { invId: 'b', itemId: 'espada_curta', qtd: 1, ref: null },
      { invId: 'c', itemId: 'flor_de_fogo', qtd: 1, ref: null },
      { invId: 'd', itemId: 'pedra_runica', qtd: 1, ref: null },
    ];
    expect(trabalharMetal(s, ctx, j, { obra: 'selo_0', base: 'a' }, out)).toBe(true);
    expect(b.mochila).toHaveLength(2);
    expect(b.mochila[1]?.itemId).toBe('espada_curta');
    b.equipamento.arma_principal = b.mochila[0] ?? null;
    b.equipamento.arma_secundaria = b.mochila[1] ?? null;
    j.armas = { contador: 0, golpes: 0, secundario: 'outro' };
    j.interacao = null;
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const alvo = criarInimigo(g, 'a', 4, 3, ctx.balance);
    s.entidades.push(alvo);
    const atacar = (id: string) => { impactoDaForja(s, ctx, j, alvo, id, out); };
    atacar(j.ataqueBasico);
    atacar('outro');
    atacar(j.ataqueBasico);
    expect(alvo.efeitos.some(e => e.tipo === 'queimando')).toBe(false);
    atacar(j.ataqueBasico);
    expect(alvo.efeitos.some(e => e.tipo === 'queimando')).toBe(true);
  });

  it('recusa seleção de receita inválida e protege os materiais ao fechar a loja', () => {
    const { s, j, b, out } = cena();
    const antes = JSON.stringify(b);
    expect(trabalharMetal(s, ctx, j, { obra: 'F04', base: null }, out)).toBe(false);
    j.interacao = null;
    expect(trabalharMetal(s, ctx, j, { obra: 'F01', base: null }, out)).toBe(false);
    expect(JSON.stringify(b)).toBe(antes);
  });
  it('resolve as bases exclusivas fora da tabela de sorteio', () => {
    for (const p of obras.values()) {
      const i = CONTEUDO.itens.get(chaveObra(p.id));
      expect(i, p.nome).toMatchObject({ nome: p.nome, dropavel: false, obra: p.id });
      expect([...CONTEUDO.itens.values()].some(x => x.id === i?.id)).toBe(false);
    }
  });

  it('só grava uma família por vez e confere a raridade e o grau secundário ao ler o id', () => {
    const item = (familias: number[], grau = 2) => CONTEUDO.itens.get(idInscrito('obra_f04', familias.map((familia, i) => ({ familia, grau: i ? grau : 5 }))));
    expect(item([0, 1, 2])?.inscricoes?.length).toBe(3);
    expect(item([0, 0])).toBeUndefined();
    expect(item([0, 1], 3)).toBeUndefined();
    expect(item([0, 1, 2, 3])).toBeUndefined();
    for (const p of CONTEUDO.itens.values()) {
      if (p.tipo !== 'equipamento') continue;
      const id = idInscrito(p.id, [{ familia: 0, grau: 1 }]);
      const i = CONTEUDO.itens.get(id);
      expect(i, p.id).toMatchObject({ slotPadrao: p.slotPadrao, baseInscrita: p.id });
      expect(CONTEUDO.itens.has(idInscrito(p.id, [0, 1].map(familia => ({ familia, grau: 1 }))))).toBe(vagas(p) >= 2);
    }
  });

  it('forja a Faca do Fole, cobra uma vez e empurra o inimigo anterior', () => {
    const { s, j, b, out } = cena();
    const criar = () => trabalharMetal(s, ctx, j, { obra: 'F01', base: null }, out);
    expect(criar()).toBe(true);
    expect(b.ouro).toBe(65);
    expect(criar()).toBe(false);
    expect(b.ouro).toBe(65);
    expect(b.mochila).toMatchObject([{ itemId: 'obra_f01' }]);
    b.equipamento.arma_principal = b.mochila.pop() ?? null;
    j.interacao = null;
    const g = CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const a = criarInimigo(g, 'a', 4, 3, ctx.balance);
    const c = criarInimigo(g, 'c', 3, 4, ctx.balance);
    s.entidades.push(a, c);
    impactoDaForja(s, ctx, j, a, j.ataqueBasico, out);
    expect(a.x).toBe(4);
    impactoDaForja(s, ctx, j, c, j.ataqueBasico, out);
    expect(a.x).toBe(5);
    expect(out.some(e => e.t === 'deslocado')).toBe(true);
  });
});

describe('Ressonâncias', () => {
  it.each(dados.ressonancias.map((r,id)=>({id,...r})))('$nome • reconhece qualquer ordem e divide a recarga',({id,familias})=>{
    const {s,j,out}=cena();
    const modelo=CONTEUDO.presets.get('goblin');
    if (!modelo) throw Error();
    j.hp-=16;
    const a=criarInimigo(modelo,'a',5,3,ctx.balance);
    s.entidades.push(a);
    aplicarEfeito(s,ctx,a,construirEfeito('resfriado',{duracaoMs:3000,pct:10}),j,null,out);
    const marcas=familias.map(nome=>({familia:dados.familias.findIndex(f=>f.nome===nome),grau:1})).reverse();
    expect(combinacao(marcas)).toBe(id);
    ressoar({s,ctx,out},j,a,marcas,30);
    expect(j.recargasItens?.ressonancia).toBe(s.tick+ticksDe(8000));
    const n=out.length;
    ressoar({s,ctx,out},j,a,marcas,30);
    expect(out).toHaveLength(n);
    if (id===37) expect(s.pulsosForja?.map(p=>p.familia)).toEqual([0,1,2]);
    if (id===4) expect(s.pulsosForja?.[0]?.dano).toBe(9);
    if (id===39) expect(j.hp).toBe(j.hpMax-2);
    if (id===13) {
      aplicarEfeito(s,ctx,j,construirEfeito('cura',{valor:70}),j,null,out);
      expect(j.guardia?.reserva?.valor).toBe(10);
    }
    s.tick+=ticksDe(3000);
    processarPulsos(s,ctx,out);
  });
});

describe('Armadura encantada',()=>{
  for (const [slot,base,linha] of [['arma_secundaria','escudo_madeira',1],['cabeca','elmo_chifrudo',2],['corpo','couraca_de_obsidiana',3],
    ['maos','luvas_do_trovao',4],['pernas','calcas_viajante',5],['pes','botas_de_couro_de_troll',6],
    ['capa','manto_da_bruxa',7],['anel','anel_de_dente_de_ouro',8],['amuleto','amuleto_do_necromante',9]] as const) {
    it.each(dados.familias.map((f,i)=>({nome:f.nome,i})))(slot+' • $nome com gravação de grau V',({i})=>{
      const {s,j,out,b}=cena();
      j.interacao=null;
      j.olhando='E';
      const modelo=CONTEUDO.presets.get('goblin');
      const classe=CONTEUDO.classes.get('guerreiro');
      if (!modelo || !classe) throw Error();
      const a=criarInimigo(modelo,'a',5,3,ctx.balance);
      const aliado=criarJogador(classe,'b',3,5,ctx.balance);
      aliado.equipe=j.equipe;
      aliado.hp-=10;
      s.entidades.push(a,aliado);
      a.ia=criarEstadoIa(s,a,ctx.balance.ia);
      j.alvoSelecionado=a.id;
      aplicarEfeito(s,ctx,j,construirEfeito('escudo',{valor:4,duracaoMs:3000}),j,null,out);
      const itemId=idInscrito(base,[{familia:i,grau:5}]);
      b.equipamento[slot]={invId:'selo',itemId,qtd:1,ref:null};
      const poder='poder_'+String(200+linha*16+i);
      expect(ativasEquipadas(j,ctx).map(p=>p.id)).toContain(poder);
      if (linha===8 && i===11) {
        const anterior=a.arquetipo;
        a.arquetipo='boss';
        expect(ativarItem(s,ctx,j,poder,out)).toBe(false);
        a.arquetipo=anterior;
      }
      expect(ativarItem(s,ctx,j,poder,out)).toBe(true);
      if (linha===8 && i===11) expect([j.x,a.x]).toEqual([5,3]);
      expect(ativarItem(s,ctx,j,poder,out)).toBe(false);
      expect(j.recargasItens?.[poder]).toBe(s.tick+ticksDe(18000));
      expect(out.some(e=>e.t==='poderItem')).toBe(true);
    });
  }
});
import { criarEstadoIa } from '../../src/entities/ia';

describe('Evolução das obras por personagem',()=>{
  it('avança ao alternar o alvo, conserva o progresso fora da peça e desbloqueia o desvio',()=>{
    const {s,j,b,out}=cena();
    const g=CONTEUDO.presets.get('goblin');
    if (!g) throw Error();
    const a=criarInimigo(g,'a',4,3,ctx.balance);
    const outro=criarInimigo(g,'b',3,4,ctx.balance);
    s.entidades.push(a,outro);
    b.equipamento.arma_principal={invId:'w',itemId:'obra_f01',qtd:1,ref:null};
    for (let i=0;i<10;i++) impactoDaForja(s,ctx,j,a,j.ataqueBasico,out);
    expect(desafio(b,'F01').atual).toBe(0);
    for (let i=0;i<19;i++) {
      a.x=4;
      outro.y=4;
      impactoDaForja(s,ctx,j,i%2?a:outro,j.ataqueBasico,out);
    }
    expect(desafio(b,'F01')).toEqual({atual:19,meta:20,concluido:false});
    expect(j.guardia?.anteparo).toBeUndefined();
    const clone=clonarEstado(s).entidades[0]?.bolsa;
    impactoDaForja(s,ctx,j,a,j.ataqueBasico,out);
    expect(j.guardia?.anteparo?.cargas).toBe(1);
    expect(desafio(clone,'F01').atual).toBe(19);
    b.equipamento.arma_principal=null;
    expect(desafio(b,'F01').concluido).toBe(true);
  });
  it('limita cada resultado a dez, inclusive depois de salvar',()=>{
    for (const id of ['F19','F28'] as const) {
      const {j,b}=cena();
      for (let n=0;n<20;n++) alternarResultado(j,id,true);
      expect(desafio(b,id).atual).toBe(10);
      const salvo=b.desafiosForja;
      delete b.desafiosForja;
      lerDesafios(b,{...salvo,F00:42});
      expect(b.desafiosForja).toEqual(salvo);
      for (let n=0;n<10;n++) alternarResultado(j,id,false);
      expect(desafio(b,id).concluido).toBe(true);
    }
  });
  it('cada obra tem uma meta positiva, limitada e sem XP de produção',()=>{
    const {j,b}=cena();
    for (const id of obrasAtivas) {
      expect(desafio(b,id).meta).toBeGreaterThan(0);
      expect(avancar(j,id,200)).toBe(true);
      expect(desafio(b,id).atual).toBe(desafio(b,id).meta);
    }
    expect(b.profissoes).toBeUndefined();
  });
});
