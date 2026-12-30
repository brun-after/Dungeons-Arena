import { criarPortais } from '../../src/progression/preparo-pocao';
// 06/12/2026 (D-218): o filtro de loot, a lista de loots próximos, o prazo do drop de abate, o NPC aliado, o portal
// visto só pelos aliados e o painel Acampamentos (a saúde, o ataque, a projeção e a ida por 3 fragmentos).
import { describe, expect, it } from 'vitest';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { lerMensagemCliente } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { abateDeNpc, ehNpcAliado, fatorDoNpcAliado } from '../../src/entities/npc-aliado';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { gastarFragmentos, idaAoAcampamento, registrarGolpeNoAcampamento, resumoDoAcampamento, resumoDosAcampamentos } from '../../src/mundo/painel-acampamentos';
import { PortaisTemporarios, sincronizarPortais } from '../../src/mundo/portais-temporarios';
import { atingirDefesa, defenderAcampamento } from '../../src/mundo/saques';
import { aliadoDoEscudo } from '../../src/mundo/selos';
import { barracasNoChao, definirAcesso } from '../../src/mundo/acampamento-party';
import { novoObjeto } from '../../src/world/objeto-novo';
import { entraNoFiltro, filtroPadrao, lerFiltroDeLoot, pegarLoot } from '../../src/progression/filtro-loot';
import { coletarObjetos, largarItem } from '../../src/world/objetos';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const SALA = ['############', ...Array.from({ length: 8 }, () => '#..........#'), '############'];

function cena(modo = 'mundo') {
  const ctx = contexto(faseDeTexto(SALA), undefined, modo);
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = CONTEUDO.classes.get('mago');
  if (!classe) throw new Error('classe');
  const eu = criarJogador(classe, 'p1', 2, 2, ctx.balance);
  eu.nivel = 20;
  if (eu.bolsa) eu.bolsa.personagemId = 'pers1';
  estado.entidades.push(eu);
  return { ctx, estado, eu };
}

const item = (id: string) => {
  const i = CONTEUDO.itens.get(id);
  if (!i) throw new Error(id);
  return i;
};

describe('o filtro de loot (D-218)', () => {
  it('pega magias novas, equipamentos na faixa de nível e até uma pilha do mesmo', () => {
    const { ctx, eu } = cena();
    expect(entraNoFiltro(ctx, eu, item('livro_feixe_sagrado'), null)).toBe(true);
    eu.bolsa?.conhecidas.push({ id: 'feixe_sagrado', rank: 1, caminhos: [] });
    expect(entraNoFiltro(ctx, eu, item('livro_feixe_sagrado'), null)).toBe(false);
    expect(entraNoFiltro(ctx, eu, item('paves_do_campanario'), null)).toBe(true); // nível 24, o meu é 20
    expect(entraNoFiltro(ctx, eu, item('espada_curta'), null)).toBe(false); // nível 1: abaixo da faixa
    const bolsa = eu.bolsa;
    if (!bolsa) throw new Error('bolsa');
    bolsa.mochila = [];
    bolsa.mochila.push({ invId: 'a', itemId: 'pocao_vida', qtd: 10, ref: null });
    expect(entraNoFiltro(ctx, eu, item('pocao_vida'), null)).toBe(false);
    bolsa.mochila.push({ invId: 'b', itemId: 'fragmento_portal', qtd: 9, ref: null });
    expect(entraNoFiltro(ctx, eu, item('fragmento_portal'), null)).toBe(true);
    bolsa.mochila[1] = { invId: 'b', itemId: 'fragmento_portal', qtd: 10, ref: null };
    expect(entraNoFiltro(ctx, eu, item('fragmento_portal'), null)).toBe(false);
  });

  it('o filtro do jogador vale e, fora do Mundo, tudo entra', () => {
    const { ctx, eu } = cena();
    eu.filtroLoot = { ...filtroPadrao(ctx.balance.coletaLoot), equipamentos: false };
    expect(entraNoFiltro(ctx, eu, item('paves_do_campanario'), null)).toBe(false);
    const campanha = cena('campanha');
    expect(entraNoFiltro(campanha.ctx, campanha.eu, item('espada_curta'), null)).toBe(true);
  });

  it('pisar não pega o que está fora do filtro; a lista pega de perto', () => {
    const { ctx, estado, eu } = cena();
    const saida: EventoSimulacao[] = [];
    largarItem(estado, 'espada_curta', eu.x, eu.y, saida);
    coletarObjetos(estado, ctx, saida);
    expect(estado.objetos).toHaveLength(1);
    const objetoId = estado.objetos[0]?.objetoId ?? '';
    eu.x = eu.y = 9; // longe demais
    pegarLoot(estado, ctx, eu, objetoId, saida);
    expect(estado.objetos).toHaveLength(1);
    eu.x = eu.y = 4;
    pegarLoot(estado, ctx, eu, objetoId, saida);
    expect(estado.objetos).toHaveLength(0);
    expect(eu.bolsa?.mochila.some((m) => m.itemId === 'espada_curta')).toBe(true);
  });

  it('o filtro e o pegar passam pelo protocolo; o filtro torto é recusado', () => {
    const f = filtroPadrao(cena().ctx.balance.coletaLoot);
    expect(lerFiltroDeLoot(f)).toEqual(f);
    expect(lerFiltroDeLoot({ ...f, limite: -1 })).toBeNull();
    const msg = (cmd: unknown) => lerMensagemCliente(JSON.stringify({ t: 'cmd', pacote: { sessaoId: 's', epocaSala: 0, seq: 1, tickCliente: 0, cmd } }));
    expect(msg({ t: 'filtroLoot', filtro: f }).ok).toBe(true);
    expect(msg({ t: 'pegarLoot', objetoId: 'd:3' }).ok).toBe(true);
    expect(msg({ t: 'filtroLoot', filtro: { ...f, materiais: 'sim' } }).ok).toBe(false);
  });
});

describe('o NPC aliado (D-218)', () => {
  it('recebe e causa 10% do dano contra inimigos; o abate só dele é de NPC', () => {
    const { ctx, estado, eu } = cena();
    const preset = [...CONTEUDO.presets.values()].find((p) => !p.invocacao);
    if (!preset) throw new Error('preset');
    const npc = criarInimigo(preset, 'encontro-1', 3, 3, ctx.balance);
    npc.equipe = eu.equipe;
    const monstro = criarInimigo(preset, 'm1', 5, 5, ctx.balance);
    estado.entidades.push(npc, monstro);
    expect(ehNpcAliado(estado, npc)).toBe(true);
    expect(ehNpcAliado(estado, monstro)).toBe(false);
    expect(fatorDoNpcAliado(estado, ctx, monstro, npc)).toBeCloseTo(0.1);
    expect(fatorDoNpcAliado(estado, ctx, npc, monstro)).toBeCloseTo(0.1);
    expect(fatorDoNpcAliado(estado, ctx, eu, monstro)).toBe(1);
    monstro.participacao = [{ id: npc.id, tick: estado.tick }];
    expect(abateDeNpc(estado, ctx, monstro, npc)).toBe(true);
    monstro.participacao.push({ id: eu.id, tick: estado.tick });
    expect(abateDeNpc(estado, ctx, monstro, npc)).toBe(false);
  });
});

describe('o Portal temporário só para aliados (D-218)', () => {
  it('a ponta vai só a quem abriu e ao grupo dele', () => {
    const { ctx, estado, eu } = cena();
    const classe = CONTEUDO.classes.get('mago');
    if (!classe) throw new Error('classe');
    const outro = criarJogador(classe, 'p2', 3, 2, ctx.balance);
    if (outro.bolsa) outro.bolsa.personagemId = 'pers2';
    estado.entidades.push(outro);
    const portais = new PortaisTemporarios();
    portais.abrir('conta1', null, [{ lugar: 'aqui', x: 4, y: 4 }, { lugar: 'la', x: 1, y: 1 }], 10_000, 'pers1');
    sincronizarPortais(estado, ctx, portais, 'aqui', 0);
    expect(recortarPorInteresse(estado, eu.id, 30).objetos.some((o) => o.tipo === 'portal_temporario')).toBe(true);
    expect(recortarPorInteresse(estado, outro.id, 30).objetos.some((o) => o.tipo === 'portal_temporario')).toBe(false);
  });

  it('dura 30 s', () => {
    expect(cena().ctx.balance.mundo.portalTemporario.duracaoS).toBe(30);
  });
});

describe('o painel Acampamentos (D-218)', () => {
  const acampamento = (): AcampamentoDaFicha => ({ regiao: 'campos_do_oeste', x: 10, y: 12, ateMs: 1e12, acesoAteMs: 0, caixa: { itens: [], ouro: 0 }, circulo: 12, grau: 0 });

  it('a saúde cai com os golpes e a projeção divide o que resta pelo ritmo', () => {
    const { ctx } = cena();
    const a = acampamento();
    expect(resumoDoAcampamento(a, 0, ctx)).toMatchObject({ saudePct: 100, atacado: false, resisteMs: null });
    for (let t = 0; t <= 10_000; t += 1000) atingirDefesa(a, undefined, 8, false, t); // 1 por golpe, 11 golpes
    const r = resumoDoAcampamento(a, 10_000, ctx);
    expect(r.atacado).toBe(true);
    expect(r.circulo).toBe(1);
    expect(r.saudePct).toBe(8);
    expect(r.resisteMs).toBe(Math.round(1 / (11 / 10_000)));
    expect(resumoDoAcampamento(a, 30_000, ctx).atacado).toBe(false);
  });

  it('a barraca acompanha a defesa do dono, mesmo com acampamento próprio na mesma região', () => {
    const { ctx } = cena();
    const reino = CONTEUDO.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const eu = fichaNova(ctx, reino, 'mago', 'Lua', 'm');
    const host = fichaNova(ctx, reino, 'mago', 'Sol', 'h');
    if (!eu || !host) throw new Error('fichas');
    const a = host.acampamento = acampamento();
    eu.acampamento = { ...acampamento(), x: 2 };
    eu.barraca = { dono: 'h', grupo: 'g', regiao: a.regiao, x: a.x, y: a.y };
    const dono = { chave: 'h', nome: 'Sol' }, membro = { chave: 'm', nome: 'Lua' };
    a.compartilhado = { grupo:'g', usuarios:[], bau:{ itens:[], ouro:0 }, mesclados:['m'], barracas:[{ dono:'m', nome:'Lua', dx:2,dy:0 }] };
    definirAcesso(a, 'g', dono, membro, 'bau');
    atingirDefesa(a, undefined, 8, false, 500);
    const ler = () => resumoDosAcampamentos(eu, 600, ctx, { ficha: host, jogador: 'AB12' });
    expect(ler()[1]).toEqual({ ...resumoDoAcampamento(a, 600, ctx), mescla:true, barraca: true, destino: 'barraca:h:' + a.regiao, cor: 'hsl(198 78% 68%)', criador: 'Sol', dono: { jogador: 'AB12', personagem: 'Sol' } });
    definirAcesso(a, 'g', dono, membro, 'nenhum');
    expect(ler()).toHaveLength(1);
  });

  it('o golpe sem perda também marca o ataque', () => {
    const { ctx } = cena();
    const a = acampamento();
    registrarGolpeNoAcampamento(a, 500, 0);
    expect(resumoDoAcampamento(a, 1000, ctx)).toMatchObject({ atacado: true, resisteMs: null });
  });

  it('cria um lote de portais com pilhas separadas e não perde fragmentos na recusa', () => {
    const { ctx, estado, eu } = cena();
    if (!eu.bolsa) throw new Error('bolsa');
    eu.bolsa.mochila = [2, 5].map((qtd, i) => ({ invId: 'f' + String(i), itemId: 'fragmento_portal', qtd, ref: null }));
    const eventos: EventoSimulacao[] = [];
    const antes = structuredClone(eu.bolsa);
    for (const n of [0, -1, 1.5, 3]) criarPortais(estado, eu, ctx, n, eventos);
    expect(eu.bolsa).toEqual(antes);
    criarPortais(estado, eu, ctx, 2, eventos);
    expect(eventos.at(-1)).toMatchObject({ t: 'portaisCriados', qtd: 2 });
    expect(eu.bolsa.mochila).toMatchObject([{ itemId: 'fragmento_portal', qtd: 1 }, { itemId: 'portal_temporario', qtd: 2 }]);
  });

  it('ir a um acampamento custa 3 fragmentos e não sai de dungeon', () => {
    const { ctx, eu } = cena();
    const reino = CONTEUDO.reinos.get('reino_central');
    if (!reino || !eu.bolsa) throw new Error('reino');
    const ficha = fichaNova(ctx, reino, 'mago', 'Eu', 'pers1');
    if (!ficha) throw new Error('ficha');
    ficha.acampamento = acampamento();
    eu.bolsa.mochila = [{ invId: 'f', itemId: 'fragmento_portal', qtd: 2, ref: null }];
    expect(idaAoAcampamento(ficha, eu, 'campos_do_oeste', 0, true, ctx)).toBe('sem_item');
    eu.bolsa.mochila = [{ invId: 'f', itemId: 'fragmento_portal', qtd: 4, ref: null }];
    expect(idaAoAcampamento(ficha, eu, 'campos_do_oeste', 0, false, ctx)).toBe('portal_dungeon');
    expect(idaAoAcampamento(ficha, eu, 'outra', 0, true, ctx)).toBe('destino_invalido');
    expect(idaAoAcampamento(ficha, eu, 'campos_do_oeste', 0, true, ctx)).toEqual({ regiao: 'campos_do_oeste', x: 10, y: 12 });
    gastarFragmentos(eu, ctx.balance.mundo.portalTemporario.fragmentosAcampamento);
    expect(eu.bolsa.mochila).toEqual([{ invId: 'f', itemId: 'fragmento_portal', qtd: 1, ref: null }]);
  });

  it('as ações do painel passam pela leitura', () => {
    expect(lerAcaoDoMundo({ a: 'acampamentos', op: 'ver' })).toEqual({ a: 'acampamentos', op: 'ver' });
    expect(lerAcaoDoMundo({ a: 'acampamentos', op: 'ir', regiao: 'x' })).toEqual({ a: 'acampamentos', op: 'ir', regiao: 'x' });
    expect(lerAcaoDoMundo({ a: 'acampamentos', op: 'ir' })).toBeNull();
  });
});

describe('acampamento entre personagens da mesma conta e PvP (D-218)', () => {
  it('o personagem da mesma conta (aliados) é aliado do escudo; o estranho não', () => {
    const { estado, eu } = cena();
    const fogo = novoObjeto('f', 'fogueira', 6, 6, { ref: 'acampamento:outro', protecao: { circulo: true, selos: [], aliados: ['pers1'] } });
    estado.objetos.push(fogo);
    expect(aliadoDoEscudo(estado, fogo, eu)).toBe(true);
    fogo.protecao = { circulo: true, selos: [] };
    expect(aliadoDoEscudo(estado, fogo, eu)).toBe(false);
  });

  it('sem PvP no lugar, o acampamento não revida o jogador que o golpeou', () => {
    const { ctx, estado, eu } = cena();
    const a: AcampamentoDaFicha = { regiao: 'r', x: 6, y: 6, ateMs: 1e12, acesoAteMs: 0, caixa: { itens: [], ouro: 0 }, circulo: 12, grau: 0, selos: [{ tipo: 'brasa', inicio: 0, ate: 1e12, vida: 60 }] };
    const fogo = novoObjeto('f', 'fogueira', 6, 6, { ref: 'acampamento:outro', protecao: { circulo: true, selos: [] } });
    estado.objetos.push(fogo);
    eu.x = eu.y = 5; eu.px = eu.py = 5;
    eu.agressaoAcampamento = { objetoId: 'f', tick: estado.tick };
    const semPvp = { ...ctx, modo: { ...ctx.modo, fogoAmigo: false } };
    const saida: EventoSimulacao[] = [];
    defenderAcampamento(estado, semPvp, fogo, a, 0, saida, null);
    expect(saida.some((ev) => ev.t === 'orbeDeSelo' || ev.t === 'pulsoDeSelo')).toBe(false);
    defenderAcampamento(estado, { ...ctx, modo: { ...ctx.modo, fogoAmigo: true } }, fogo, a, 0, saida, null);
    expect(saida.some((ev) => ev.t === 'orbeDeSelo' || ev.t === 'pulsoDeSelo')).toBe(true);
  });

  it('a barraca do dono existe sem mescla e preserva a personalização', () => {
    const a: AcampamentoDaFicha = { regiao: 'r', x: 6, y: 6, ateMs: 1e12, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
    expect(barracasNoChao(a, 'pers1', 'Eu')).toMatchObject([{ dono: 'pers1', nome: 'Eu' }]);
    a.lonaDono = { formato: 'arco', aberta: false, cor: 0x396f71, dx: -2, dy: 1, editarEm: 0 };
    expect(barracasNoChao(a, 'pers1', 'Eu')).toEqual([{ dono: 'pers1', nome: 'Eu', dx: -2, dy: 1, estilo: a.lonaDono }]);
  });

  it('reconstrói as barracas ausentes de uma mescla antiga e ignora a antiga vaga do gestor', () => {
    const a: AcampamentoDaFicha = { regiao: 'r', x: 6, y: 6, ateMs: 1e12, acesoAteMs: 0, caixa: { itens: [], ouro: 0 },
      compartilhado: { grupo:'g', usuarios:[], mesclados:['b','c'], acessos:{ amigo:'gestao' },
        barracas:[{ dono:'amigo', nome:'Gestor', dx:2, dy:0 }, { dono:'c', nome:'Lua', dx:0, dy:2 }] } };
    const lista = barracasNoChao(a, 'a', 'Lia');
    expect(lista.map(b => b.dono).sort()).toEqual(['a','b','c']);
    expect(new Set(lista.map(b => [b.dx,b.dy].join(','))).size).toBe(3);
  });
});
