import { expect, it } from 'vitest';
import { criarJogador } from '../../src/entities/fabrica';
import { DistribuicaoAtributos } from '../../src/ui/distribuicao-atributos';
import { contexto, faseOficial01 } from '../apoio/fases';

function montar() {
  const ctx = contexto(faseOficial01());
  const classe = ctx.conteudo.classes.get('alquimista');
  if (!classe) throw new Error('Classe ausente');
  const bolsa = criarJogador(classe, 'p1', 1, 1, ctx.balance).bolsa;
  if (!bolsa) throw new Error('Bolsa ausente');
  bolsa.pontosAtributo = 3;
  const ficha = new DistribuicaoAtributos();
  ficha.editar('inteligencia', 1);
  ficha.editar('destreza', 1);
  return { ficha, bolsa, livres: () => ficha.projetar(bolsa, 2, ctx).livres };
}

it('Alquimista com atraso de rede mantém a reserva até a ficha confirmar cada linha e o lote', () => {
  const { ficha, bolsa, livres } = montar();
  expect(ficha.confirmar(bolsa, 0, 'inteligencia')).toEqual({ inteligencia: 1 });
  expect(ficha.atualizar(bolsa, 31, 'aguardando')).toBe(false);
  expect(livres()).toBe(1);
  expect(ficha.confirmar(bolsa, 31)).toBeNull();
  bolsa.atributosBase.inteligencia++;
  bolsa.pontosAtributo--;
  expect(ficha.atualizar(bolsa, 32, 'aguardando')).toBe(true);
  expect(livres()).toBe(1);
  ficha.editar('inteligencia', 1);
  expect(ficha.confirmar(bolsa, 33)).toEqual({ inteligencia: 1, destreza: 1 });
  expect(livres()).toBe(0);
  ficha.limpar();
  expect(livres()).toBe(0);
  // Subiu outro nível no intervalo. A alteração dos atributos identifica o gasto.
  bolsa.atributosBase.inteligencia++;
  bolsa.atributosBase.destreza++;
  bolsa.pontosAtributo += 3 - 2;
  expect(ficha.atualizar(bolsa, 60, 'processado')).toBe(true);
  expect(livres()).toBe(3);
  expect(ficha.confirmar(bolsa, 61)).toBeNull();
});

it('ao fechar durante uma confirmação individual, só a linha enviada continua reservada', () => {
  const { ficha, bolsa, livres } = montar();
  ficha.confirmar(bolsa, 0, 'inteligencia');
  ficha.limpar();
  expect(livres()).toBe(2);
  expect(ficha.quantidade('inteligencia')).toBe(1);
  expect(ficha.quantidade('destreza')).toBe(0);
});

it.each(['taxa', 'sem_conexao', 'processado'] as const)('sem alteração da ficha (%s), informa e permite nova tentativa', retorno => {
  const { ficha, bolsa, livres } = montar();
  const pontos = ficha.confirmar(bolsa, 0);
  expect(ficha.atualizar(bolsa, 3, retorno)).toBe(true);
  expect(ficha.aviso).not.toBe('');
  expect(livres()).toBe(1);
  expect(ficha.confirmar(bolsa, 4)).toEqual(pontos);
  expect(ficha.aviso).toBe('');
});
