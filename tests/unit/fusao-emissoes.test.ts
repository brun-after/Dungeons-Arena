// 29/11/2026: a fusão emite a forma inteira de cada parte (não eixos soltos de cada uma misturados num só desenho).
import { describe, expect, it } from 'vitest';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { ENTREGA_PADRAO } from '../../src/combat/entrega/tipos';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const id = (partes: string[]) => idDaFusao({ partes, runas: [], material: null, raridade: 3 });

describe('emissões da fusão', () => {
  it('as formas de todas as partes saem na fusão, sem repetir e sem a forma padrão', () => {
    const achadas: string[] = [];
    let comVarias = 0;
    for (const a of ctx.conteudo.habilidades.keys()) {
      for (const b of ['explosao_raio', 'explosao_fisico', 'estilhaco_arcano']) {
        if (a === b) continue;
        const h = resolverHabilidade(ctx, id([a, b]));
        if (!h) continue;
        const todas = [h.entrega, ...(h.emissoes ?? [])].filter((e) => !!e);
        const chaves = todas.map((e) => JSON.stringify(e));
        expect(new Set(chaves).size).toBe(chaves.length);
        for (const e of todas) expect(JSON.stringify(e)).not.toBe(JSON.stringify(ENTREGA_PADRAO));
        if (h.emissoes?.length) comVarias++;
        achadas.push(h.id);
      }
    }
    expect(achadas.length).toBeGreaterThan(0);
    expect(comVarias).toBeGreaterThan(0);
  });
});
