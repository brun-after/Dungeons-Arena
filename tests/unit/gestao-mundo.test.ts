// 04/12/2026: a fila de selos ordenável pelo totem, a organização do grimório e a leitura das ações novas.
import { describe, expect, it } from 'vitest';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import type { Balcao } from '../../src/mundo/balcao';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import { itensDaFila, mexerNaFila, seloAtual } from '../../src/mundo/selos';
import {
  apagarPasta, contagemPorPasta, criarPasta, lerOrganizacao, moverPasta, organizacaoPadrao, organizar, porNaPasta, renomearPasta, SEM_PASTA,
  type SkillParaOrganizar,
} from '../../src/ui/grimorio-organizacao';

const H = 3_600_000;

function acampamento(): AcampamentoDaFicha {
  return {
    regiao: 'r', x: 0, y: 0, ateMs: 0, acesoAteMs: 0, caixa: { itens: [], ouro: 0 },
    selos: [
      { tipo: 'brasa', inicio: 0, ate: 10 * H, vida: 40 },
      { tipo: 'fortaleza', inicio: 10 * H, ate: 34 * H, vida: 60 },
      { tipo: 'geada', inicio: 34 * H, ate: 58 * H, vida: 60 },
    ],
  };
}

function balcao(agora: number, dados: string[]): Balcao {
  return { agora, dar: (id: string) => { dados.push(id); } } as unknown as Balcao;
}

describe('fila de selos do totem', () => {
  it('mostra cada selo com o estado, quando começa e quanto dura', () => {
    const fila = itensDaFila(acampamento(), 4 * H);
    expect(fila.map((s) => [s.tipo, s.ativo, s.comecaEmMs, s.restanteMs])).toEqual([
      ['brasa', true, 0, 6 * H], ['fortaleza', false, 6 * H, 24 * H], ['geada', false, 30 * H, 24 * H],
    ]);
  });

  it('mover troca a ordem sem ganhar nem perder tempo', () => {
    const a = acampamento();
    expect(mexerNaFila(balcao(4 * H, []), a, 2, 'geada', 0)).toBe(true);
    expect(a.selos?.map((s) => s.tipo)).toEqual(['geada', 'brasa', 'fortaleza']);
    expect(seloAtual(a, 4 * H)?.tipo).toBe('geada');
    expect(a.selos?.map((s) => [s.inicio, s.ate])).toEqual([[4 * H, 28 * H], [28 * H, 34 * H], [34 * H, 58 * H]]);
    // A resistência acompanha o selo.
    expect(a.selos?.[1]?.vida).toBe(40);
  });

  it('recusa posição inválida ou selo que não é mais o da posição', () => {
    const a = acampamento();
    const b = balcao(4 * H, []);
    expect(mexerNaFila(b, a, 1, 'geada', 0)).toBe(false);
    expect(mexerNaFila(b, a, 1, 'fortaleza', 1)).toBe(false);
    expect(mexerNaFila(b, a, 1, 'fortaleza', 3)).toBe(false);
    expect(mexerNaFila(b, a, 9, 'fortaleza', 0)).toBe(false);
  });

  it('apagar devolve o material só do selo que não começou e antecipa os seguintes', () => {
    const a = acampamento();
    const dados: string[] = [];
    expect(mexerNaFila(balcao(4 * H, dados), a, 1, 'fortaleza', 'remover')).toBe(true);
    expect(dados).toEqual(['cinza_de_alma']);
    expect(a.selos?.map((s) => [s.tipo, s.inicio, s.ate])).toEqual([['brasa', 4 * H, 10 * H], ['geada', 10 * H, 34 * H]]);
    expect(mexerNaFila(balcao(4 * H, dados), a, 0, 'brasa', 'remover')).toBe(true);
    expect(dados).toEqual(['cinza_de_alma']);
    expect(seloAtual(a, 4 * H)?.tipo).toBe('geada');
  });

  it('lê as ações da fila e do diário', () => {
    expect(lerAcaoDoMundo({ a: 'fila', op: 'mover', i: 2, para: 0, tipo: 'geada' })).toEqual({ a: 'fila', op: 'mover', i: 2, para: 0, tipo: 'geada' });
    expect(lerAcaoDoMundo({ a: 'fila', op: 'remover', i: 0, tipo: 'brasa' })).toEqual({ a: 'fila', op: 'remover', i: 0, tipo: 'brasa' });
    expect(lerAcaoDoMundo({ a: 'fila', op: 'mover', i: 0, tipo: 'brasa' })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'fila', op: 'girar', i: 0, para: 1, tipo: 'brasa' })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'missao', op: 'listar' })).toEqual({ a: 'missao', op: 'listar' });
  });
});

const skill = (id: string, nome: string, extra: Partial<SkillParaOrganizar> = {}): SkillParaOrganizar => ({
  id, nome, passiva: false, rank: 1, grau: 'B', elemento: null, classe: null, ...extra,
});

describe('organização do grimório', () => {
  const skills = [
    skill('a', 'Bola de fogo', { rank: 3, grau: 'A', elemento: { id: 'fogo', nome: 'Fogo' } }),
    skill('b', 'Armadura', { passiva: true }),
    skill('c', 'Lança de gelo', { rank: 5, grau: 'S', elemento: { id: 'gelo', nome: 'Gelo' } }),
  ];

  it('cria, renomeia, move e apaga pastas', () => {
    const o = organizacaoPadrao();
    const p1 = criarPasta(o, '  Fogo  ');
    const p2 = criarPasta(o, 'Defesa');
    expect(p1).not.toBeNull();
    expect(criarPasta(o, 'fogo')).toBeNull();
    expect(criarPasta(o, '   ')).toBeNull();
    if (!p1 || !p2) throw new Error('pastas');
    expect(renomearPasta(o, p1, 'Defesa')).toBe(false);
    expect(renomearPasta(o, p1, 'Ofensa')).toBe(true);
    moverPasta(o, p2, -1);
    expect(o.pastas.map((p) => p.nome)).toEqual(['Defesa', 'Ofensa']);
    porNaPasta(o, 'a', p1);
    o.filtro = p1;
    apagarPasta(o, p1);
    expect(o.daSkill).toEqual({});
    expect(o.filtro).toBeNull();
  });

  it('agrupa por pasta na ordem do jogador, com as sem pasta no fim', () => {
    const o = organizacaoPadrao();
    const ofensa = criarPasta(o, 'Ofensa') ?? '';
    const defesa = criarPasta(o, 'Defesa') ?? '';
    porNaPasta(o, 'b', defesa);
    porNaPasta(o, 'a', ofensa);
    o.agrupar = 'pasta';
    expect(organizar(skills, o).map((g) => [g.chave, g.ids])).toEqual([[`pasta:${ofensa}`, ['a']], [`pasta:${defesa}`, ['b']], [`pasta:${SEM_PASTA}`, ['c']]]);
    expect(contagemPorPasta(skills, o).get(SEM_PASTA)).toBe(1);
    o.filtro = SEM_PASTA;
    expect(organizar(skills, o).flatMap((g) => g.ids)).toEqual(['c']);
  });

  it('ordena e agrupa por grau, rank e elemento, e busca pelo nome', () => {
    const o = organizacaoPadrao();
    o.agrupar = 'nenhum';
    o.ordem = 'rank';
    expect(organizar(skills, o)[0]?.ids).toEqual(['c', 'a', 'b']);
    o.ordem = 'nome';
    expect(organizar(skills, o)[0]?.ids).toEqual(['b', 'a', 'c']);
    o.agrupar = 'grau';
    expect(organizar(skills, o).map((g) => g.chave)).toEqual(['grau:S', 'grau:A', 'grau:B']);
    o.agrupar = 'elemento';
    expect(organizar(skills, o).map((g) => g.chave)).toEqual(['elemento:fogo', 'elemento:gelo', 'elemento:']);
    expect(organizar(skills, o, 'lança').flatMap((g) => g.ids)).toEqual(['c']);
  });

  it('lê o salvo e descarta o que estiver estragado', () => {
    const o = lerOrganizacao({ pastas: [{ id: 'p1', nome: 'Fogo' }, { id: 'p1', nome: 'Repetida' }, { id: 'p2', nome: '' }, 7], daSkill: { a: 'p1', b: 'p9' }, agrupar: 'pasta', ordem: 'x', filtro: 'p9' });
    expect(o).toEqual({ pastas: [{ id: 'p1', nome: 'Fogo' }], daSkill: { a: 'p1' }, agrupar: 'pasta', ordem: 'padrao', filtro: null });
    expect(lerOrganizacao('lixo')).toEqual(organizacaoPadrao());
  });
});
