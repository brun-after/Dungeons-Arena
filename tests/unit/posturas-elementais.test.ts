import { expect, it } from 'vitest';
import { absorverEscudo, aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { sinaisDasPosturas, SINAL } from '../../src/render/posturas-elementais';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function preparar(id: string) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get('guerreiro');
  if (!classe) throw Error('Classe ausente');
  const ator = comKit(criarJogador(classe, 'portador', 3, 3, ctx.balance), [id]);
  estado.entidades.push(ator);
  const antes = ator.hp;
  simular(estado, ctx, [{ tick: estado.tick, entidadeId: ator.id, cmd: { t: 'usarHabilidade', id } }], [], DT_MS);
  expect(sinaisDasPosturas(ator.efeitos, estado.tick)).toBe(0);
  for (let i = 0; i < 90 && !ator.efeitos.some(e => e.habilidadeId === id); i++) simular(estado, ctx, [], [], DT_MS);
  return { ctx, estado, ator, antes };
}

it.each([
  ['postura_fogo', SINAL.fogo],
  ['postura_raio', SINAL.marcha | SINAL.punhos], ['postura_sagrado', SINAL.manto],
] as const)('%s mostra somente as partes válidas entre a aplicação e o fim', (id, sinais) => {
  const { ator, estado, antes } = preparar(id);
  expect(sinaisDasPosturas(ator.efeitos, estado.tick)).toBe(sinais);
  const fim = Math.max(...ator.efeitos.map(f => f.ateTick));
  expect(sinaisDasPosturas(ator.efeitos, fim)).toBe(0);
  if (id === 'postura_raio') expect(ator.hp).toBeLessThan(antes);
});

it('um efeito da antiga Forma de pedra ainda expira corretamente ao retomar a fase', () => {
  const { ator, estado } = preparar('escudo_terra');
  for (const e of ator.efeitos) if (e.habilidadeId === 'escudo_terra') e.habilidadeId = 'postura_terra';
  expect(sinaisDasPosturas(ator.efeitos, estado.tick)).toBe(SINAL.couraca | SINAL.botas);
  absorverEscudo(ator, 1000, estado.tick);
  expect(sinaisDasPosturas(ator.efeitos, estado.tick)).toBe(SINAL.botas);
});

it('um brado posterior não estende o fogo e duas posturas podem coexistir sobre o mesmo bônus', () => {
  const { ator, estado, ctx } = preparar('postura_fogo');
  const fim = Math.max(...ator.efeitos.map(f => f.ateTick));
  const origem = { id: ator.id, x: ator.x, y: ator.y };
  const bonus = construirEfeito('bonus_dano', { pct: 10, duracaoMs: 12000 });
  aplicarEfeito(estado, ctx, ator, bonus, { ...origem, habilidadeId: 'postura_sagrado' }, null, []);
  aplicarEfeito(estado, ctx, ator, bonus, { ...origem, habilidadeId: 'brado' }, null, []);
  expect(sinaisDasPosturas(ator.efeitos, estado.tick)).toBe(SINAL.fogo | SINAL.manto);
  expect(sinaisDasPosturas(ator.efeitos, fim)).toBe(SINAL.manto);
});
