// 13/12/2026: a preparação das skills do Guerreiro fora da classe é quase nada (o teto
// `ajustesClasses.guerreiro.conjuracaoMaxMs`), também nas de transmutação, que herdam a preparação mais longa das
// partes; as da classe e as das outras classes seguem como eram.
import { describe, expect, it } from 'vitest';
import { iniciarAcao } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function preparo(classeId: string): { ticks: number; skill: number } {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 5, faseId: 'teste' });
  const classe = CONTEUDO.classes.get(classeId);
  const boneco = CONTEUDO.presets.get('boneco');
  if (!classe || !boneco) throw new Error('conteúdo ausente');
  const j = criarJogador(classe, 'j', 3, 5, ctx.balance);
  j.autoAtaque = false;
  j.habilidades.push('bola_de_fogo');
  j.mana = 999;
  estado.entidades.push(j, criarInimigo(boneco, 'b', 6, 5, ctx.balance));
  const eventos: EventoSimulacao[] = [];
  expect(iniciarAcao(estado, ctx, j, 'bola_de_fogo', 'b', eventos)).toBe(true);
  const bola = resolverHabilidade(ctx, 'bola_de_fogo');
  return { ticks: (j.acao?.lancamentoTick ?? 0) - estado.tick, skill: ticksDe(bola?.conjuracaoMs ?? 0) };
}

describe('preparação do Guerreiro', () => {
  it('a skill longa sai quase na hora com o Guerreiro e no tempo dela com o Mago', () => {
    const ctx = contexto(faseDeTexto(SALA_ABERTA));
    const guerreiro = preparo('guerreiro');
    expect(guerreiro.skill).toBeGreaterThan(ticksDe(ctx.balance.ajustesClasses.guerreiro.conjuracaoMaxMs));
    expect(guerreiro.ticks).toBeLessThanOrEqual(ticksDe(ctx.balance.ajustesClasses.guerreiro.conjuracaoMaxMs));
    expect(preparo('mago').ticks).toBeGreaterThan(guerreiro.ticks);
  });
});
