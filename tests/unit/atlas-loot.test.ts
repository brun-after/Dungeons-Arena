import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import atlas from '../../src/assets/loot/atlas.json';
import { conteudoOficial } from '../../src/core/conteudo';
import { elixires } from '../../src/progression/elixires';
import { receitasPocoes } from '../../src/progression/receitas-pocao';

describe('atlas de loot no chão', () => {
  const { ids, colunas, lado } = atlas;

  it('reserva um quadro por item na ordem usada pelo gerador', () => {
    const { itens } = conteudoOficial();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...itens.values()].map(item => item.id));
  });

  it('inclui os elixires, as poções e as receitas registradas ao montar o catálogo', () => {
    const quadros = new Set(ids);
    for (const id of elixires.keys()) expect(quadros.has(id), id).toBe(true);
    for (const { itemId, inicial } of receitasPocoes.values()) {
      expect(quadros.has(itemId), itemId).toBe(true);
      if (!inicial) expect(quadros.has('receita_' + itemId), itemId).toBe(true);
    }
  });

  it('confere a grade com as dimensões do WebP publicado', () => {
    const webp = readFileSync(new URL('../../src/assets/loot/atlas.webp', import.meta.url));
    expect(webp.toString('ascii', 0, 4)).toBe('RIFF');
    expect(webp.readUInt32LE(4) + 8).toBe(webp.length);
    expect(webp.toString('ascii', 8, 16)).toBe('WEBPVP8X');
    // O cabeçalho VP8X guarda cada dimensão menos um, em três bytes.
    expect(webp.readUIntLE(24, 3) + 1).toBe(colunas * lado);
    expect(webp.readUIntLE(27, 3) + 1).toBe(Math.ceil(ids.length / colunas) * lado);
  });
});
