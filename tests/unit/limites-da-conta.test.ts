// 23/12/2026 (D-231): o banco só aceita como descoberta o que o diário do jogo produz. A regra mora na migração; aqui, a
// conferência de que nenhuma entrada de verdade fica de fora (e de que um tipo novo no diário não é esquecido lá).

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { entradasDoDiario, TIPOS_DE_ENTRADA } from '../../src/progression/diario';
import { CONTEUDO } from '../apoio/fases';

const sql = readFileSync('supabase/migrations/20261223120000_limites_da_conta.sql', 'utf8');
const formato = new RegExp(/p_entrada !~ '([^']+)'/.exec(sql)?.[1] ?? '(?!)');

it('toda entrada do diário passa pela regra do banco; texto livre, não', () => {
  const entradas = entradasDoDiario({ conteudo: CONTEUDO }).map((e) => e.id);
  expect(entradas.length).toBeGreaterThan(300);
  expect(entradas.filter((e) => !formato.test(e) || e.length > 80)).toEqual([]);
  for (const tipo of TIPOS_DE_ENTRADA) expect(formato.test(`${tipo}:algo`)).toBe(true);
  expect(formato.test('criatura:goblin:caiu')).toBe(true);
  for (const ruim of ['', 'combo:', 'outra:coisa', 'combo:<script>', 'combo:com espaço', 'combo:a\nb']) expect(formato.test(ruim)).toBe(false);
});
