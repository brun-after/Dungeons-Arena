import { describe, expect, it } from 'vitest';
import { definicaoDe } from '../../src/combat/compilar-habilidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { criarEstado } from '../../src/core/estado';
import { conferirPersonagem } from '../../src/coop/personagem';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { sortearItensDoAbate } from '../../src/progression/morte';
import { aprenderPorLivro } from '../../src/progression/habilidades-personagem';
import { assinaturaDoLivro } from '../../src/progression/livros-equivalentes';
import { montarFusao } from '../../src/progression/alquimia';
import { migrarMagiasUnificadas, unificarBolsa } from '../../src/save/magias-unificadas';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const original = 'g_1g3qz5_4';
const copia = 'g_1sw5cey_4';
function jogador() {
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error('classe ausente');
  const j = criarJogador(classe, 'j', 2, 2, ctx.balance);
  if (!j.bolsa) throw Error('bolsa ausente');
  return { j, bolsa: j.bolsa };
}

describe('retirada de magias repetidas', () => {
  it.each([...CONTEUDO.magiasRetiradas])('%s sai de combate e do loot e ainda recompõe as fusões existentes', (id, destino) => {
    expect(definicaoDe(ctx, id)).toBeNull();
    expect(CONTEUDO.itens.has('livro_' + id)).toBe(false);
    expect(CONTEUDO.itens.get('livro_' + destino)?.ensina).toBe(destino);
    const fusao = 'f__' + id + '__projetil_gelo';
    expect(definicaoDe(ctx, fusao)?.fusao).toEqual([id, 'projetil_gelo']);
    const { bolsa } = jogador();
    bolsa.conhecidas = [fusao, 'nova_raio'].map(id => ({ id, rank: 1, caminhos: [] }));
    expect(montarFusao(ctx, bolsa, { partes: [fusao, 'nova_raio'], runas: [], material: null })).toMatchObject({ receita: { partes: [id, 'projetil_gelo', 'nova_raio'] } });
  });

  it.each([false,true])('mantém o maior rank nas duas ordens de aprendizado (%s)', inversa => {
    const conhecidas = [{ id: 'fio_sagrado', rank: 2, caminhos: [] }, { id: 'feixe_sagrado', rank: 3, caminhos: ['brutal'] }];
    const bolsa = { conhecidas: inversa ? conhecidas.reverse() : conhecidas, pontosHabilidade: 1, barra: [null, null, 'fio_sagrado', 'feixe_sagrado'],
      liberadas: ['fio_sagrado', 'feixe_sagrado'], compreensao: { fio_sagrado: 87, feixe_sagrado: 25 }, compreensaoAcelerada: ['fio_sagrado'],
      mochila: [{ itemId: 'livro_fio_sagrado', qtd: 2, invId: 'i1' }], estudo: null };
    const nova = unificarBolsa(bolsa, ctx);
    expect(nova).toMatchObject({ conhecidas: [{ id: 'feixe_sagrado', rank: 3, caminhos: ['brutal'] }], pontosHabilidade: 3,
      barra: [null,null,'feixe_sagrado',null], liberadas: ['feixe_sagrado'], compreensao: { feixe_sagrado: 87 }, compreensaoAcelerada: ['feixe_sagrado'],
      mochila: [{ itemId: 'livro_feixe_sagrado', qtd: 2, invId: 'i1' }] });
    expect(unificarBolsa(nova, ctx)).toBe(nova);
  });

  it('converte o estudo, os livros no chão e o estoque da fase visitada', () => {
    const entidade = { id: 'j_1', bolsa: { conhecidas: [], barra: [], estudo: { id: 'postura_terra', restanteTicks: 31 } } };
    const fase = { entidades: [entidade], recargas: { j_1_postura_terra: 95, j_1_escudo_terra: 50 }, objetos: [{ itemId: 'livro_invocar_fisico', itens: ['livro_explosao_fogo'] }] };
    const save = migrarMagiasUnificadas({ estado: fase, fasesVisitadas: { a: fase } }, ctx);
    const esperado = { entidades: [{ bolsa: { estudo: { id: 'escudo_terra', restanteTicks: 31 } } }], recargas: { j_1_escudo_terra: 95 }, objetos: [{ itemId: 'livro_invocar_trevas', itens: ['livro_chuva_fogo'] }] };
    expect(save).toMatchObject({ estado: esperado, fasesVisitadas: { a: esperado } });
  });

  it('trata duas sementes com as mesmas evoluções como um aprendizado e preserva sementes com evoluções distintas', () => {
    expect(assinaturaDoLivro(ctx, original)).toEqual(assinaturaDoLivro(ctx, copia));
    expect(assinaturaDoLivro(ctx, 'g_k2budm_4')).not.toEqual(assinaturaDoLivro(ctx, 'g_63li26_4'));
    const { j, bolsa: ficha } = jogador();
    expect(aprenderPorLivro(j, ctx, original, 1, [])).toBe('ok');
    expect(aprenderPorLivro(j, ctx, copia, 2, [])).toBe('ja_conhece');
    ficha.conhecidas = [{ id: original, rank: 1, caminhos: [] }, { id: copia, rank: 3, caminhos: ['amplo'] }];
    const bolsa = unificarBolsa({ ...ficha }, ctx);
    expect(bolsa.conhecidas).toEqual([{ id: original, rank: 3, caminhos: ['amplo'] }]);
    expect(unificarBolsa(bolsa, ctx)).toBe(bolsa);
  });

  it('um Guerreiro com Esqueleto conserva o rank em Sombra e recupera o ponto do estudo duplicado ao entrar online', () => {
    const { bolsa } = jogador();
    bolsa.conhecidas.push({ id: 'invocar_fisico', rank: 5, caminhos: ['fortificado', 'controle'] });
    bolsa.liberadas = ['invocar_fisico', 'invocar_trevas'];
    bolsa.pontosHabilidade = 1;
    bolsa.estudo = { id: 'invocar_trevas', totalTicks: 7200, restanteTicks: 1600, aceleracoes: 0, velocidade12: 12, fracao12: 0 };
    const recebida = conferirPersonagem({ nivel: 30, bolsa }, ctx, 'j_1', 'guerreiro')?.entidade.bolsa;
    expect(recebida?.conhecidas).toContainEqual({ id: 'invocar_trevas', rank: 5, caminhos: ['fortificado', 'controle'] });
    expect(recebida?.conhecidas.some(c => c.id === 'levante_profano' || c.id === 'invocar_fisico')).toBe(false);
    expect(recebida).toMatchObject({ liberadas: ['invocar_trevas'], pontosHabilidade: 2, estudo: null });
  });

  it('preserva os livros do banco, caixas e chão dos acampamentos ao reabrir a ficha do Mundo', () => {
    const reino = CONTEUDO.reinos.get('reino_central');
    if (!reino) throw Error('reino ausente');
    const ficha = fichaNova(ctx, reino, 'guerreiro', 'Teste', 'aventureiro');
    const item = { invId: 'i1', itemId: 'livro_explosao_fogo', qtd: 3, ref: null };
    const banco = { itens: [item], ouro: 31 };
    const acampamento = { regiao: reino.inicio, caixa: banco, compartilhado: { grupo: 'g', bau: banco }, dropsNoChao: [{ ...item, ateMs: null }] };
    const lida = lerFichaDoMundo({ ...ficha, banco, acampamento, acampamentos: [acampamento] }, reino);
    for (const livro of [lida?.banco.itens[0], lida?.acampamento?.caixa.itens[0], lida?.acampamento?.compartilhado?.bau?.itens[0], lida?.acampamento?.dropsNoChao?.[0], lida?.acampamentos?.[0]?.caixa.itens[0]]) {
      expect(livro).toMatchObject({ itemId: 'livro_chuva_fogo', qtd: 3 });
    }
  });

  it('o abate sorteia outro livro raro quando o primeiro já está na mochila', () => {
    const { j, bolsa } = jogador();
    const goblin = CONTEUDO.presets.get('goblin');
    if (!goblin) throw Error('goblin ausente');
    const inimigo = criarInimigo(goblin, 'g', 5, 5, ctx.balance, { nivel: 4 });
    const garantido = { ...ctx, balance: { ...ctx.balance, geracao: { ...ctx.balance.geracao, chanceLivroRaro: 1 } } };
    function colher() {
      const estado = criarEstado({ semente: 815, faseId: 'teste' });
      const livros: string[] = [];
      sortearItensDoAbate(estado, garantido, inimigo, (item, _qtd, ref) => {
        if (item === 'livro_raro' && ref) livros.push(ref);
      }, 1, 1, j);
      if (!livros[0]) throw Error('livro ausente');
      return livros[0];
    }
    const primeiro = colher();
    bolsa.mochila.push({ itemId: 'livro_raro', ref: primeiro, invId: 'teste', qtd: 1 });
    expect(assinaturaDoLivro(ctx, colher())).not.toBe(assinaturaDoLivro(ctx, primeiro));
  });
});
