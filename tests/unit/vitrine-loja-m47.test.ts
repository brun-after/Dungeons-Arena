import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Comercio } from '../../server/comercio';
import { fatorDaOferta,quantidadeInicial } from '../../src/progression/estoques';
import { sortearItem } from '../../src/progression/sorteio';
import { textoDaRenovacao } from '../../src/ui/vitrine-loja';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { conferirBancas } from '../../src/mundo/partida-mercador';
import { ticksDe } from '../../src/core/tempo';
// Marco 47 (20/11/2026, D-190): a vitrine de armadura gerada das lojas — determinística pela semente e pela rodada,
// renovada a cada três dias do Mundo, com todos os propósitos, preço pela raridade, pelo grau e pelos efeitos.

import { describe, expect, it, vi } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { aplicarEstoqueDaDungeon, marcarVitrinesDaVila, rodadaDaLoja } from '../../src/mundo/lojas-mundo';
import { territorioDoLugar } from '../../src/mundo/reino';
import { RARIDADES } from '../../src/modos/modo';
import { lerIdItemGerado } from '../../src/progression/gerar-item';
import { ehPecaDeArmadura } from '../../src/progression/graus';
import { precoDoItem } from '../../src/progression/itens-progressao';
import { comprar, estoqueDaLoja, vender } from '../../src/progression/loja';
import { periodoDaRodada, ticksAteRenovar, vitrineDaLoja } from '../../src/progression/vitrine';
import { lerSorteioDePecas, precoDaPeca } from '../../src/progression/sorteio-pecas';
import { novoObjeto } from '../../src/world/objetos';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome = 'dado'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const VILA = obter(CONTEUDO.sorteio.perfis.get(CONTEUDO.sorteio.lojas.perfilVila), 'perfil da vila');
const PROPOSITOS = [...CONTEUDO.pecas.propositos.keys()];
const indiceDe = (r: string) => RARIDADES.indexOf(r as (typeof RARIDADES)[number]);

function cena(ref: string | null = null) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 17, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'j', 3, 3, ctx.balance);
  estado.entidades.push(j);
  const loja = novoObjeto('loja', 'loja', 3, 3, { ref, itens: ['pocao_vida', 'elmo_ferro'] });
  estado.objetos.push(loja);
  j.interacao = { tipo: 'loja', objetoId: loja.objetoId, ateTick: 9_999_999 };
  const eventos: EventoSimulacao[] = [];
  return { ctx, estado, j, b: obter(j.bolsa), loja, eventos };
}

describe('livros de habilidade', () => {
  const escombros = [...CONTEUDO.itens.values()].filter(i => i.ensina?.startsWith('telecinese_')).map(i => i.id);

  it('os dez livros de escombros podem cair no sorteio normal de loot', () => {
    const { estado, ctx } = cena();
    expect(escombros).toHaveLength(10);
    const faltam = new Set(escombros);
    for (let i = 0; i < 30_000 && faltam.size; i++) {
      const item = sortearItem(estado, ctx, true, 20);
      if (item) faltam.delete(item.id);
    }
    expect([...faltam]).toEqual([]);
  });

  it('sorteia três livros distintos de todo o catálogo sem reservar vagas nem consumir o RNG de combate', () => {
    const { estado, ctx, loja } = cena('mercado');
    const rng = { ...estado.rng };
    const vistos = new Set<string>();
    let semEscombros = 0;
    for (let rodada = 0; rodada < 160; rodada++) {
      loja.abertura = rodada;
      const livros = estoqueDaLoja(estado, ctx, loja).filter(id => CONTEUDO.itens.get(id)?.ensina);
      expect(livros).toHaveLength(3);
      if (!livros.some(id => escombros.includes(id))) semEscombros++;
      for (const id of livros) vistos.add(id);
    }
    expect(semEscombros).toBeGreaterThan(0);
    expect(semEscombros).toBeLessThan(160);
    expect(vistos.size).toBeGreaterThan(100);
    expect(estado.rng).toEqual(rng);
  });
});

describe('vitrine de armadura (D-190)', () => {
  it('lê data/equipamento-sorteio.json sem erros e recusa perfil inexistente', () => {
    expect(CONTEUDO.sorteio.lojas.oficios).toContain('ferreiro');
    expect(lerSorteioDePecas({ perfis: {}, lojas: { oficios: [], semOficio: false, perfilVila: 'x', perfilDungeon: 'x', preco: {} }, loot: {} }).erros.length).toBeGreaterThan(0);
  });

  it('é determinística na rodada e muda na seguinte', () => {
    const c = cena();
    const a = vitrineDaLoja(c.estado, c.ctx, c.loja);
    expect(a).toHaveLength(VILA.quantidade);
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).toEqual(a);
    const periodo = periodoDaRodada(c.ctx);
    expect(periodo).toBe(ticksDe(3 * duracaoDoCiclo(c.ctx.balance.mundo.ciclo)));
    const faltam = obter(ticksAteRenovar(c.estado, c.ctx, c.loja), 'renovação');
    expect(faltam).toBeGreaterThan(0);
    expect(faltam).toBeLessThanOrEqual(periodo);
    c.estado.tick += faltam - 1;
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).toEqual(a);
    c.estado.tick += 1;
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).not.toEqual(a);
  });

  it('cada rodada traz só armadura gerada, de todos os propósitos, até raro e na faixa de nível', () => {
    const c = cena();
    const periodo = periodoDaRodada(c.ctx);
    for (let rodada = 0; rodada < 30; rodada++) {
      c.estado.tick = rodada * periodo;
      const ids = vitrineDaLoja(c.estado, c.ctx, c.loja);
      expect(new Set(ids).size).toBe(ids.length);
      const itens = ids.map((id) => obter(CONTEUDO.itens.get(id), id));
      expect(new Set(itens.map((i) => i.peca?.proposito))).toEqual(new Set(PROPOSITOS));
      for (const i of itens) {
        expect(ehPecaDeArmadura(i.slotPadrao)).toBe(true);
        expect(indiceDe(i.raridade)).toBeLessThanOrEqual(indiceDe('raro'));
        const nivel = obter(lerIdItemGerado(i.id), i.id).nivel;
        expect(nivel).toBeGreaterThanOrEqual(1);
        expect(nivel).toBeLessThanOrEqual(1 + VILA.folgaNivel[1]);
      }
      // A lista fixa continua à venda junto com a vitrine.
      expect(estoqueDaLoja(c.estado, c.ctx, c.loja)).toEqual(expect.arrayContaining(['pocao_vida', 'elmo_ferro', ...ids]));
    }
  });

  it('só as lojas com ofício de armadura têm vitrine', () => {
    expect(vitrineDaLoja(cena('ferreiro').estado, cena('ferreiro').ctx, cena('ferreiro').loja)).toHaveLength(VILA.quantidade);
    const m = cena('mercado');
    expect(vitrineDaLoja(m.estado, m.ctx, m.loja)).toEqual([]);
    const a = cena('alquimista');
    expect(vitrineDaLoja(a.estado, a.ctx, a.loja)).toEqual([]);
  });

  it('no Mundo, a sala marca o ferreiro com a rodada e o nível da região', () => {
    const c = cena('ferreiro');
    const mercado = novoObjeto('mercado', 'loja', 4, 4, { ref: 'mercado' });
    c.estado.objetos.push(mercado);
    marcarVitrinesDaVila(c.estado.objetos, c.ctx, 7, [10, 14]);
    expect(c.loja).toMatchObject({ vitrine: CONTEUDO.sorteio.lojas.perfilVila, rodadaVitrine: 7, nivelVitrine: 12 });
    expect(mercado.vitrine).toBeUndefined();
    const rodada7 = vitrineDaLoja(c.estado, c.ctx, c.loja);
    for (const id of rodada7) expect(obter(lerIdItemGerado(id), id).nivel).toBeGreaterThanOrEqual(12 + VILA.folgaNivel[0]);
    // O tick não muda a vitrine marcada; a rodada seguinte, sim.
    c.estado.tick += periodoDaRodada(c.ctx) * 3;
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).toEqual(rodada7);
    expect(ticksAteRenovar(c.estado, c.ctx, c.loja)).toBeNull();
    marcarVitrinesDaVila(c.estado.objetos, c.ctx, 8, [10, 14]);
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).not.toEqual(rodada7);
  });

  it('a loja da dungeon traz três peças equipáveis e duas para crescer, renovadas com o estoque', () => {
    const reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
    const d = { id: 'teste_dungeon', nivel: 30 };
    const c = cena();
    aplicarEstoqueDaDungeon(c.estado.objetos, c.ctx, territorioDoLugar(reino, d.id), d, 100);
    const rodada = vitrineDaLoja(c.estado, c.ctx, c.loja);
    const perfil = obter(CONTEUDO.sorteio.perfis.get(CONTEUDO.sorteio.lojas.perfilDungeon), 'perfil da dungeon');
    expect(rodada).toHaveLength(perfil.quantidade);
    expect(rodada.filter(id=>obter(CONTEUDO.itens.get(id)).nivelMinimo<=d.nivel)).toHaveLength(3);
    expect(rodada.every(id=>obter(CONTEUDO.itens.get(id)).raridade!=='lendario')).toBe(true);
    expect(c.loja.itens).toContain('pergaminho_retorno');
    aplicarEstoqueDaDungeon(c.estado.objetos, c.ctx, territorioDoLugar(reino, d.id), d, 101);
    expect(vitrineDaLoja(c.estado, c.ctx, c.loja)).not.toEqual(rodada);
  });

  it('o preço sobe com a raridade, o grau e os efeitos', () => {
    const c = cena();
    const r = CONTEUDO.sorteio;
    for (let rodada = 0; rodada < 10; rodada++) {
      c.estado.tick = rodada * periodoDaRodada(c.ctx);
      for (const id of vitrineDaLoja(c.estado, c.ctx, c.loja)) {
        const item = obter(CONTEUDO.itens.get(id), id);
        const p = obter(item.peca, 'perfil');
        const esperado = Math.round(item.valorBase * r.lojas.preco.multRaridade[item.raridade] * (1 + (r.lojas.preco.porGrauPct * p.grau) / 100) * (1 + (r.lojas.preco.porEfeitoPct * p.efeitos.length) / 100));
        expect(precoDaPeca(r, item)).toBe(esperado);
        expect(precoDaPeca(r, item)).toBeGreaterThanOrEqual(item.valorBase);
      }
    }
    const pocao = obter(CONTEUDO.itens.get('pocao_vida'), 'poção');
    expect(precoDaPeca(r, pocao)).toBe(pocao.valorBase);
  });

  it('compra a peça da vitrine pelo preço e recusa a de outra rodada sem cobrar', () => {
    const c = cena();
    c.b.ouro = 1_000_000;
    const [id] = vitrineDaLoja(c.estado, c.ctx, c.loja);
    const item = obter(CONTEUDO.itens.get(obter(id)), 'peça');
    const preco = precoDoItem(item, c.j, c.ctx);
    comprar(c.estado, c.ctx, c.j, item.id, c.eventos);
    expect(c.b.ouro).toBe(1_000_000 - preco);
    expect(c.b.mochila.some((m) => m.itemId === item.id)).toBe(true);
    expect(c.eventos).toContainEqual(expect.objectContaining({ t: 'comprou', itemId: item.id, preco }));
    // Na rodada seguinte, a peça antiga sai do estoque: a compra é recusada e nada é cobrado.
    c.estado.tick += obter(ticksAteRenovar(c.estado, c.ctx, c.loja), 'renovação');
    expect(estoqueDaLoja(c.estado, c.ctx, c.loja)).not.toContain(item.id);
    const ouro = c.b.ouro;
    comprar(c.estado, c.ctx, c.j, item.id, c.eventos);
    expect(c.b.ouro).toBe(ouro);
    expect(c.b.mochila.filter((m) => m.itemId === item.id)).toHaveLength(1);
  });
});

describe('estoque do Mundo', () => {
  it('o mercado mantém os livros durante três dias e o contador acompanha a virada', () => {
    const { ctx, estado, loja } = cena('mercado');
    const dia = duracaoDoCiclo(ctx.balance.mundo.ciclo);
    const agora = vi.spyOn(Date, 'now');
    const ver = (ms: number) => {
      agora.mockReturnValue(ms);
      marcarVitrinesDaVila([loja], ctx, rodadaDaLoja(ms, ctx.balance.mundo), [1, 10]);
      return estoqueDaLoja(estado, ctx, loja).filter(id => CONTEUDO.itens.get(id)?.ensina);
    };
    try {
      const antes = ver(0);
      expect(ver(dia)).toEqual(antes);
      expect(ver(3 * dia - 1000)).toEqual(antes);
      expect(textoDaRenovacao(estado, ctx, loja)).toBe('Renova em 1 s');
      expect(ver(3 * dia)).not.toEqual(antes);
      expect(textoDaRenovacao(estado, ctx, loja)).toBe('Renova em 2 h');
    } finally {
      agora.mockRestore();
    }
  });

  it('trocar o vendedor da rota preserva livros e saldo até o terceiro amanhecer', () => {
    const { estado, ctx, loja } = cena('errante');
    const dia = duracaoDoCiclo(ctx.balance.mundo.ciclo);
    conferirBancas(estado, ctx, 0);
    const antes = estoqueDaLoja(estado, ctx, loja);
    obter(loja.lote).vendidos.pocao_vida = 1;
    const banca = () => obter(estado.objetos.find(o => o.tipo === 'loja'));
    conferirBancas(estado, ctx, dia);
    expect(banca()).not.toBe(loja);
    expect(estoqueDaLoja(estado, ctx, banca())).toEqual(antes);
    expect(banca().lote?.vendidos.pocao_vida).toBe(1);
    conferirBancas(estado, ctx, 3 * dia);
    expect(banca().lote?.vendidos).toEqual({});
    expect(estoqueDaLoja(estado, ctx, banca())).not.toEqual(antes);
  });

  it('conta cada jogador uma vez na semana anterior e compartilha o saldo por loja', () => {
    let agora = 1_800_000_000_000;
    const {ctx} = cena();
    const comercio = new Comercio(ctx.balance.mundo.lojaDungeon,() => agora);
    for (let i=0;i<11;i++) comercio.registrar(String(i));
    comercio.registrar('1');
    agora += 7*86400000;
    comercio.registrar('12');
    const lote = comercio.lote('a',1);
    expect(lote.ativos).toBe(11);
    expect(RARIDADES.map(r => quantidadeInicial(lote.ativos,r))).toEqual([8,7,6,5,4,3]);
    expect(quantidadeInicial(0,'ultima')).toBe(1);
    lote.vendidos.x = 5;
    expect(comercio.lote('a',1).vendidos.x).toBe(5);
    expect(comercio.lote('b',1).vendidos.x).toBeUndefined();
    expect(comercio.lote('a',2).vendidos.x).toBeUndefined();
  });
  // 23/12/2026 (D-231): o arquivo cortado no meio (a VM caiu) não impede o servidor de subir.
  it('o arquivo estragado fica guardado ao lado e as lojas recomeçam; outro erro de leitura aparece', async () => {
    const {ctx} = cena(), dir = mkdtempSync(join(tmpdir(),'comercio-')), arquivo = join(dir,'comercio.json');
    const novo = () => new Comercio(ctx.balance.mundo.lojaDungeon,() => 1_800_000_000_000,dir);
    try {
      for (const estragado of ['{"lojas":[["a",{"ati','{}','null']) {
        writeFileSync(arquivo,estragado);
        const c = novo();
        await c.carregar();
        expect(c.lote('a',1).vendidos).toEqual({});
        expect(readdirSync(dir)).toEqual(['comercio-estragado-1800000000000.json']);
        expect(readFileSync(join(dir,'comercio-estragado-1800000000000.json'),'utf8')).toBe(estragado);
        rmSync(join(dir,'comercio-estragado-1800000000000.json'));
      }
      const c = novo();
      c.lote('a',1).vendidos.x = 3;
      await c.salvar();
      const depois = novo();
      await depois.carregar();
      expect(depois.lote('a',1).vendidos.x).toBe(3);
      rmSync(arquivo);
      mkdirSync(arquivo);
      await expect(novo().carregar()).rejects.toThrow();
    } finally { rmSync(dir,{recursive:true,force:true}); }
  });
  it('não debita compras recusadas, esgota e aceita revenda por três minutos', () => {
    const {ctx,estado,loja,j,b,eventos} = cena('errante');
    loja.lote = { ativos:0,rodada:9,vendidos:{} };
    b.ouro = 0;
    comprar(estado,ctx,j,'pocao_vida',eventos);
    expect(loja.lote.vendidos).toEqual({});
    b.ouro = 10000;
    comprar(estado,ctx,j,'pocao_vida',eventos);
    const depois = b.ouro;
    comprar(estado,ctx,j,'pocao_vida',eventos);
    expect(b.ouro).toBe(depois);
    expect(eventos.at(-1)).toMatchObject({ t:'itemRecusado',motivo:'fora_do_estoque' });
    b.mochila.push({ itemId:'lenha',invId:'madeira',qtd:1,ref:null });
    vender(estado,ctx,j,'madeira',eventos);
    expect(eventos.at(-1)).toMatchObject({ motivo:'nao_vendavel' });
    const id = obter(b.mochila.find(i => i.itemId === 'pocao_vida')).invId;
    vender(estado,ctx,j,id,eventos);
    expect(loja.revendas?.[0]?.qtd).toBe(1);
    comprar(estado,ctx,j,'pocao_vida',eventos);
    expect(loja.revendas?.[0]?.qtd).toBe(0);
    vender(estado,ctx,j,obter(b.mochila.find(i => i.itemId === 'pocao_vida')).invId,eventos);
    estado.tick += ticksDe(180_000);
    comprar(estado,ctx,j,'pocao_vida',eventos);
    expect(eventos.at(-1)).toMatchObject({ motivo:'fora_do_estoque' });
    const fatores = Array.from({ length:3000 },(_,i) => fatorDaOferta(loja,String(i),1.5));
    expect([Math.min(...fatores),Math.max(...fatores)]).toEqual([.9,1.4]);
  });
  it('apotecário só oferece frascos e receitas, com rotação por rodada', () => {
    const {ctx,loja} = cena('alquimista');
    marcarVitrinesDaVila([loja],ctx,4,[1,10]);
    const antes = [...loja.itens];
    expect(antes.filter(i => i.startsWith('elixir_'))).toHaveLength(7);
    expect(antes).toContain('elixir_seiva_sagrada');
    expect(antes.filter(i => i.startsWith('receita_'))).toHaveLength(8);
    marcarVitrinesDaVila([loja],ctx,4,[1,10]);
    expect(loja.itens).toEqual(antes);
    marcarVitrinesDaVila([loja],ctx,15,[1,10]);
    expect(loja.itens).not.toEqual(antes);
    expect(loja.itens).toContain('elixir_seiva_sagrada');
  });
});
