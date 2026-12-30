import { processarElixires } from '../../src/progression/usar-elixir';
import { elixires } from '../../src/progression/elixires';
import { podeFerir } from '../../src/modos/relacao';
import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { noAr, processarMovimentoClasse } from '../../src/combat/movimento-classe';
import { quebrarEm } from '../../src/combat/quebraveis';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { criarRng } from '../../src/core/rng';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import fontes from '../../src/data/fontes.json';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { montarLugar } from '../../src/mundo/lugares';
import { sortearItem } from '../../src/progression/sorteio';
import { povoarFontes, sortearMaterial } from '../../src/mundo/fontes';
import { processarObjetosDoMundo } from '../../src/mundo/objetos-mundo';
import { guardarItem, usarItem } from '../../src/progression/inventario';
import { conferirPersonagem } from '../../src/coop/personagem';
import { fichaAtualizada, fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { filtroPadrao, lerFiltroDeLoot, pegarLoot } from '../../src/progression/filtro-loot';
import { sortearItensDoAbate } from '../../src/progression/morte';
import { reconhecerMistura, conheceReceita, receitasPocoes } from '../../src/progression/receitas-pocao';
import { prepararPocao } from '../../src/progression/preparo-pocao';
import { modeloDaForma } from '../../src/render/vivos/druida/modelo-da-forma';
import { coletarObjetos, largarItem, novoObjeto } from '../../src/world/objetos';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null): T {
  if (v == null) throw new Error('Dado ausente no cenário de teste');
  return v;
}

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
  const estado = criarEstado({ semente: 42, faseId: 'campo' });
  const classe = obter(CONTEUDO.classes.get('guerreiro'));
  const j = criarJogador(classe, 'p1', 3, 5, ctx.balance);
  estado.entidades.push(j);
  const bolsa = obter(j.bolsa);
  bolsa.mochila = [];
  const saida: EventoSimulacao[] = [];
  function dar(id: string, n = 1) {
    expect(guardarItem(bolsa, obter(CONTEUDO.itens.get(id)), n, ctx.balance.inventario)).toBe(true);
    return obter(bolsa.mochila.find((i) => i.itemId === id)).invId;
  }
  function usar(id: string, alvo?: string) {
    usarItem(estado, j, ctx, id, saida, alvo);
  }
  return { ctx, estado, j, bolsa, saida, dar, usar, classe };
}

describe('poções', () => {
  it('reconhece exatamente cada fórmula livre e recusa pedidos adulterados', () => {
    for (const r of receitasPocoes.values()) {
      const mistura = r.ingredientes.flatMap(x => Array<string>(x.qtd).fill(x.id)).reverse();
      expect(reconhecerMistura(mistura)).toEqual(r);
      expect(lerComando({ t: 'prepararPocao', itemId: 'experimento', mistura })).toMatchObject({ mistura });
    }
    for (const mistura of [[], [false], Array<string>(17).fill('erva_curativa')]) {
      expect(lerComando({ t: 'prepararPocao', itemId: 'experimento', mistura })).toBeNull();
    }
  });
  it('conserva insumos na falha e aprende na correção sem cobrar duas vezes', () => {
    const { ctx, estado, j, bolsa, saida, dar } = cena();
    dar('minerio_cobre');
    dar('erva_curativa');
    const tentar = (mistura = ['erva_curativa', 'minerio_cobre']) => { prepararPocao(estado, j, ctx, 'experimento', saida, 1, mistura); };
    tentar(['erva_curativa']);
    expect(saida.at(-1)).toMatchObject({ motivo: 'mistura_invalida' });
    estado.rng.a = -1;
    estado.rng.b = estado.rng.d = 0;
    tentar();
    expect(bolsa.ajustePocao).toBe('pocao_brisa');
    expect(bolsa.mochila.length).toBe(2);
    expect(bolsa.profissoes?.pocoes).toBeUndefined();
    expect(conheceReceita(bolsa, 'pocao_brisa')).toBe(false);
    tentar();
    expect(conheceReceita(bolsa, 'pocao_brisa')).toBe(true);
    expect(bolsa.mochila).toMatchObject([{ itemId: 'pocao_brisa', qtd: 1 }]);
    expect(bolsa.ajustePocao).toBeUndefined();
    expect(bolsa.profissoes?.pocoes?.pontos).toBe(10500);
  });
  it('tem quatro receitas tradicionais e 50 novas, fabricáveis com recursos reais e obtidas no loot', () => {
    expect(receitasPocoes.size).toBe(54);
    const formulas = new Set<string>();
    for (const r of receitasPocoes.values()) {
      const { estado, ctx, j, dar, bolsa, saida } = cena();
      if (!r.itemId.endsWith('_maior')) expect(CONTEUDO.itens.get(r.itemId)?.dropavel).toBe(true);
      for (const { id, qtd } of r.ingredientes) {
        expect(fontes.recursos.some((f) => f.id === id)).toBe(true);
        dar(id, qtd);
      }
      formulas.add(r.ingredientes.map((i) => i.id + '*' + String(i.qtd)).sort().join('/'));
      if (!r.inicial) {
        const id = dar('receita_' + r.itemId);
        usarItem(estado, j, ctx, id, saida);
        expect(bolsa.receitasPocao).toEqual([r.itemId]);
      }
      prepararPocao(estado, j, ctx, r.itemId, saida);
      expect(bolsa.mochila.map((i) => i.itemId)).toEqual([r.itemId]);
    }
    expect(formulas.size).toBe(54);
  });
  it('o sorteio real de loot pode entregar poções de todos os tipos de alvo', () => {
    const { estado, ctx } = cena();
    const alvos = new Set<string>();
    for (let i = 0; i < 500 && alvos.size < 3; i++) {
      const item = sortearItem(estado, ctx, false);
      const r = item && receitasPocoes.get(item.id);
      if (r && !/^pocao_(vida|mana)/.test(r.itemId)) alvos.add(r.alvo);
    }
    expect(alvos).toEqual(new Set(['proprio', 'hostil', 'aliados']));
  });
  it('aplica invisibilidade e camuflagem e não muda a forma de classe ao beber', () => {
    const { estado, j, usar, dar } = cena();
    usar(dar('pocao_invisibilidade'));
    expect(j.invisivelAteTick).toBe(estado.tick + ticksDe(10000));
    usar(dar('pocao_camuflagem'));
    expect(j.movimentoClasse?.modo?.tipo).toBe('camuflado');
    expect(j.invisivelAteTick).toBe(estado.tick + ticksDe(20000));
    j.formaCorpo = 'urso';
    usar(dar('pocao_cervo'));
    expect(modeloDaForma(j, estado.tick)).toBe('forma:cervo');
    expect(j.formaCorpo).toBe('urso');
  });
  it('lote equivale a preparos individuais em XP e doses, sem aceitar quantidade adulterada', () => {
    const a = cena(), b = cena();
    a.dar('erva_curativa', 30);
    b.dar('erva_curativa', 30);
    const base = { t: 'prepararPocao', itemId: 'pocao_vida' };
    for (const qtd of [0, -1, 1.5, 101, '10']) expect(lerComando({ ...base, qtd })).toBeNull();
    expect(lerComando({ ...base, qtd: 10 })).toEqual({ ...base, qtd: 10 });
    const antes = JSON.stringify(a.bolsa);
    prepararPocao(a.estado, a.j, a.ctx, base.itemId, a.saida, 11);
    expect(JSON.stringify(a.bolsa)).toBe(antes);
    prepararPocao(a.estado, a.j, a.ctx, base.itemId, a.saida, 10);
    for (let i = 0; i < 10; i++) prepararPocao(b.estado, b.j, b.ctx, base.itemId, b.saida);
    expect(a.bolsa.profissoes?.pocoes?.pontos).toBeGreaterThan(0);
    expect(a.bolsa.profissoes).toEqual(b.bolsa.profissoes);
    const total = (c: typeof a) => c.bolsa.mochila.reduce((n, i) => n + (i.itemId === base.itemId ? i.qtd : 0), 0);
    expect(total(a)).toBeGreaterThanOrEqual(10);
    expect(total(a)).toBe(total(b));
  });
  it('lê o comando de rede e prepara uma cura com três ervas, inclusive entre pilhas', () => {
    const { estado, j, ctx, bolsa, saida } = cena();
    const cmd = lerComando({ t: 'prepararPocao', itemId: 'pocao_vida' });
    expect(cmd).toEqual({ t: 'prepararPocao', itemId: 'pocao_vida' });
    bolsa.mochila = [2, 1].map((qtd, i) => ({ itemId: 'erva_curativa', invId: 'm' + String(i), qtd, ref: null }));
    simular(estado, ctx, [{ tick: estado.tick, entidadeId: j.id, cmd: obter(cmd) }], saida, DT_MS);
    expect(saida).toContainEqual(expect.objectContaining({ t: 'pocaoPreparada', itemId: 'pocao_vida' }));
    expect(bolsa.mochila).toMatchObject([{ itemId: 'pocao_vida', qtd: 1 }]);
    expect(lerComando({ t: 'usarItem', invId: 'i1', alvo: 1 })).toBeNull();
    expect(lerComando({ t: 'usarItem', invId: 'i1', alvo: 'm' })).toMatchObject({ alvo: 'm' });
  });
  it('não gasta sem material nem espaço, mas aproveita a vaga aberta pela última erva', () => {
    const { estado, ctx, j, dar, bolsa, saida } = cena();
    expect(ctx.balance.inventario.capacidade).toBe(26);
    const fazer = () => { prepararPocao(estado, j, ctx, 'pocao_vida', saida); };
    dar('erva_curativa', 2);
    fazer();
    expect(saida.at(-1)).toMatchObject({ motivo: 'sem_material' });
    dar('erva_curativa', 2);
    dar('adaga', 25);
    const antes = JSON.stringify(bolsa);
    fazer();
    expect(saida.at(-1)).toMatchObject({ motivo: 'mochila_cheia' });
    expect(JSON.stringify(bolsa)).toBe(antes);
    obter(bolsa.mochila[0]).qtd = 3;
    fazer();
    expect(bolsa.mochila.at(-1)?.itemId).toBe('pocao_vida');
  });
  it('renova em voo, pousa no prazo e restaura a aparência', () => {
    const { estado, ctx, j, dar, usar, saida } = cena();
    const voo = dar('pocao_voo', 2);
    usar(voo);
    expect(noAr(j)).toBe(true);
    estado.tick += ticksDe(25000);
    processarMovimentoClasse(estado, ctx, saida);
    usar(voo);
    estado.tick += ticksDe(6000);
    processarMovimentoClasse(estado, ctx, saida);
    expect(noAr(j)).toBe(true);
    usar(dar('pocao_lobo'));
    expect(modeloDaForma(j, estado.tick)).toBe('forma:lobo');
    estado.tick += ticksDe(24000);
    processarMovimentoClasse(estado, ctx, saida);
    expect(noAr(j)).toBe(false);
    expect(modeloDaForma(j, estado.tick)).toBeNull();
  });
  it('não gasta no próprio jogador, no invisível ou fora de alcance e só enraíza o alvo escolhido', () => {
    const { estado, ctx, j, dar, usar, bolsa } = cena();
    const a = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'g', 4, 5, ctx.balance);
    const b = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'h', 10, 10, ctx.balance);
    estado.entidades.push(a, b);
    const id = dar('pocao_espinhos');
    usar(id);
    usar(id, j.id);
    usar(id, b.id);
    a.invisivelAteTick = 10;
    usar(id, a.id);
    expect(bolsa.mochila).toHaveLength(1);
    a.invisivelAteTick = 0;
    usar(id, a.id);
    expect(a.efeitos.some((e) => e.tipo === 'enraizado')).toBe(true);
    expect(b.efeitos).toHaveLength(0);
    expect(bolsa.mochila).toHaveLength(0);
  });
  it('atinge os dois aliados feridos mais próximos e preserva o frasco sem aliado útil', () => {
    const { estado, ctx, classe, dar, usar, bolsa } = cena();
    const id = dar('pocao_socorro');
    usar(id);
    expect(bolsa.mochila).toHaveLength(1);
    const grupo = [7, 4, 5].map((x) => criarJogador(classe, 'aliado' + String(x), x, 5, ctx.balance));
    grupo.forEach((e) => { e.hp = 1; });
    estado.entidades.push(...grupo);
    usar(id);
    expect(grupo.map((e) => e.hp > 1)).toEqual([false, true, true]);
  });
  it('limita o loot automático sem sumir com o excedente', () => {
    const { estado, ctx, j, bolsa, dar, saida } = cena();
    dar('erva_curativa', 9);
    largarItem(estado, 'erva_curativa', j.x, j.y, saida, 4);
    coletarObjetos(estado, ctx, saida);
    expect(bolsa.mochila.map((i) => i.qtd)).toEqual([10]);
    expect(estado.objetos[0]?.valor).toBe(3);
  });
});

describe('descoberta de receitas', () => {
  it('começa com as quatro receitas de vida e mana e o servidor recusa preparar uma desconhecida', () => {
    const { estado, ctx, j, bolsa, dar, saida } = cena();
    expect([...receitasPocoes.keys()].filter((id) => conheceReceita(bolsa, id))).toEqual([
      'pocao_vida', 'pocao_mana', 'pocao_vida_maior', 'pocao_mana_maior',
    ]);
    dar('minerio_cobre');
    dar('erva_curativa');
    dar('pocao_brisa');
    const antes = JSON.stringify(bolsa);
    const cmd = obter(lerComando({ t: 'prepararPocao', itemId: 'pocao_brisa' }));
    simular(estado, ctx, [{ tick: estado.tick, entidadeId: j.id, cmd }], saida, DT_MS);
    expect(saida).toContainEqual(expect.objectContaining({ t: 'itemRecusado', motivo: 'receita_desconhecida' }));
    expect(JSON.stringify(bolsa)).toBe(antes);
    expect(CONTEUDO.itens.has('receita_pocao_vida')).toBe(false);
  });

  it('aprende ao pisar mesmo com a mochila cheia e deixa no chão as cópias conhecidas', () => {
    const { estado, ctx, j, bolsa, dar, saida } = cena();
    dar('adaga', ctx.balance.inventario.capacidade);
    largarItem(estado, 'receita_pocao_voo', j.x, j.y, saida, 2);
    coletarObjetos(estado, ctx, saida);
    expect(bolsa.receitasPocao).toEqual(['pocao_voo']);
    expect(bolsa.mochila).toHaveLength(ctx.balance.inventario.capacidade);
    expect(saida).toContainEqual(expect.objectContaining({ t: 'receitaAprendida', itemId: 'pocao_voo' }));
    bolsa.mochila = [];
    coletarObjetos(estado, ctx, saida);
    expect(estado.objetos).toMatchObject([{ itemId: 'receita_pocao_voo', valor: 1 }]);
    expect(bolsa.mochila).toHaveLength(0);
    j.filtroLoot = { ...filtroPadrao(ctx.balance.coletaLoot), receitasConhecidas: true };
    coletarObjetos(estado, ctx, saida);
    expect(estado.objetos).toHaveLength(0);
    expect(bolsa.mochila.at(-1)?.itemId).toBe('receita_pocao_voo');
    expect(saida.filter((e) => e.t === 'receitaAprendida')).toHaveLength(1);
  });

  it('guarda para aprender manualmente, preserva duplicatas e respeita a coleta explícita', () => {
    const { estado, ctx, j, bolsa, saida, usar } = cena();
    j.filtroLoot = { ...filtroPadrao(ctx.balance.coletaLoot), aprenderReceitas: false, receitasNovas: false };
    largarItem(estado, 'receita_pocao_lobo', j.x, j.y, saida, 2);
    coletarObjetos(estado, ctx, saida);
    expect(bolsa.mochila).toHaveLength(0);
    pegarLoot(estado, ctx, j, obter(estado.objetos[0]).objetoId, saida);
    expect(conheceReceita(bolsa, 'pocao_lobo')).toBe(false);
    const id = obter(bolsa.mochila[0]).invId;
    usar(id);
    expect(conheceReceita(bolsa, 'pocao_lobo')).toBe(true);
    usar(id);
    expect(saida.at(-1)).toMatchObject({ motivo: 'receita_conhecida' });
    expect(bolsa.mochila).toMatchObject([{ qtd: 1 }]);
  });

  it('preserva a descoberta por personagem na ficha do Mundo e valida a leitura de saves antigos', () => {
    const { estado, ctx, j, bolsa, saida } = cena();
    const reino = obter(CONTEUDO.reinos.get('reino_central'));
    const inicial = obter(fichaNova(ctx, reino, 'guerreiro', 'Nome', 'pers-1'));
    largarItem(estado, 'receita_pocao_brisa', j.x, j.y, saida);
    coletarObjetos(estado, ctx, saida);
    const salva = fichaAtualizada(inicial, j);
    bolsa.receitasPocao?.push('pocao_urso');
    const lida = obter(lerFichaDoMundo(JSON.parse(JSON.stringify(salva)), reino));
    expect(lida.personagem.bolsa.receitasPocao).toEqual(['pocao_brisa']);
    lida.personagem.bolsa.receitasPocao?.push('pocao_brisa', 'pocao_vida', 'nao_existe');
    const volta = obter(conferirPersonagem(lida.personagem, ctx, 'p1', 'u1')).entidade;
    expect(volta.bolsa?.receitasPocao).toEqual(['pocao_brisa']);
    const antiga = obter(conferirPersonagem(inicial.personagem, ctx, 'p2', 'u2')).entidade;
    expect(conheceReceita(obter(antiga.bolsa), 'pocao_brisa')).toBe(false);
    expect(conheceReceita(obter(antiga.bolsa), 'pocao_vida')).toBe(true);
  });

  it('aplica os novos padrões ao filtro antigo e valida a configuração de rede', () => {
    const { ctx } = cena();
    const antigo = filtroPadrao(ctx.balance.coletaLoot);
    delete antigo.aprenderReceitas;
    delete antigo.receitasNovas;
    delete antigo.receitasConhecidas;
    expect(lerFiltroDeLoot(antigo)).toMatchObject({ receitasNovas: true, aprenderReceitas: true, receitasConhecidas: false });
    const filtro = { ...antigo, receitasNovas: true, aprenderReceitas: false, receitasConhecidas: true };
    expect(lerComando({ t: 'filtroLoot', filtro })).toMatchObject({ filtro });
    expect(lerComando({ t: 'filtroLoot', filtro: { ...filtro, aprenderReceitas: 'sim' } })).toBeNull();
  });

  it('a morte de inimigos pode gerar receitas de verdade, respeitando a raridade mínima do chefe', () => {
    const { estado, ctx } = cena();
    const chefe = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'rei', 5, 5, ctx.balance);
    chefe.arquetipo = 'boss';
    const ids: string[] = [];
    for (let i = 0; i < 30; i++) {
      estado.tick = i;
      sortearItensDoAbate(estado, ctx, chefe, (id) => { if (ctx.conteudo.itens.get(id)?.tipo==='receita') ids.push(id); }, 1, 1);
    }
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const receita = obter(ctx.conteudo.itens.get(id));
      expect(receita.tipo).toBe('receita');
      expect(['raro', 'epico', 'lendario']).toContain(receita.raridade);
      expect(receitasPocoes.get(obter(receita.pocaoEnsinada))?.inicial).not.toBe(true);
    }
  });
});

describe('fontes de materiais', () => {
  it('a região oficial recebe fontes extras sem retirar os materiais de missão nem consumir RNG de combate', () => {
    const reino = obter(CONTEUDO.reinos.get('reino_central'));
    const regiao = obter(reino.regioes.find((r) => r.id === 'vila_do_centro'));
    const { estado, ctx } = montarLugar(CONTEUDO, reino, { tipo: 'regiao', regiao }, cena().ctx.modo);
    const antes = { ...estado.rng };
    const fontesDaRegiao = estado.objetos.filter((o) => o.tipo === 'coleta');
    povoarFontes(estado, ctx);
    expect(estado.rng).toEqual(antes);
    expect(estado.objetos).toEqual(expect.arrayContaining(fontesDaRegiao));
    const novas = estado.objetos.filter((o) => o.ref === 'fonte_extra:' + regiao.bioma);
    expect(novas).toHaveLength(8);
    for (const o of novas) expect(estado.objetos.filter((p) => p.x === o.x && p.y === o.y)).toHaveLength(1);
  });
  it('favorece o bioma e concentra recursos de uma dimensão ou chefe sem excluir os demais', () => {
    const contar = (b?: string, d?: string, c?: string) => {
      const rng = criarRng(13);
      return Array.from({ length: 4000 }, () => sortearMaterial(rng, b, d, c)).filter((id) => id === 'flor_de_neve').length;
    };
    const comum = contar();
    expect(contar('neve')).toBeGreaterThan(comum);
    expect(contar('', 'hiemalia')).toBeGreaterThan(3 * comum);
    expect(contar('', '', 'hiemalia')).toBeGreaterThan(contar('', 'hiemalia'));
  });
  it('nasce em masmorra, respeita a cota do chefe e muda de lugar depois do golpe', () => {
    const { estado, ctx, j, saida } = cena();
    const local = { ...ctx, fase: { ...ctx.fase, andar: { numero: 1, total: 2 }, dimensaoDominante: 'hiemalia' } };
    const chefe = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'rei', 7, 7, ctx.balance);
    chefe.arquetipo = 'boss';
    chefe.preset = 'rei_goblin';
    estado.entidades.push(chefe);
    povoarFontes(estado, local);
    povoarFontes(estado, local);
    expect(estado.objetos.filter((o) => o.ref === 'fonte_chefe:rei')).toHaveLength(4);
    expect(new Set(estado.objetos.map((o) => [o.x, o.y].join(','))).size).toBe(16);
    const o = novoObjeto('teste', 'coleta', 4, 5, { itemId: 'minerio_cobre', valor: 1 });
    estado.objetos = [o];
    quebrarEm(estado, ctx, [o], j, saida);
    expect(o.abertoTick).toBeGreaterThan(0);
    expect(j.bolsa?.mochila[0]?.itemId).toBe('minerio_cobre');
    estado.tick = o.abertoTick + ticksDe(ctx.balance.mundo.coleta.renascerS * 1000);
    processarObjetosDoMundo(estado, ctx);
    expect(o.abertoTick).toBe(0);
    expect([o.x, o.y]).not.toEqual([4, 5]);
  });
});

describe('elixires do apotecário', () => {
  it('elixires exclusivos, sem receita nem sorteio e com efeito executável', () => {
    expect(elixires.size).toBe(21);
    for (const [id,f] of elixires) {
      expect(receitasPocoes.has(id)).toBe(false);
      expect(CONTEUDO.itens.get(id)).toMatchObject({ dropavel:false, tipo:'consumivel' });
      if (f.alvo === 'arvore' || f.alvo === 'chao') continue;
      const { estado,ctx,j,bolsa,dar,saida } = cena();
      const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')),'alvo',4,5,ctx.balance);
      estado.entidades.push(alvo);
      usarItem(estado,j,ctx,dar(id),saida,alvo.id);
      expect(bolsa.mochila,id).toHaveLength(0);
      expect(saida.at(-1),id).toMatchObject({ t:'usouItem' });
    }
  });

  it('a seiva exige uma árvore natural próxima e só consome uma dose por recompensa', () => {
    const { estado, ctx, j, dar, saida, bolsa } = cena();
    const p = { x: 6, y: 6 };
    const seiva = dar('elixir_seiva_sagrada', 2);
    expect(CONTEUDO.itens.get('elixir_seiva_sagrada')).toMatchObject({
      nome: 'Seiva sagrada para árvores vivas', valorBase: 10,
      descricao: 'use numa árvore viva natural (Não deve funcionar em árvores vivas criadas pelo jogador)',
    });
    j.nivel = 10;
    usarItem(estado, j, ctx, dar('elixir_bosque'), saida, p);
    expect(estado.entidades[1]).toMatchObject({ nivel: 10, hpMax: 148 });
    usarItem(estado, j, ctx, seiva, saida, p);
    usarItem(estado, j, ctx, dar('elixir_entalhe'), saida, p);
    const guardia = obter(estado.entidades[1]);
    usarItem(estado, j, ctx, seiva, saida, guardia.id);
    expect(guardia).toMatchObject({ nivel: 10, hpMax: 148 });
    guardia.hp -= 10;
    j.nivel++;
    processarElixires(estado, ctx);
    expect(guardia).toMatchObject({ nivel: 11, hpMax: 155, hp: 145 });
    expect(estado.objetos).toHaveLength(0);
    const arvore = criarInimigo(obter(CONTEUDO.presets.get('arvore_viva')), 'natural', 30, 5, ctx.balance);
    arvore.arvore = { tipo: 'pacifica', modo: 'dormindo', proximoTick: 9999, expiraTick: 9999,
      visual: { nome: 'faia_1', x: 5, y: 5, escala: 1 } };
    estado.entidades.push(arvore);
    usarItem(estado, j, ctx, seiva, saida, arvore.id);
    expect(bolsa.mochila.find(i => i.invId === seiva)?.qtd).toBe(2);
    arvore.x = arvore.px = 5;
    usarItem(estado, j, ctx, seiva, saida, { x: 5, y: 5 });
    usarItem(estado, j, ctx, seiva, saida, arvore.id);
    expect(bolsa.mochila.find(i => i.invId === seiva)?.qtd).toBe(1);
    expect(estado.entidades).not.toContain(arvore);
    expect(estado.objetos.filter(o => o.itemId === 'runa_de_fusao')).toHaveLength(1);
    expect(saida.filter(ev => ev.t === 'redemoinhoDeFolhas')).toHaveLength(1);
  });

  it('a árvore nasce na célula indicada, expira em cinco minutos ou vira uma aliada sem prazo', () => {
    const { estado,ctx,j,dar,saida,bolsa } = cena();
    const p = {x:6,y:6};
    const id = dar('elixir_bosque',2);
    expect(lerComando({ t:'usarItem',invId:id,alvo:p })).toEqual({ t:'usarItem',invId:id,alvo:p });
    usarItem(estado,j,ctx,id,saida,{x:100,y:100});
    expect(bolsa.mochila[0]?.qtd).toBe(2);
    usarItem(estado,j,ctx,id,saida,p);
    expect(estado.entidades[1]).toMatchObject({ ...p,arvore:{plantada:true} });
    estado.tick += ticksDe(300_000);
    processarElixires(estado,ctx);
    expect(estado.entidades).toHaveLength(1);
    usarItem(estado,j,ctx,id,saida,p);
    usarItem(estado,j,ctx,dar('elixir_entalhe'),saida,p);
    const guardia = obter(estado.entidades[1]);
    expect(guardia.invocacao).toMatchObject({ donoId:j.id,expiraTick:Number.MAX_SAFE_INTEGER });
    expect(podeFerir(guardia,j,ctx.modo)).toBe(false);
    const monstro = criarInimigo(obter(CONTEUDO.presets.get('goblin')),'alvo',7,6,ctx.balance);
    estado.entidades.push(monstro);
    for (let i=0;i<180;i++) simular(estado,ctx,[],saida,DT_MS);
    expect(saida.some(ev => ev.t === 'acaoIniciada' && ev.atorId === guardia.id)).toBe(true);
  });

  it('bonecos preservam vida e não atacam por 20 segundos', () => {
    const { estado,ctx,j,dar,saida } = cena();
    const inimigos = [4,5].map(x => criarInimigo(obter(CONTEUDO.presets.get('goblin')),String(x),x,5,ctx.balance));
    estado.entidades.push(...inimigos);
    const antes = inimigos.map(e => e.hp);
    usarItem(estado,j,ctx,dar('elixir_palha'),saida,'4');
    expect(inimigos.map(e => e.hp)).toEqual(antes);
    j.autoAtaque = false;
    for (let i=0;i<120;i++) simular(estado,ctx,[],saida,DT_MS);
    expect(inimigos.every(e => !!e.bonecoAte && !e.acao)).toBe(true);
    estado.tick = ticksDe(20_000);
    processarElixires(estado,ctx);
    expect(inimigos.some(e => e.bonecoAte)).toBe(false);
  });

  it('portal em si leva o grupo ao extremo de um mapa pequeno em três segundos', () => {
    const { estado,ctx,j,dar,saida } = cena();
    const amigo = criarJogador(obter(CONTEUDO.classes.get('mago')),'b',3,4,ctx.balance);
    const outro = criarJogador(obter(CONTEUDO.classes.get('mago')),'c',3,6,ctx.balance);
    amigo.grupo = j.grupo = 'party';
    estado.entidades.push(amigo,outro);
    usarItem(estado,j,ctx,dar('elixir_abismo'),saida,j.id);
    expect(amigo.quedaPortal?.fim).toBe(ticksDe(3000));
    expect(outro.quedaPortal).toBeUndefined();
    estado.tick = ticksDe(3000)-1;
    processarElixires(estado,ctx);
    expect(j.x).toBe(3);
    estado.tick++;
    processarElixires(estado,ctx);
    expect(j.x).toBe(10);
    expect(amigo.x).toBe(10);
    expect(j.y).not.toBe(amigo.y);
  });
});
