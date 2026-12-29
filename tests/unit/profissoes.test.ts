import { clonarSemPrivados } from '../../src/entities/entidade';
import { grauVisivel } from '../../src/progression/insignia';
import { expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { clonarBolsa } from '../../src/entities/clonar-bolsa';
import { concluirTrabalho, lerProfissoes, maestria, marcoDaFusao, xpDoNivel } from '../../src/progression/profissoes';
import { prepararPocao } from '../../src/progression/preparo-pocao';
import { forjar } from '../../src/progression/forja';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { conferirExtras } from '../../src/coop/conferir-extras';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function jogador() {
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error('classe');
  const j = criarJogador(classe, 'a', 2, 2, ctx.balance);
  if (!j.bolsa) throw Error('bolsa');
  return { j, b: j.bolsa, estado: criarEstado({ semente: 4, faseId: 'teste' }) };
}

it('curva independente, bônus de variedade, frações e teto', () => {
  const { b } = jogador();
  expect([1,20,40,60,80,100].map(xpDoNivel)).toEqual([0,1102,3042,5782,9322,13662]);
  expect(maestria(b, 'ferraria').nivel).toBe(0);
  for (let n = 0; n < 5; n++) concluirTrabalho(b, 'ferraria', 'a', 1);
  expect(maestria(b, 'ferraria')).toMatchObject({ nivel: 2, xp: 55 });
  concluirTrabalho(b, 'ferraria', 'a', 1);
  concluirTrabalho(b, 'ferraria', 'b', 2);
  expect(maestria(b, 'ferraria').xp).toBe(99.5);
  for (let n = 0; n < 1000; n++) concluirTrabalho(b, 'ferraria', 'c', 5);
  expect(maestria(b, 'ferraria')).toMatchObject({ nivel: 100, xp: 13662, grau: 5, proximo: null });
  expect(maestria(b, 'pocoes').nivel).toBe(0);
});

it('não premia falha de validação ou portal e persiste trabalhos reais', () => {
  const { estado, j, b } = jogador();
  b.mochila = [];
  prepararPocao(estado, j, ctx, 'pocao_vida', []);
  expect(b.profissoes).toBeUndefined();
  b.mochila.push({ invId: 'a', itemId: 'erva_curativa', qtd: 3, ref: null });
  prepararPocao(estado, j, ctx, 'pocao_vida', []);
  expect(maestria(b, 'pocoes').xp).toBe(15);
  estado.objetos.push(novoObjeto('l', 'loja', 2, 2, { ref: 'ferreiro' }));
  j.interacao = { tipo: 'loja', objetoId: 'l', ateTick: 100 };
  b.ouro = 8;
  b.mochila.push({ invId: 'm', itemId: 'minerio_ferro', qtd: 4, ref: null });
  forjar(estado, ctx, j, 'ferreiro_espada_curta', null, []);
  expect(maestria(b, 'ferraria').xp).toBe(15);
  const volta = jogador().b;
  conferirExtras(ctx, { profissoes: b.profissoes }, volta, 12);
  expect(volta.profissoes).toEqual(b.profissoes);
  const copia = clonarBolsa(volta);
  concluirTrabalho(copia, 'pocoes', 'pocao_vida', 1);
  expect(volta.profissoes).toEqual(b.profissoes);
  expect(copia.profissoes).not.toEqual(b.profissoes);
  expect(lerProfissoes({ ferraria: { pontos: Infinity, trabalhos: {} } })).toBeUndefined();
});

it('estudo e domínio são únicos mesmo ao mudar de raridade', () => {
  const { b } = jogador();
  const f = 'f__projetil_fogo__projetil_gelo';
  concluirTrabalho(b, 'transmutacao', f, 2, true);
  for (const sufixo of ['', '__g2', '__g1']) {
    marcoDaFusao(b, f + sufixo, 'estudo');
    marcoDaFusao(b, f + sufixo, 'dominio');
  }
  expect(maestria(b, 'transmutacao').xp).toBe(117.5);
});

it('só publica a insígnia escolhida e acompanha o grau sem divulgar a bolsa', () => {
  const { j, b } = jogador();
  concluirTrabalho(b, 'ferraria', 'a', 1);
  expect(grauVisivel(clonarSemPrivados(j))).toBe(0);
  b.exibirFerraria = true;
  for (const [i, nivel] of [1, 20, 40, 60, 80].entries()) {
    if (!b.profissoes?.ferraria) throw Error();
    b.profissoes.ferraria.pontos = xpDoNivel(nivel) * 100;
    const publico = clonarSemPrivados(j);
    expect(grauVisivel(publico)).toBe(i + 1);
    expect(publico.bolsa).toBeNull();
  }
});
