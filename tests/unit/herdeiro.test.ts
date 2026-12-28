// O modelo esculpido do Herdeiro Carmesim (28/12/2026, D-260): os dois arquivos abrem, têm as mesmas peças e se prendem só a ossos
// que o esqueleto do Mago tem.

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { lerModelo, type PecaPronta } from '../../src/render/vivos/herdeiro/modelo';
import repouso from '../../tools/skins/herdeiro/repouso.json';

const abrir = (medida: string): PecaPronta[] => {
  const b = gunzipSync(readFileSync(`src/assets/modelos/herdeiro-${medida}.bin`));
  return lerModelo(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};
const triangulos = (pecas: readonly PecaPronta[]) => pecas.reduce((t, p) => t + (p.geometria.index?.count ?? 0) / 3, 0);
const cheia = abrir('cheia'), leve = abrir('leve');

describe('o modelo do Herdeiro Carmesim', () => {
  it('tem as mesmas peças e materiais no retrato e no jogo', () => {
    const nomes = (l: readonly PecaPronta[]) => l.map((p) => `${p.nome}:${p.material}`).sort();
    expect(nomes(leve)).toEqual(nomes(cheia));
  });

  it('a medida do jogo é bem mais leve que a do retrato', () => {
    expect(triangulos(leve)).toBeLessThan(350_000);
    expect(triangulos(cheia)).toBeGreaterThan(triangulos(leve) * 4);
  });

  it.each([['cheia', cheia], ['leve', leve]] as const)('%s: índices e ossos válidos em toda peça', (_medida, pecas) => {
    const ossos = new Set(Object.keys(repouso));
    for (const p of pecas) {
      const n = p.geometria.getAttribute('position').count, idx = p.geometria.index?.array ?? [];
      let maior = 0, menor = 0;
      for (const i of idx) { maior = Math.max(maior, i); menor = Math.min(menor, i); }
      expect(menor, p.nome).toBe(0);
      expect(maior, p.nome).toBeLessThan(n);
      for (const o of p.tabela) expect(ossos.has(o), `${p.nome}: ${o}`).toBe(true);
      for (const a of ['sa', 'sb']) for (const v of p.geometria.getAttribute(a).array) if (v >= p.tabela.length) throw new Error(`${p.nome}: osso fora da tabela`);
    }
  });
});
