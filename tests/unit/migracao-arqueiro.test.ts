// 26/12/2026 (D-251): os Arqueiros que já existiam passam ao kit novo, sem perder nada do antigo.
import { describe, expect, it } from 'vitest';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import type { Objeto } from '../../src/core/validar';
import { SLOTS_CLASSE, type Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { lerFichaDoMundo, fichaNova } from '../../src/mundo/ficha-mundo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { rankDeClassePeloNivel } from '../../src/progression/habilidades-classe';
import { idItemBase } from '../../src/progression/gerar-item-base';
import { MIGRACOES } from '../../src/save/esquema';
import { reequiparArqueiro } from '../../src/save/migracao-arqueiro';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const REINO = reinoDoConteudo(CONTEUDO);
function obter<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw Error('ausente');
  return v;
}

/** Um Arqueiro como o jogo antigo o gravava: Tiro carregado, Chuva e Armadilha. */
function antigo(nivel = 20, barra: (string | null)[] = ['flecha_perfurante', 'chuva_de_flechas', 'armadilha_fisico', null, null, null]): Entidade {
  const e = criarJogador(obter(CONTEUDO.classes.get('arqueiro')), 'j', 0, 0, ctx.balance);
  e.nivel = nivel;
  const bolsa = obter(e.bolsa);
  bolsa.conhecidas = [
    { id: 'flecha_perfurante', rank: 2, caminhos: [] },
    { id: 'chuva_de_flechas', rank: 2, caminhos: [] },
    { id: 'armadilha_fisico', rank: 2, caminhos: [] },
  ];
  bolsa.barra = barra;
  bolsa.equipamento.arma_principal = { invId: 'a1', itemId: idItemBase('lanca', 'comum', null, 1, 7), qtd: 1, ref: null };
  e.ataqueBasico = 'basico_lanca';
  e.movimentoClasse = { ativo: 'camuflagem', cargas: { camuflagem: [90], disparada: [40] } };
  return e;
}
const migrar = (e: Entidade): Entidade => {
  const r = obter(MIGRACOES[37])({ estado: { entidades: [e] }, fasesVisitadas: { a: { entidades: [e] } } });
  expect((r.fasesVisitadas as { a: { entidades: Entidade[] } }).a.entidades[0]).toEqual((r.estado as { entidades: Entidade[] }).entidades[0]);
  return obter((r.estado as { entidades: Entidade[] }).entidades[0]);
};

describe('o kit novo nos Arqueiros que já existem', () => {
  it('a Flecha herdeira e o Feixe polar entram nas teclas da Chuva e da Armadilha, que continuam aprendidas', () => {
    const antes = antigo();
    const e = migrar(antes);
    const bolsa = obter(e.bolsa);
    expect(bolsa.barra).toEqual(['flecha_perfurante', 'flecha_herdeira', 'explosao_gelo', null, null, null]);
    expect(bolsa.conhecidas.slice(0, 3)).toEqual(obter(antes.bolsa).conhecidas);
    expect(bolsa.conhecidas.find((c) => c.id === 'flecha_herdeira')?.rank).toBe(rankDeClassePeloNivel(ctx, 'flecha_herdeira', 20, []));
    expect(bolsa.conhecidas.find((c) => c.id === 'explosao_gelo')?.rank).toBe(1);
  });

  it('quem já tinha escolhido outras skills fica com elas na barra', () => {
    const barra = ['olho_de_aguia', 'marca_do_cacador', 'projetil_fisico', 'chuva_fisico', 'fragmentos_fisico', 'nova_fisico'];
    const bolsa = obter(migrar(antigo(30, barra)).bolsa);
    expect(bolsa.barra).toEqual(barra);
    expect(bolsa.conhecidas.map((c) => c.id)).toEqual(expect.arrayContaining(['flecha_herdeira', 'explosao_gelo']));
  });

  it('a arma na mão passa a ser arremessada, e o X vira a Linha do Espelho', () => {
    const e = migrar(antigo());
    expect(e.ataqueBasico).toBe('arremesso_basico_lanca');
    expect(e.movimentoClasse).toEqual({ ativo: 'linha_do_espelho', cargas: { disparada: [40] } });
  });

  it('as outras classes não mudam', () => {
    const mago = criarJogador(obter(CONTEUDO.classes.get('mago')), 'm', 0, 0, ctx.balance);
    expect(migrar(mago)).toEqual(mago);
  });

  it('a ficha do Mundo recebe o kit uma vez só, e o servidor o aceita', () => {
    const nova = obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'arqueiro', 'Teste', 'p1'));
    const personagem = obter(pedidoDoPersonagem(antigo()));
    const lida = obter(lerFichaDoMundo({ ...nova, versao: 4, personagem }, REINO));
    const barra = ['flecha_perfurante', 'flecha_herdeira', 'explosao_gelo', null, null, null];
    expect((lida.personagem.bolsa as unknown as { barra: unknown }).barra).toEqual(barra);
    const noServidor = obter(conferirPersonagem(lida.personagem, ctx, 'x', 'jog'));
    expect(obter(noServidor.entidade.bolsa).barra).toEqual(barra);
    // Depois de lida na versão nova, a escolha do jogador é dele: a Chuva de volta na barra fica.
    const escolhida = { ...lida, personagem: { ...lida.personagem, bolsa: { ...(lida.personagem.bolsa as unknown as Objeto), barra: ['flecha_perfurante', 'chuva_de_flechas', 'armadilha_fisico', null, null, null] } } };
    const deNovo = obter(lerFichaDoMundo(escolhida, REINO));
    expect((deNovo.personagem.bolsa as unknown as { barra: unknown[] }).barra.slice(0, SLOTS_CLASSE)).toEqual(['flecha_perfurante', 'chuva_de_flechas']);
  });

  it('uma bolsa torta passa sem erro', () => {
    expect(reequiparArqueiro({ classeId: 'arqueiro' }, 1, ctx)).toEqual({ classeId: 'arqueiro' });
  });
});
