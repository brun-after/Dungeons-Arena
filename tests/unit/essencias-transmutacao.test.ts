import { describe, expect, it } from 'vitest';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { criarEstado } from '../../src/core/estado';
import { svgDoItem } from '../../src/data/arte-item';
import { ehIcone } from '../../src/data/icones';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { ID_RUNA_TRANSMUTACAO } from '../../src/progression/alquimia';
import { forjar } from '../../src/progression/forja';
import { concluirEstudo, subirRank } from '../../src/progression/habilidades-personagem';
import { familiasDeEssencia } from '../../src/progression/itens-progressao';
import { sortearItensDoAbate } from '../../src/progression/morte';
import { lerRegistro } from '../../src/save/esquema';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const velha = 'essencia_fusao';
const runa = ID_RUNA_TRANSMUTACAO;
function obter<T>(x: T | undefined | null): T {
  if (x == null) throw new Error('Dado de teste ausente');
  return x;
}
const pilha = (itemId: string, qtd = 1) => ({ invId: 'i_' + itemId, itemId, qtd, ref: null });
function cena() {
  const estado = criarEstado({ semente: 2, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('mago')), 'j', 3, 3, ctx.balance);
  j.nivel = 50;
  estado.entidades.push(j);
  return { estado, j, bolsa: obter(j.bolsa) };
}

describe('essências e transmutação', () => {
  it('reconhece os componentes e a runa sem duplicar famílias nem incluir o material', () => {
    expect(familiasDeEssencia(ctx, 'f__projetil_fogo__chuva_gelo__rr_vento__mm_filacterio_rachado__g2'))
      .toEqual(['fogo', 'gelo', 'vento']);
    expect(familiasDeEssencia(ctx, 'f__projetil_fisico__dreno_trevas__rr_trevas')).toEqual(['tecnica', 'sombra']);
    expect(familiasDeEssencia(ctx, 'dreno_trevas')).toEqual(['sombra']);
    expect(familiasDeEssencia(ctx, 'fragmentos_vento')).toEqual(['vento']);
  });

  it('sobe com qualquer elemento da mistura e registra apenas o ganho efetivo de compreensão', () => {
    const { j, bolsa } = cena();
    const id = 'f__projetil_fogo__chuva_gelo__rr_vento';
    bolsa.estudo = { id, rank: 2, totalTicks: 1, restanteTicks: 0, aceleracoes: 0 };
    concluirEstudo(j, ctx, 1, []);
    const conhecida = obter(bolsa.conhecidas.find(c => c.id === id));
    expect(conhecida.rankHerdado).toBe(2);
    bolsa.compreensao = { [id]: 92 };
    bolsa.mochila = ['raio', 'gelo', 'fogo', 'vento'].map(f => pilha('essencia_' + f));
    const usar = (f: string) => subirRank(j, ctx, id, undefined, 2, [], 'i_essencia_' + f);
    expect(usar('raio')).toBe(false);
    expect(usar('gelo')).toBe(true);
    expect(usar('vento')).toBe(true);
    expect(usar('fogo')).toBe(true);
    expect(bolsa.mochila).toEqual([pilha('essencia_raio')]);
    expect(bolsa.compreensao[id]).toBe(100);
    expect(conhecida.essencias).toEqual([
      { itemId: 'essencia_gelo', rank: 3, compreensao: 8 },
      { itemId: 'essencia_vento', rank: 4, compreensao: 0 },
      { itemId: 'essencia_fogo', rank: 5, compreensao: 0 },
    ]);
  });

  it('dá ícones próprios às doze essências e à runa e remove a essência de fusão da forja', () => {
    const familias = ['fogo', 'gelo', 'raio', 'veneno', 'terra', 'sombra', 'sagrado', 'psiquico', 'tecnica', 'arcana', 'suporte', 'vento'];
    const desenhos = new Set<string>();
    for (const id of [...familias.map(f => 'essencia_' + f), runa]) {
      const item = obter(CONTEUDO.itens.get(id));
      expect(ehIcone(item.icone)).toBe(true);
      expect(item.icone).not.toBe('livro');
      desenhos.add(svgDoItem(item.icone));
    }
    expect(desenhos.size).toBe(familias.length + 1);
    expect(CONTEUDO.itens.get(velha)).toBeFalsy();
    expect(JSON.stringify([...CONTEUDO.forja.values()])).not.toContain(velha);
  });

  it('o alquimista produz uma runa e o sorteio de chefes concede o mesmo item', () => {
    const { j, estado, bolsa } = cena();
    bolsa.mochila = [pilha('essencia_arcana', 2)];
    bolsa.ouro = 500;
    const loja = novoObjeto('alquimista', 'loja', 3, 3, { ref: 'alquimista' });
    estado.objetos.push(loja);
    j.interacao = { tipo: 'loja', objetoId: loja.objetoId, ateTick: 100 };
    forjar(estado, ctx, j, runa, null, []);
    expect(bolsa.ouro).toBe(0);
    expect(bolsa.mochila).toMatchObject([{ itemId: runa, qtd: 1 }]);
    const inimigo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'i', 4, 4, ctx.balance);
    const balance = { ...ctx.balance, progressaoItens: { ...ctx.balance.progressaoItens, runaTransmutacaoBossChancePct: 100 } };
    const itens: string[] = [];
    sortearItensDoAbate(estado, { ...ctx, balance }, { ...inimigo, arquetipo: 'boss' }, id => itens.push(id), 1, 1);
    expect(itens).toContain(runa);
    expect(itens).not.toContain(velha);
  });

  it('migra a campanha e as fases visitadas sem alterar a origem ou duplicar a pilha ao reler', () => {
    const { estado, bolsa } = cena();
    bolsa.mochila = [pilha(velha, 3)];
    estado.objetos.push(novoObjeto('drop', 'item', 2, 2, { itemId: velha, valor: 2 }));
    const lido = lerRegistro({ versaoSchema: 35, estado, fasesVisitadas: { antes: estado }, slot: 1, faseRef: { tipo: 'oficial', id: 'teste' } });
    if (!lido.ok) throw new Error(lido.erro);
    const relido = lerRegistro(lido.registro);
    if (!relido.ok) throw new Error(relido.erro);
    for (const fase of [lido.registro.estado, relido.registro.estado, relido.registro.fasesVisitadas.antes]) {
      expect(fase?.entidades[0]?.bolsa?.mochila).toEqual([{ ...pilha(velha, 3), itemId: runa }]);
      expect(fase?.objetos[0]).toMatchObject({ itemId: runa, valor: 2 });
    }
    expect(bolsa.mochila).toEqual([pilha(velha, 3)]);
  });

  it('converte as pilhas no Mundo, banco, acampamento e conferência da ficha de grupo', () => {
    const { j, bolsa } = cena();
    const reino = reinoDoConteudo(CONTEUDO);
    const itens = [pilha(velha, 3)];
    bolsa.mochila = itens;
    const personagem = obter(pedidoDoPersonagem(j));
    const acampamento = { regiao: reino.inicio, caixa: { itens }, dropsNoChao: [{ ...pilha(velha), ateMs: null }] };
    const ficha = obter(lerFichaDoMundo({ versao: 3, personagem, banco: { itens }, acampamento }, reino));
    for (const pilhas of [ficha.personagem.bolsa.mochila, ficha.banco.itens, ficha.acampamento?.caixa.itens]) {
      expect(pilhas).toEqual([{ ...pilha(velha, 3), itemId: runa }]);
    }
    expect(ficha.acampamento?.dropsNoChao?.[0]?.itemId).toBe(runa);
    expect(conferirPersonagem(personagem, ctx, 'j', 'p')?.entidade.bolsa?.mochila).toMatchObject([{ itemId: runa, qtd: 3 }]);
  });
});
