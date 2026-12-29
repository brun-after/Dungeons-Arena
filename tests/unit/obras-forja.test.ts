import { montarLugar } from '../../src/mundo/lugares';
import { modoPorId } from '../../src/core/conteudo';
import { describe, expect, it } from 'vitest';
import dados from '../../src/data/obras-forja.json';
import reino from '../../src/data/mundo/reino-central.json';
import { CONTEUDO } from '../apoio/fases';

describe('Catálogo de Filo', () => {
  it('monta uma estação identificável em cada uma das doze regiões', () => {
    const mapa = CONTEUDO.reinos.get('reino_central');
    if (!mapa) throw Error();
    for (const [i, e] of dados.estacoes.entries()) {
      const regiao = mapa.regioes.find(r => r.id === e.regiao);
      if (!regiao) throw Error();
      const { estado, ctx } = montarLugar(CONTEUDO, mapa, { tipo: 'regiao', regiao }, modoPorId(CONTEUDO, 'mundo'));
      const estacoes = estado.objetos.filter(o => o.ref === 'forja:' + String(i + 1));
      expect(estacoes, regiao.id).toHaveLength(1);
      expect(estacoes[0]).toMatchObject({ ...ctx.fase.spawns[0], tipo: 'poste_tocha' });
    }
  }, 60000);
  it('confere estações, materiais e identificadores das 60 peças exclusivas', () => {
    expect(dados.pecas).toHaveLength(60);
    expect(new Set(dados.pecas.map(p => p.nome)).size).toBe(60);
    expect(dados.estacoes).toHaveLength(12);
    for (const [i, p] of dados.pecas.entries()) {
      expect(p.id).toBe('F' + String(i + 1).padStart(2, '0'));
      expect(CONTEUDO.itens.get(p.ingrediente)?.tipo).toBe('material');
      expect(dados.slots[p.slot]).toBeTruthy();
      expect(p.grau < 3 ? p.estacao === 0 : !!dados.estacoes[p.estacao - 1]).toBe(true);
    }
    for (const [i, e] of dados.estacoes.entries()) {
      expect(reino.regioes.find(r => r.id === e.regiao)?.nome).toBe(e.lugar);
      expect(dados.pecas.some(p => p.estacao === i + 1)).toBe(true);
    }
  });
  it('confere os 160 encantamentos em cinco graus e as 40 combinações únicas', () => {
    expect(dados.familias).toHaveLength(16);
    const nomes = new Set<string>();
    for (const f of dados.familias) {
      expect(CONTEUDO.itens.get(f.material)?.tipo).toBe('material');
      expect(f.encantos).toHaveLength(10);
      for (const c of f.encantos) {
        nomes.add(c.nome);
        expect(c.efeitos).toHaveLength(5);
        expect(c.efeitos[4]).toContain(':');
      }
    }
    expect(nomes.size).toBe(160);
    expect(new Set(dados.ressonancias.map(r => [...r.familias].sort().join('-'))).size).toBe(40);
    for (const r of dados.ressonancias) for (const f of r.familias) expect(dados.familias.some(a => a.nome === f)).toBe(true);
  });
});
