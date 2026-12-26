import { expect, it } from 'vitest';
import { CONTEUDO } from '../apoio/fases';
import { modoPorId } from '../../src/core/conteudo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import { aceitarResgate, pistas, saquear, soltarResgates, type Resgate } from '../../src/mundo/resgate-saque';

const reino = reinoDoConteudo(CONTEUDO);
function camp(regiao: string, ouro: number): AcampamentoDaFicha {
  return { regiao, x: 10, y: 10, ateMs: 100000, acesoAteMs: 0, caixa: { ouro, itens: [] } };
}

it('separa os donos e agrupa os saques pessoais pela dimensão inclusive no save e na morte do chefe', () => {
  const lugar = lerLugar(reino, 'regiao:campos_do_oeste');
  if (!lugar) throw new Error('região');
  const { ctx, estado } = montarLugar(CONTEUDO, reino, lugar, modoPorId(CONTEUDO, 'mundo'));
  const f = fichaNova(ctx, reino, 'mago', 'Bia', 'b');
  if (!f) throw new Error('ficha');
  const a = camp('campos_do_oeste', 10);
  a.compartilhado = { grupo: 'g', usuarios: [], mesclados: ['b'], bau: { itens: [], ouro: 8 } };
  f.acampamento = camp('bosque_do_sul', 20);
  f.acampamento.mesclado = { dono: 'a', regiao: a.regiao, grupo: 'g', x: 10, y: 10 };
  const host: Resgate[] = [];
  const registros = new Map([['b', { ficha: f, identidade: 'b#1', salas: new Map<string, symbol>() }]]);
  saquear(a, 10, CONTEUDO, 'goblin', 1, host, { dono: 'a', registros, salvar: undefined });
  expect(host[0]?.carga.map(c => c.ouro)).toEqual([10]);
  expect(f.resgates?.[0]?.carga.map(c => c.ouro)).toEqual([20]);
  expect(a.espalhados?.[0]?.qtd).toBe(8);
  if (!f.resgates) throw new Error('missão');
  saquear(camp('bosque_do_sul', 30), 20, CONTEUDO, 'fornalheiro', 45, f.resgates);
  saquear(camp('outra', 40), 30, CONTEUDO, 'lobo', 12, f.resgates);
  saquear(camp('outra2', 50), 40, CONTEUDO, 'goblin', 5, f.resgates);
  const salva = lerFichaDoMundo(JSON.parse(JSON.stringify(f)), reino);
  if (!salva?.resgates) throw new Error('save');
  expect(salva.resgates).toHaveLength(2);
  expect(pistas(salva, reino, CONTEUDO, 100)[0]?.texto).toContain('3 acampamentos');
  const r = salva.resgates[0];
  if (!r) throw new Error('resgate');
  aceitarResgate(salva.resgates, r.id, 100);
  saquear(camp('outra2', 60), 200, CONTEUDO, 'goblin', 1, salva.resgates);
  expect(r.ate).toBe(43200100);
  const inicio = estado.objetos.length;
  soltarResgates(salva.resgates, 300, r.destino, r.chefe, estado, 10, 10, []);
  expect(estado.objetos.slice(inicio).map(o => o.valor)).toEqual([20, 30, 50, 60]);
  expect(salva.resgates.map(m => m.invasor)).toEqual(['lobo']);
});

it('expira cada oferta após 24h sem renovar a mais antiga', () => {
  const lista: Resgate[] = [];
  saquear(camp('a', 1), 0, CONTEUDO, 'goblin', 1, lista);
  saquear(camp('b', 2), 500, CONTEUDO, 'goblin', 1, lista);
  expect(aceitarResgate(lista, lista[0]?.id ?? '', 86400000)).toBe(true);
  expect(lista[0]?.carga.map(c => c.ouro)).toEqual([2]);
});
