// Marco 61 (12/12/2026, D-223): o save do Aventureiro antigo carrega como Druida: as skills do falcão viram as formas
// (com a barra e o estudo), o companheiro e os campos das feras saem, e as armas e os itens da classe antiga ficam.
import { describe, expect, it } from 'vitest';
import { criarJogador } from '../../src/entities/fabrica';
import type { Entidade } from '../../src/entities/entidade';
import { recalcularFicha } from '../../src/progression/derivados';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { criarEstado } from '../../src/core/estado';
import { lerComando } from '../../src/arena/protocolo';
import { escolherFormas } from '../../src/progression/escolha-druida';
import { lerRegistro, MIGRACOES } from '../../src/save/esquema';
import { migrarSemFeras } from '../../src/save/migracao-61';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function aventureiroV33() {
  const j = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 2, 2, ctx.balance);
  const bolsa = obter(j.bolsa);
  bolsa.conhecidas = [
    { id: 'mergulho', rank: 3, caminhos: [] },
    { id: 'garras_cegantes', rank: 2, caminhos: [] },
    { id: 'troca_de_companheiro', rank: 1, caminhos: [] },
    { id: 'forma_urso', rank: 1, caminhos: [] },
  ];
  bolsa.barra = ['mergulho', 'garras_cegantes', null, null, null, null];
  bolsa.estudo = { id: 'vigia', totalTicks: 100, restanteTicks: 50, aceleracoes: 0 };
  return { ...structuredClone(j), petAtivo: 'lobo', feras: { lobo: { energia: 50 } }, cacaMarcada: 'o1', bolsa: { ...structuredClone(bolsa), pet: 'lobo' } };
}

describe('migração 33 para 34 (o Druida)', () => {
  it('tira o companheiro em campo e os campos das feras', () => {
    const falcao = { id: 'falcao', invocacao: { donoId: 'j', comportamento: 'companheiro' } };
    const r = obter(MIGRACOES[33])({ versaoSchema: 33, estado: { entidades: [aventureiroV33(), falcao] }, fasesVisitadas: { velha: { entidades: [falcao] } } });
    const estado = r.estado as { entidades: Record<string, unknown>[] };
    expect(estado.entidades).toHaveLength(1);
    const e = obter(estado.entidades[0]);
    expect(e.petAtivo).toBeUndefined();
    expect(e.feras).toBeUndefined();
    expect(e.cacaMarcada).toBeUndefined();
    expect((e.bolsa as Record<string, unknown>).pet).toBeUndefined();
    expect((r.fasesVisitadas as Record<string, { entidades: unknown[] }>).velha?.entidades).toEqual([]);
    expect(migrarSemFeras(r)).toEqual(r);
  });

  it('as skills do falcão viram as formas, uma só por forma, na barra e no estudo', () => {
    const e = migrarSemFeras({ estado: { entidades: [aventureiroV33()] } }).estado as { entidades: Entidade[] };
    const j = obter(e.entidades[0]);
    recalcularFicha(j, ctx);
    const b = obter(j.bolsa);
    const ids = b.conhecidas.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['forma_falcao', 'forma_urso']));
    expect(ids.filter((id) => id === 'forma_urso')).toHaveLength(1);
    expect(ids).not.toContain('mergulho');
    expect(ids).not.toContain('troca_de_companheiro');
    expect(b.barra.slice(0, 2)).toEqual(['forma_falcao', 'forma_urso']);
    expect(b.estudo?.id).toBe('forma_sapo');
  });

  it('as armas e os itens da classe antiga continuam no jogo', () => {
    for (const id of ['livro_mergulho', 'livro_retorno_ao_punho', 'carretel_de_travessia', 'laco_das_tres_luas', 'trompa_da_alvorada']) {
      expect(CONTEUDO.itens.get(id), id).toBeDefined();
    }
  });
});

describe('escolha inicial do antigo Aventureiro', () => {
  it.each([33, 34])('restaura as duas teclas uma vez na versão %i, inclusive após salvar de novo', versaoSchema => {
    const estado = criarEstado({ faseId: 'teste', semente: 7 });
    const anterior = aventureiroV33();
    anterior.bolsa.conhecidas = [{ id: 'cura_sagrado', rank: 1, caminhos: [] }];
    anterior.bolsa.barra = [null, null, 'cura_sagrado', null, null, null];
    estado.entidades.push(anterior);
    const bruto = { versaoSchema, estado, fasesVisitadas: { outra: estado }, slot: 1, faseRef: { tipo: 'oficial', id: 'teste' } };
    const leitura = lerRegistro(bruto);
    if (!leitura.ok) throw new Error(leitura.erro);
    const j = obter(leitura.registro.estado.entidades[0]);
    expect(j.bolsa?.formasProvisorias).toEqual(['forma_lobo', 'forma_urso']);
    expect(leitura.registro.fasesVisitadas.outra?.entidades[0]?.bolsa?.formasProvisorias).toBeDefined();
    expect(anterior.bolsa.conhecidas).toHaveLength(1);
    expect(escolherFormas(j, ctx, 'forma_tatu', 'cura_sagrado', 0, [])).toBe(false);
    expect(escolherFormas(j, ctx, 'forma_tatu', 'forma_tatu', 0, [])).toBe(false);
    expect(escolherFormas(j, ctx, 'forma_cervo', 'forma_tatu', 0, [])).toBe(true);
    expect(j.habilidades).toEqual(['forma_cervo', 'forma_tatu', 'cura_sagrado']);
    expect(j.bolsa?.conhecidas).toHaveLength(3);
    const volta = lerRegistro(JSON.parse(JSON.stringify(leitura.registro)));
    if (!volta.ok) throw new Error(volta.erro);
    const salvo = obter(volta.registro.estado.entidades[0]);
    expect(salvo.bolsa?.formasProvisorias).toBeUndefined();
    expect(escolherFormas(salvo, ctx, 'forma_urso', 'forma_sapo', 1, [])).toBe(false);
  });

  it('a sala preserva a forma de livro e a escolha pendente até a confirmação', () => {
    const pedido = aventureiroV33();
    const j = obter(conferirPersonagem(pedido, ctx, 'j', 'j')).entidade;
    expect(j.bolsa?.formasProvisorias).toEqual(['forma_falcao']);
    const volta = obter(conferirPersonagem(pedidoDoPersonagem(j), ctx, 'j', 'j')).entidade;
    expect(escolherFormas(volta, ctx, 'forma_cervo', 'forma_revoada', 0, [])).toBe(true);
    expect(volta.bolsa?.conhecidas.map(c => c.id)).toEqual(['forma_urso', 'forma_cervo', 'forma_revoada']);
    const final = obter(conferirPersonagem(pedidoDoPersonagem(volta), ctx, 'j', 'j')).entidade;
    expect(final.bolsa?.barra.slice(0, 2)).toEqual(['forma_cervo', 'forma_revoada']);
    expect(final.bolsa?.formasProvisorias).toBeUndefined();
  });

  it('oferece uma vez se o save antigo já conhece as formas mas ficou com as teclas vazias', () => {
    const j = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 2, 2, ctx.balance);
    const bolsa = obter(j.bolsa);
    delete bolsa.formasDefinidas;
    bolsa.barra.fill(null);
    const estado = criarEstado({ faseId: 'teste', semente: 7 });
    estado.entidades.push(j);
    const leitura = lerRegistro({ versaoSchema: 34, estado, fasesVisitadas: {}, slot: 1, faseRef: { tipo: 'oficial', id: 'teste' } });
    if (!leitura.ok) throw new Error(leitura.erro);
    const salvo = obter(leitura.registro.estado.entidades[0]);
    expect(escolherFormas(salvo, ctx, 'forma_sapo', 'forma_tatu', 0, [])).toBe(true);
    obter(salvo.bolsa).barra.fill(null);
    const volta = lerRegistro(leitura.registro);
    if (!volta.ok) throw new Error(volta.erro);
    expect(volta.registro.estado.entidades[0]?.bolsa?.formasProvisorias).toBeUndefined();
  });

  it('Druidas novos e teclas removidas voluntariamente não recebem outra escolha', () => {
    const novo = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 2, 2, ctx.balance);
    obter(novo.bolsa).barra.fill(null);
    recalcularFicha(novo, ctx);
    expect(escolherFormas(novo, ctx, 'forma_sapo', 'forma_tatu', 0, [])).toBe(false);
    expect(lerComando({ t: 'escolherFormas', primeira: 'forma_lobo', segunda: 'forma_lobo' })).toBeNull();
  });
});
