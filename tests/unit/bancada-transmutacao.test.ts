import { describe, expect, it } from 'vitest';
import { idDaFusao, materiaisDaReceita } from '../../src/combat/fusao/receita';
import { criarJogador } from '../../src/entities/fabrica';
import { ID_RUNA_TRANSMUTACAO } from '../../src/progression/alquimia';
import { bancadaVazia, conferirBancada, misturaProvisoria } from '../../src/ui/alquimia/bancada-estado';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const fogo = 'projetil_fogo';
const gelo = 'feixe_gelo';
const metal = 'minerio_ferro';
const filacterio = 'filacterio_rachado';

function preparar() {
  const classe = CONTEUDO.classes.get('mago');
  if (!classe) throw new Error('Classe ausente');
  const bolsa = criarJogador(classe, 'j', 3, 3, ctx.balance).bolsa;
  if (!bolsa) throw new Error('Mochila ausente');
  bolsa.conhecidas = [fogo, gelo].map(id => ({ id, rank: 2, caminhos: [] }));
  bolsa.mochila = [
    { invId: 'a', itemId: metal, qtd: 2, ref: null },
    { invId: 'b', itemId: filacterio, qtd: 1, ref: null },
    { invId: 'c', itemId: 'runa_fogo', qtd: 1, ref: null },
  ];
  const b = bancadaVazia();
  b.vertices[0] = fogo;
  return { b, bolsa };
}

describe('bancada de transmutação', () => {
  it('respeita a pilha e mostra exatamente os materiais enviados, sem alterar o pedido já confirmado', () => {
    const { b, bolsa } = preparar();
    b.materiais.push('a', 'a', 'a', 'b');
    const { pedido, montagem, repetir } = conferirBancada(ctx, bolsa, b);
    expect(pedido.materiais).toEqual(['a', 'a', 'b']);
    expect(pedido.material).toBe('a');
    expect(repetir).toBe(false);
    expect(pedido.runaTransmutacao).toBeUndefined();
    const previa = misturaProvisoria(ctx, bolsa, b);
    if (!previa || !montagem || typeof montagem === 'string') throw new Error('Receita recusada');
    expect(previa.id).toBe(idDaFusao(montagem.receita));
    expect(materiaisDaReceita(previa.receita)).toEqual([metal, metal, filacterio]);
    b.materiais.splice(0, 1);
    expect(pedido.materiais).toEqual(['a', 'a', 'b']);
  });

  it('preserva as peças herdadas e calcula a média a partir das habilidades selecionadas', () => {
    const { b, bolsa } = preparar();
    const fusao = idDaFusao({ partes: [fogo, 'explosao_raio'], runas: ['terra'], material: filacterio });
    bolsa.conhecidas.push({ id: fusao, rank: 4, caminhos: [] });
    b.vertices = [fusao, gelo, null];
    b.materiais = ['a', 'a', 'b'];
    b.runas = ['c'];
    const { pedido, montagem } = conferirBancada(ctx, bolsa, b);
    const previa = misturaProvisoria(ctx, bolsa, b);
    if (!previa || !montagem || typeof montagem === 'string') throw new Error('Receita recusada');
    expect(previa.id).toBe(idDaFusao(montagem.receita));
    expect(previa.selecionadas).toEqual([fusao, gelo]);
    expect(montagem.rank).toBe(3);
    expect(materiaisDaReceita(previa.receita)).toEqual([filacterio, metal, metal]);
    expect(previa.receita.runas).toEqual(['terra', 'fogo']);
    expect(pedido.materiais).toEqual(['a', 'a']);
    expect(pedido.runas).toEqual(['c']);
  });

  it('só reserva a runa de transmutação ao repetir uma fórmula já conhecida', () => {
    const { b, bolsa } = preparar();
    bolsa.conhecidas.push({ id: idDaFusao({ partes: [fogo], runas: ['fogo'], material: metal, raridade: 2 }), rank: 2, caminhos: [] });
    b.materiais = ['a'];
    b.runas = ['c'];
    expect(conferirBancada(ctx, bolsa, b).montagem).toBe('fusao_transmutacao');
    bolsa.mochila.push({ invId: 'extra', itemId: ID_RUNA_TRANSMUTACAO, qtd: 1, ref: null });
    const { pedido, montagem } = conferirBancada(ctx, bolsa, b);
    expect(pedido.runaTransmutacao).toBe('extra');
    expect(pedido.runas).toEqual(['c']);
    expect(montagem).toMatchObject({ runaTransmutacaoInv: 'extra' });
    b.materiais.push('b');
    expect(conferirBancada(ctx, bolsa, b).pedido.runaTransmutacao).toBeUndefined();
    expect(bolsa.mochila.at(-1)?.qtd).toBe(1);
  });
});
