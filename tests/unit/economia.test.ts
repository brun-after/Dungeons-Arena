// Marco 9A-1 (14/10/2026): ciclo econômico íntegro (§5.6): ouro, loja, baú, loot e ordenação.
// Sem duplicação, sem saldo negativo, sem recompensa repetida; toda recusa deixa o estado igual.

import { describe, expect, it } from 'vitest';
import { conferirBancadas } from '../../src/progression/bancadas';
import { estadoPublico } from '../../src/arena/estado-publico';
import { lerComando } from '../../src/arena/protocolo';
import type { Comando } from '../../src/core/comandos';
import { BALANCE_PADRAO, type Balance } from '../../src/core/contexto';
import { buscarEntidade, criarEstado, type ObjetoNoMundo } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import type { Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { consumiveisComAtalho, guardarItem } from '../../src/progression/inventario';
import type { Item } from '../../src/progression/itens';
import { lerRegistro, VERSAO_SCHEMA } from '../../src/save/esquema';
import { largarOuro, novoObjeto } from '../../src/world/objetos';
import { validarFase } from '../../src/world/validacao-fase';
import { CONTEUDO, contexto, faseDeTexto, faseOficial01, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const item = (id: string): Item => obter(CONTEUDO.itens.get(id), id);
const CONGELA_BAU = ticksDe(BALANCE_PADRAO.economia.bauCongelaMs);
const SOME_BAU = ticksDe(BALANCE_PADRAO.economia.bauSomeMs);

/** Sala aberta com jogadores (ids e células) e objetos; `tick` aplica comandos por jogador. */
function cenario(jogadores: [string, number, number][] = [['j', 3, 5]], balance: Balance = BALANCE_PADRAO) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), balance);
  const estado = criarEstado({ semente: 11, faseId: 'teste' });
  const classe = obter(CONTEUDO.classes.get('aventureiro'), 'classe');
  for (const [id, x, y] of jogadores) estado.entidades.push(criarJogador(classe, id, x, y, balance));
  const eventos: EventoSimulacao[] = [];
  const e = (id = 'j'): Entidade => obter(buscarEntidade(estado, id), id);
  const bolsa = (id = 'j') => obter(e(id).bolsa, 'bolsa');
  const tickCom = (cmds: [string, Comando][] = []) => {
    simular(estado, ctx, cmds.map(([entidadeId, cmd]) => ({ tick: estado.tick, entidadeId, cmd })), eventos, DT_MS);
  };
  const tick = (...cmds: Comando[]) => {
    tickCom(cmds.map((c) => ['j', c]));
  };
  const avancar = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((x): x is Extract<EventoSimulacao, { t: T }> => x.t === t);
  const recusas = () => de('itemRecusado').map((x) => x.motivo);
  const objeto = (o: ObjetoNoMundo) => {
    estado.objetos.push(o);
    return o;
  };
  const dar = (id: string, qtd = 1): string => {
    expect(guardarItem(bolsa(), item(id), qtd, balance.inventario)).toBe(true);
    return obter(bolsa().mochila.at(-1), 'entrada').invId;
  };
  return { ctx, estado, eventos, e, bolsa, tick, tickCom, avancar, de, recusas, objeto, dar };
}

describe('Bancadas portáteis', () => {
  it('a rede aceita apenas uma das três mesas ou a retirada e ignora coordenadas do cliente', () => {
    expect(lerComando({ t: 'bancada', oficio: 'Loja' })).toBeNull();
    for (const oficio of ['Magias', 'Poções', 'Forja', null]) {
      expect(lerComando({ t: 'bancada', oficio, x: 900 })).toEqual({ t: 'bancada', oficio });
    }
  });

  it('forja sem loja, desconta o custo uma vez e fecha sem deixar acesso à forja', () => {
    const c = cenario();
    c.dar('fragmento_eco', 10);
    c.bolsa().ouro = 100;
    const fazer = { t: 'forjar', receita: 'anel_do_eco' } as const;
    c.tick({ t: 'bancada', oficio: 'Forja' }, fazer);
    expect(c.de('forjou')).toHaveLength(1);
    expect(c.bolsa().ouro).toBe(50);
    c.tick({ t: 'fecharMochila' }, fazer);
    expect(c.e().bancadas).toBeUndefined();
    expect(c.recusas()).toEqual(['loja_fechada']);
    expect(c.bolsa().mochila.find(i => i.itemId === 'fragmento_eco')?.qtd).toBe(5);
  });

  it('o acampamento guarda cada mesa no ponto original até ela ser chamada fora', () => {
    const c = cenario();
    c.objeto(novoObjeto('f', 'fogueira', 4,5,{ ref: 'acampamento:j' }));
    c.tick({ t:'bancada', oficio:'Poções' });
    const publico = estadoPublico(c.estado);
    c.tick({ t:'bancada', oficio:null });
    expect(publico.entidades[0]?.bancadas?.[0]?.ativa).toBe(true);
    expect(c.e().bancadas).toMatchObject([{ oficio:'Poções', ativa:false, x:3, y:5 }]);
    c.e().x = 1;
    c.tick({ t:'bancada', oficio:'Poções' });
    expect(c.e().bancadas).toMatchObject([{ oficio:'Poções', ativa:true, x:1 }]);
    c.tick({ t:'bancada', oficio:null });
    expect(c.e().bancadas).toBeUndefined();
  });

  it('o ataque dissolve apenas a bancada em uso, inclusive dentro do acampamento', () => {
    const c = cenario();
    c.objeto(novoObjeto('f', 'fogueira', 4,5,{ ref: 'acampamento:j' }));
    c.tick({ t:'bancada', oficio:'Magias' }, { t:'bancada', oficio:'Forja' });
    expect(new Set(c.e().bancadas?.map(m => [m.x,m.y].join(','))).size).toBe(2);
    const golpe = { t:'esquivou', atorId:'g', alvoId:'j', acaoId:2, tick: c.estado.tick } as const;
    conferirBancadas(c.estado, [{ ...golpe, alvoId:'aliado' }], 0);
    expect(c.e().bancadas?.[1]?.ativa).toBe(true);
    conferirBancadas(c.estado, [golpe], 0);
    c.tick({ t:'fecharMochila' });
    expect(c.e().bancadas?.[1]).toMatchObject({ ativa:false, interrompida:golpe.tick });
    c.avancar(ticksDe(1400));
    expect(c.e().bancadas).toMatchObject([{ oficio:'Magias', ativa:false }]);
    c.estado.objetos = [];
    c.tick();
    expect(c.e().bancadas).toBeUndefined();
  });
});

const loja = (x = 4, y = 5, estoque = ['pocao_vida', 'escudo_madeira']) => novoObjeto('loja1', 'loja', x, y, { itens: estoque });
const bau = (campos: Partial<ObjetoNoMundo> = {}, x = 4, y = 5) =>
  novoObjeto('bau1', 'bau', x, y, { itens: ['adaga', 'pocao_mana'], ouro: 30, ...campos });

describe('itens compartilhados no chão', () => {
  it('solta uma unidade, não recolhe parado e transfere uma vez ao aliado', () => {
    const c = cenario([['j', 3, 5], ['aliado', 4, 5]]);
    const entrada = obter(c.bolsa().mochila.find((i) => i.itemId === 'pocao_vida'), 'poção');
    const antes = entrada.qtd;
    c.tick({ t: 'soltarItem', invId: entrada.invId, qtd: 1 });
    c.avancar(100);
    expect(entrada.qtd).toBe(antes - 1);
    expect(c.estado.objetos).toHaveLength(1);
    const qtdAliado = obter(c.bolsa('aliado').mochila.find((i) => i.itemId === 'pocao_vida'), 'poção aliada').qtd;
    c.e('aliado').x = 3;
    c.tick();
    c.avancar(5);
    expect(c.estado.objetos).toHaveLength(0);
    expect(c.bolsa('aliado').mochila.find((i) => i.itemId === 'pocao_vida')?.qtd).toBe(qtdAliado + 1);
  });

  it('permite recuperar a própria pilha após sair e voltar, preservando o ref', () => {
    const c = cenario();
    const invId = c.dar('livro_raro', 2);
    const entrada = obter(c.bolsa().mochila.find((i) => i.invId === invId), 'livro');
    entrada.ref = 'seta_arcana';
    const qtd = entrada.qtd;
    c.tick({ t: 'soltarItem', invId: entrada.invId, qtd });
    expect(c.bolsa().mochila.some((i) => i.invId === entrada.invId)).toBe(false);
    expect(c.estado.objetos[0]).toMatchObject({ valor: qtd, ref: entrada.ref, aguardaSaidaDe: 'j' });
    // Marco 53 (D-203): só 5 s depois de fechar a mochila.
    c.tick({ t: 'fecharMochila' });
    c.avancar(ticksDe(c.ctx.balance.inventario.soltarEsperaMs));
    c.e().x = 4;
    c.tick();
    c.e().x = 3;
    c.tick();
    expect(c.estado.objetos).toHaveLength(0);
    expect(c.bolsa().mochila.find((i) => i.ref === entrada.ref)?.qtd).toBe(qtd);
  });

  it('marco 53 (D-203): quem soltou só recolhe 5 s depois de fechar a mochila; o aliado pega na hora', () => {
    const c = cenario([['j', 3, 5], ['aliado', 8, 5]]);
    const invId = c.dar('adaga');
    c.tick({ t: 'soltarItem', invId, qtd: 1 });
    const solto = c.estado.objetos[0];
    expect(solto?.soltoPor).toBe('j');
    // Com a mochila aberta (sem o `fecharMochila`), sair e voltar não recolhe.
    if (!solto) throw new Error('solto');
    c.e().x = solto.x + 1;
    c.tick();
    c.e().x = solto.x;
    c.e().y = solto.y;
    c.avancar(ticksDe(10_000));
    expect(c.estado.objetos).toHaveLength(1);
    c.tick({ t: 'fecharMochila' });
    c.avancar(ticksDe(c.ctx.balance.inventario.soltarEsperaMs) - 2);
    expect(c.estado.objetos).toHaveLength(1);
    c.avancar(3);
    expect(c.estado.objetos).toHaveLength(0);
    // O aliado não espera.
    const outro = c.dar('adaga');
    c.e().x = 3;
    c.e().y = 5;
    c.tick({ t: 'soltarItem', invId: outro, qtd: 1 });
    const segundo = c.estado.objetos[0];
    if (!segundo) throw new Error('segundo');
    c.e('aliado').x = segundo.x;
    c.e('aliado').y = segundo.y;
    c.tick();
    expect(c.estado.objetos).toHaveLength(0);
    expect(lerComando({ t: 'fecharMochila' })).toEqual({ t: 'fecharMochila' });
    for (const modo of ['campanha', 'cooperativo', 'livre', 'mundo']) expect(CONTEUDO.modos.get(modo)?.comandosDeRede).toContain('fecharMochila');
  });

  it('recusa quantidade inválida, entrada de outro jogador e replay sem duplicar', () => {
    const c = cenario([['j', 3, 5], ['aliado', 4, 5]]);
    const invId = c.dar('adaga');
    const antes = JSON.stringify(c.bolsa());
    for (const qtd of [0, -1, 0.5, NaN, 2]) c.tick({ t: 'soltarItem', invId, qtd });
    c.tickCom([['aliado', { t: 'soltarItem', invId, qtd: 1 }]]);
    expect(JSON.stringify(c.bolsa())).toBe(antes);
    expect(c.estado.objetos).toHaveLength(0);
    c.tick({ t: 'soltarItem', invId, qtd: 1 }, { t: 'soltarItem', invId, qtd: 1 });
    expect(c.estado.objetos).toHaveLength(1);
  });

  it('sem espaço no chão não retira nada; mochila cheia do aliado mantém o drop', () => {
    const c = cenario([['j', 3, 5], ['aliado', 4, 5]]);
    const invId = c.dar('adaga');
    // Marco 53 (D-203): o drop procura chão até duas células em volta.
    for (let x = 1; x <= 5; x++) for (let y = 3; y <= 7; y++) c.objeto(novoObjeto(`ocupado-${x}-${y}`, 'loja', x, y));
    const antes = JSON.stringify(c.bolsa());
    c.tick({ t: 'soltarItem', invId, qtd: 1 });
    expect(JSON.stringify(c.bolsa())).toBe(antes);
    expect(c.recusas()).toContain('sem_espaco_no_chao');
    c.estado.objetos = [];
    c.tick({ t: 'soltarItem', invId, qtd: 1 });
    while (c.bolsa('aliado').mochila.length < c.ctx.balance.inventario.capacidade) guardarItem(c.bolsa('aliado'), item('adaga'), 1, c.ctx.balance.inventario);
    c.e('aliado').x = 3;
    c.tick();
    expect(c.estado.objetos).toHaveLength(1);
  });

  it('protocolo valida a quantidade e os modos de campanha aceitam o comando', () => {
    expect(lerComando({ t: 'soltarItem', invId: 'i1', qtd: 2, itemId: 'forjado' })).toEqual({ t: 'soltarItem', invId: 'i1', qtd: 2 });
    for (const qtd of [-1, 0, 1.5, NaN, Infinity, 1001, '1']) expect(lerComando({ t: 'soltarItem', invId: 'i1', qtd })).toBeNull();
    for (const modo of ['campanha', 'cooperativo', 'livre']) expect(CONTEUDO.modos.get(modo)?.comandosDeRede).toContain('soltarItem');
  });

  it('sair andando não recolhe o próprio drop na metade do passo', () => {
    const c = cenario();
    const invId = c.dar('adaga');
    c.tick({ t: 'soltarItem', invId, qtd: 1 }, { t: 'irPara', x: 3, y: 3 }, { t: 'fecharMochila' });
    c.avancar(90);
    expect(c.e().y).toBe(3);
    expect(c.estado.objetos).toHaveLength(1);
    expect(c.bolsa().mochila.some((i) => i.itemId === 'adaga')).toBe(false);
    c.tick({ t: 'irPara', x: 3, y: 5 });
    c.avancar(ticksDe(c.ctx.balance.inventario.soltarEsperaMs));
    expect(c.estado.objetos).toHaveLength(0);
    expect(c.bolsa().mochila.some((i) => i.itemId === 'adaga')).toBe(true);
  });
});

describe('loja (§2.10)', () => {
  it('interagir ao lado abre a loja e congela o jogador', () => {
    const c = cenario();
    c.objeto(loja());
    c.tick({ t: 'interagir' });
    expect(c.e().interacao).toMatchObject({ tipo: 'loja', objetoId: 'loja1' });
    c.tick({ t: 'mover', dir: 'O' });
    c.avancar(60);
    expect([c.e().x, c.e().y]).toEqual([3, 5]);
    c.tick({ t: 'ataqueBasico' });
    expect(c.de('acaoIniciada')).toHaveLength(0);
  });

  it('longe demais (Chebyshev > 1), nada abre', () => {
    const c = cenario();
    c.objeto(loja(5, 5));
    c.tick({ t: 'interagir' });
    expect(c.e().interacao).toBeNull();
    expect(c.recusas()).toEqual(['nada_perto']);
  });

  it('comprar desconta exatamente o valorBase e entrega o item', () => {
    const c = cenario();
    c.objeto(loja());
    c.bolsa().ouro = 50;
    c.tick({ t: 'interagir' });
    c.tick({ t: 'comprar', itemId: 'escudo_madeira' });
    expect(c.bolsa().ouro).toBe(50 - item('escudo_madeira').valorBase);
    expect(c.bolsa().mochila.some((i) => i.itemId === 'escudo_madeira')).toBe(true);
    expect(c.de('comprou')).toMatchObject([{ itemId: 'escudo_madeira', preco: 35 }]);
  });

  it('compra recusada não muda nada: fora da janela, sem ouro, fora do estoque, mochila cheia', () => {
    const c = cenario();
    c.objeto(loja());
    c.bolsa().ouro = 20;
    const foto = () => JSON.stringify(c.bolsa());
    let antes = foto();
    c.tick({ t: 'comprar', itemId: 'pocao_vida' });
    expect(foto()).toBe(antes);
    c.tick({ t: 'interagir' });
    antes = foto();
    c.tick({ t: 'comprar', itemId: 'escudo_madeira' });
    c.tick({ t: 'comprar', itemId: 'capa_sombria' });
    expect(foto()).toBe(antes);
    while (c.bolsa().mochila.length < BALANCE_PADRAO.inventario.capacidade) c.dar('adaga');
    c.bolsa().ouro = 50;
    const cheia = foto();
    c.tick({ t: 'comprar', itemId: 'escudo_madeira' });
    expect(foto()).toBe(cheia);
    expect(c.recusas()).toEqual(['loja_fechada', 'sem_ouro', 'fora_do_estoque', 'mochila_cheia']);
  });

  it('o saldo nunca fica negativo, mesmo com várias compras no mesmo tick', () => {
    const c = cenario();
    c.objeto(loja());
    c.bolsa().ouro = 25;
    c.tick({ t: 'interagir' });
    c.tick(...Array.from({ length: 5 }, (): Comando => ({ t: 'comprar', itemId: 'pocao_vida' })));
    expect(c.bolsa().ouro).toBe(5);
    expect(c.de('comprou')).toHaveLength(2);
    expect(c.recusas()).toEqual(['sem_ouro', 'sem_ouro', 'sem_ouro']);
  });

  it('vender equipamento paga 25% arredondado para baixo; chave e item equipado não se vendem', () => {
    const c = cenario();
    c.objeto(loja());
    const ouro = c.bolsa().ouro;
    const espada = c.dar('espada_curta');
    const chave = c.dar('chave_ferro');
    const escudo = c.dar('escudo_madeira');
    c.tick({ t: 'equipar', invId: escudo, slot: 'arma_secundaria' });
    c.tick({ t: 'interagir' });
    c.tick({ t: 'vender', invId: espada }, { t: 'vender', invId: chave }, { t: 'vender', invId: escudo });
    expect(c.bolsa().ouro).toBe(ouro + Math.floor(item('espada_curta').valorBase / 4));
    expect(c.recusas()).toEqual(['nao_vendavel', 'nao_encontrado']);
    expect(c.bolsa().equipamento.arma_secundaria?.itemId).toBe('escudo_madeira');
  });

  it('vender uma pilha tira uma unidade por vez', () => {
    const c = cenario();
    c.objeto(loja());
    const pocao = obter(c.bolsa().mochila.find((i) => i.itemId === 'pocao_vida'), 'poção');
    c.tick({ t: 'interagir' });
    c.tick({ t: 'vender', invId: pocao.invId });
    expect(pocao.qtd).toBe(1);
    expect(c.de('vendeu')).toMatchObject([{ itemId: 'pocao_vida', preco: 2 }]);
  });

  // 09/11/2026 (D-144): a loja reabre na hora (sem recarga).
  it('fecha mesmo com o corpo bloqueado e ignora a repetição atrasada após reabrir', () => {
    const c = cenario();
    c.objeto(loja());
    c.tick({ t: 'interagir' });
    const janela = c.e().interacao?.janela;
    if (!janela) throw Error('Loja sem identificador');
    const fechar = { t: 'fecharLoja', janela } as const;
    expect(lerComando(fechar)).toEqual(fechar);
    c.e().bonecoAte = c.estado.tick + 100;
    c.tick(fechar);
    expect(c.e().interacao).toBeNull();
    delete c.e().bonecoAte;
    c.tick({ t: 'interagir' });
    c.tick(fechar);
    expect(c.e().interacao?.tipo).toBe('loja');
    c.tick({ t: 'fecharLoja', janela: obter(c.e().interacao?.janela, 'janela reaberta') });
    c.tick({ t: 'mover', dir: 'O' });
    c.avancar(30);
    expect(c.e().x).toBeLessThan(3);
  });

  it('fechar e abrir de novo não tem espera', () => {
    const c = cenario();
    c.objeto(loja());
    c.tick({ t: 'interagir' });
    c.tick({ t: 'fecharLoja' });
    expect(c.e().interacao).toBeNull();
    c.tick({ t: 'interagir' });
    expect(c.recusas()).toEqual([]);
    expect(c.e().interacao?.tipo).toBe('loja');
  });

  // Ajuste de 16/10/2026 (D-067): a loja não fecha sozinha; não abre e fecha com perseguição.
  it('a loja não fecha sozinha (o jogador gasta o tempo que quiser)', () => {
    const c = cenario();
    c.objeto(loja());
    c.tick({ t: 'interagir' });
    c.avancar(ticksDe(60_000));
    expect(c.e().interacao).toMatchObject({ tipo: 'loja' });
    expect(c.de('lojaFechada')).toHaveLength(0);
  });

  // 09/11/2026 (D-144): a perseguição não impede nem fecha a loja.
  it('sendo perseguido, a loja abre; a perseguição não a fecha', () => {
    const c = cenario();
    c.objeto(loja());
    const g = criarInimigo(obter(CONTEUDO.presets.get('goblin'), 'goblin'), 'g', 9, 9, c.ctx.balance);
    c.estado.entidades.push(g);
    c.tick();
    const ia = obter(g.ia, 'ia');
    Object.assign(ia, { modo: 'perseguindo', alvoId: 'j' });
    c.tick({ t: 'interagir' });
    expect(c.recusas()).toEqual([]);
    expect(c.e().interacao).toMatchObject({ tipo: 'loja' });
    c.tick();
    expect(c.e().interacao).toMatchObject({ tipo: 'loja' });
    expect(c.de('lojaFechada')).toHaveLength(0);
  });

  it('morrer com a loja aberta fecha (§2.12)', () => {
    const c = cenario();
    c.objeto(loja());
    c.tick({ t: 'interagir' });
    c.e().hp = 0;
    c.tick();
    expect(c.e().interacao).toBeNull();
  });

  it('a recarga é por jogador: outro jogador abre a mesma loja', () => {
    const c = cenario([
      ['j', 3, 5],
      ['k', 5, 5],
    ]);
    c.objeto(loja());
    c.tickCom([['j', { t: 'interagir' }]]);
    c.tickCom([['j', { t: 'fecharLoja' }]]);
    c.tickCom([['k', { t: 'interagir' }]]);
    expect(c.e('k').interacao?.tipo).toBe('loja');
  });
});

describe('baú (§2.1, §2.10)', () => {
  it('congela 3 s, entrega itens e ouro uma vez só e some 5 s depois', () => {
    const c = cenario();
    const b = c.objeto(bau());
    const ouro = c.bolsa().ouro;
    c.tick({ t: 'interagir' });
    expect(b.abridorId).toBe('j');
    c.avancar(CONGELA_BAU - 1);
    expect(c.de('bauAberto')).toHaveLength(0);
    c.tick();
    expect(c.de('bauAberto')).toMatchObject([{ itens: ['adaga', 'pocao_mana'], ouro: 30 }]);
    expect(c.bolsa().ouro).toBe(ouro + 30);
    expect(c.e().interacao).toBeNull();
    c.tick({ t: 'interagir' });
    expect(c.recusas()).toEqual(['nada_perto']);
    expect(c.de('bauAberto')).toHaveLength(1);
    c.avancar(SOME_BAU);
    expect(c.estado.objetos).toHaveLength(0);
  });

  it('dez jogadores interagindo no mesmo tick: uma abertura e uma entrega', () => {
    const vizinhos: [string, number, number][] = [
      [3, 4], [4, 4], [5, 4], [3, 5], [5, 5], [3, 6], [4, 6], [5, 6], [4, 5], [4, 4],
    ].map(([x, y], i) => [`j${i}`, x ?? 0, y ?? 0]);
    const c = cenario(vizinhos);
    c.objeto(bau());
    c.tickCom(vizinhos.map(([id]) => [id, { t: 'interagir' }]));
    expect(c.de('interacaoIniciada')).toHaveLength(1);
    c.avancar(CONGELA_BAU + 1);
    expect(c.de('bauAberto')).toHaveLength(1);
    const totalOuro = vizinhos.reduce((s, [id]) => s + c.bolsa(id).ouro, 0);
    expect(totalOuro).toBe(vizinhos.length * BALANCE_PADRAO.economia.ouroInicial + 30);
  });

  it('trancado: sem a chave recusa; com a chave, consome a chave', () => {
    const c = cenario();
    c.objeto(bau({ chave: 'chave_ferro' }));
    c.tick({ t: 'interagir' });
    expect(c.recusas()).toEqual(['trancado']);
    expect(c.e().interacao).toBeNull();
    c.dar('chave_ferro');
    c.tick({ t: 'interagir' });
    c.avancar(CONGELA_BAU);
    expect(c.de('bauAberto')).toHaveLength(1);
    expect(c.bolsa().mochila.some((i) => i.itemId === 'chave_ferro')).toBe(false);
  });

  it('com a mochila cheia, o que não cabe cai ao lado', () => {
    const c = cenario();
    c.objeto(bau({ itens: ['adaga', 'gibao'], ouro: 0 }));
    while (c.bolsa().mochila.length < BALANCE_PADRAO.inventario.capacidade - 1) c.dar('luvas_couro');
    c.tick({ t: 'interagir' });
    c.avancar(CONGELA_BAU);
    expect(c.bolsa().mochila.filter((i) => i.itemId === 'adaga')).toHaveLength(1);
    expect(c.estado.objetos.filter((o) => o.tipo === 'item').map((o) => o.itemId)).toEqual(['gibao']);
  });

  it('morrer abrindo libera a reserva sem entregar', () => {
    const c = cenario();
    const b = c.objeto(bau());
    c.tick({ t: 'interagir' });
    c.e().hp = 0;
    c.tick();
    expect(b.abridorId).toBeNull();
    expect(b.abertoTick).toBe(0);
    c.avancar(CONGELA_BAU + 1);
    expect(c.de('bauAberto')).toHaveLength(0);
  });

  it('o conteúdo do baú fica fora do estado público (§3.6)', () => {
    const c = cenario();
    c.objeto(bau());
    const publico = estadoPublico(c.estado);
    expect(publico.objetos[0]).toMatchObject({ tipo: 'bau', itens: [], ouro: 0 });
    expect(c.estado.objetos[0]?.itens).toEqual(['adaga', 'pocao_mana']);
  });
});

describe('ouro, loot e ordenação', () => {
  it('ouro é coletado uma vez, mesmo com vários jogadores na célula', () => {
    const c = cenario([
      ['j', 3, 5],
      ['k', 3, 5],
    ]);
    largarOuro(c.estado, 12, 3, 5, c.eventos);
    c.tick();
    c.tick();
    expect(c.bolsa('j').ouro + c.bolsa('k').ouro).toBe(2 * BALANCE_PADRAO.economia.ouroInicial + 12);
    expect(c.de('coletou')).toHaveLength(1);
  });

  it('loot com quantidade entra inteiro na mochila', () => {
    const c = cenario();
    c.objeto(novoObjeto('l1', 'item', 3, 5, { itemId: 'pocao_mana', valor: 3 }));
    c.tick();
    expect(c.bolsa().mochila.find((i) => i.itemId === 'pocao_mana')?.qtd).toBe(3);
  });

  it('moverItem reordena; os atalhos seguem a ordem dos consumíveis', () => {
    const c = cenario();
    const mana = c.dar('pocao_mana');
    const ordem = () => c.bolsa().mochila.map((i) => i.itemId);
    const espada = c.dar('espada_curta');
    c.tick({ t: 'moverItem', invId: espada, posicao: 0 });
    expect(ordem()).toEqual(['espada_curta', 'pocao_vida', 'pocao_mana']);
    c.tick({ t: 'moverItem', invId: mana, posicao: 0 });
    expect(ordem()).toEqual(['pocao_mana', 'espada_curta', 'pocao_vida']);
    expect(consumiveisComAtalho(c.bolsa(), CONTEUDO.itens).map((i) => i.itemId)).toEqual(['pocao_mana', 'pocao_vida']);
    c.tick({ t: 'moverItem', invId: mana, posicao: 99 });
    expect(ordem()).toEqual(['espada_curta', 'pocao_vida', 'pocao_mana']);
  });

  it('o protocolo da arena aceita os comandos novos e recusa os malformados', () => {
    expect(lerComando({ t: 'comprar', itemId: 'pocao_vida' })).toEqual({ t: 'comprar', itemId: 'pocao_vida' });
    expect(lerComando({ t: 'vender', invId: 'i1', extra: 1 })).toEqual({ t: 'vender', invId: 'i1' });
    expect(lerComando({ t: 'fecharLoja' })).toEqual({ t: 'fecharLoja' });
    expect(lerComando({ t: 'moverItem', invId: 'i1', posicao: 2 })).toEqual({ t: 'moverItem', invId: 'i1', posicao: 2 });
    expect(lerComando({ t: 'moverItem', invId: 'i1', posicao: -1 })).toBeNull();
    expect(lerComando({ t: 'comprar' })).toBeNull();
  });
});

describe('conteúdo e save', () => {
  it('a fase 1 traz loja, dois baús (um trancado) e a chave', () => {
    const fase = faseOficial01();
    const tipos = fase.objetos.map((o) => o.tipo);
    expect(tipos.filter((t) => t === 'loja')).toHaveLength(1);
    expect(fase.objetos.filter((o) => o.tipo === 'bau').map((o) => o.chave)).toEqual([null, 'chave_ferro']);
    expect(fase.objetos.find((o) => o.tipo === 'loot')?.itemId).toBe('chave_ferro');
  });

  it('a validação recusa item desconhecido e chave que não é do tipo chave', () => {
    const base = { id: 'x', nome: 'x', ordem: 1, tipo: 'campanha', mapa: SALA_ABERTA, spawns: [{ x: 1, y: 1 }] };
    const itens = CONTEUDO.itens;
    const com = (objetos: unknown[]) => validarFase({ ...base, objetos }, undefined, itens);
    expect(com([{ tipo: 'bau', x: 0.5, y: 0.5, loot: ['nada'], ouro: 0 }]).ok).toBe(false);
    expect(com([{ tipo: 'bau', x: 0.5, y: 0.5, loot: [], ouro: 0, chave: 'adaga' }]).ok).toBe(false);
    expect(com([{ tipo: 'loja', x: 0.5, y: 0.5, estoque: [] }]).ok).toBe(false);
    expect(com([{ tipo: 'loot', x: 0.5, y: 0.5, itemId: 'adaga', quantidade: 0 }]).ok).toBe(false);
    const ok = com([{ tipo: 'bau', x: 0.5, y: 0.5, loot: ['adaga'], ouro: 5, chave: 'chave_ferro' }]);
    expect(ok.ok).toBe(true);
    // Validar de novo a forma normalizada dá o mesmo resultado (a campanha valida duas vezes).
    if (ok.ok) expect(validarFase(ok.fase, undefined, itens)).toEqual(ok);
  });

  it('save v3 abre na versão atual com ouro, interação e campos de objeto neutros', () => {
    const c = cenario();
    c.objeto(loja());
    const estado = JSON.parse(JSON.stringify(c.estado)) as { entidades: Record<string, unknown>[]; objetos: Record<string, unknown>[] };
    for (const e of estado.entidades) {
      delete e.interacao;
      delete (e.bolsa as Record<string, unknown>).ouro;
    }
    const novos = new Set(['itens', 'ouro', 'chave', 'abertoTick', 'abridorId']);
    estado.objetos = estado.objetos.map((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !novos.has(k))));
    const r = lerRegistro({ versaoSchema: 3, slot: 1, criadoEm: 1, atualizadoEm: 2, faseRef: { tipo: 'oficial', id: 'fase-01' }, nomeFase: 'x', estado });
    if (!r.ok) throw new Error(r.erro);
    expect(r.registro.versaoSchema).toBe(VERSAO_SCHEMA);
    const j = obter(r.registro.estado.entidades[0], 'j');
    expect(j.interacao).toBeNull();
    expect(j.bolsa?.ouro).toBe(0);
    expect(r.registro.estado.objetos[0]).toMatchObject({ itens: [], ouro: 0, chave: null, abertoTick: 0, abridorId: null });
  });
});
