// Marco 58 (29/11/2026, D-212): os elos de forma — o que a skill anterior deixou e a de agora pede — e o ritmo.
import { describe, expect, it } from 'vitest';
import { comCombosDoLancamento } from '../../src/combat/combos-assinados';
import { pedeDe, saiDe, type EloDeForma } from '../../src/combat/elos-forma';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import type { Habilidade } from '../../src/combat/habilidades';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarEntidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const hab = (chave: string) => obter(resolverHabilidade(ctx, chave));

function cena(elo: Partial<EloDeForma>) {
  const estado = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const j = criarJogador(obter(CONTEUDO.classes.get('mago')), 'j', 3, 3, ctx.balance);
  const inimigo = criarEntidade({ id: 'i', tipo: 'inimigo', x: 5, y: 3, hpMax: 100, nivel: 1, xpBase: 10 });
  estado.entidades.push(j, inimigo);
  estado.tick = 10;
  j.elo = { habilidadeId: 'outra', tick: 5, sai: [], alvoId: 'i', x: 5, y: 3, fissuras: 0, exposicao: 0, ritmo: 0, ultimoElo: null, ...elo };
  const saida: EventoSimulacao[] = [];
  const lancar = (h: Habilidade) => comCombosDoLancamento(estado, ctx, j, h, inimigo, { x: inimigo.x, y: inimigo.y }, saida);
  const elos = () => saida.flatMap((e) => (e.t === 'eloDeForma' ? [e] : []));
  return { estado, j, inimigo, lancar, elos };
}

describe('elos de forma (D-212)', () => {
  it('a forma diz o que a skill deixa e o que pede', () => {
    expect(saiDe(hab('lance_raio'))).toContain('derruba');
    expect(pedeDe(hab('lance_raio')).has('ceu')).toBe(true);
    expect(saiDe(hab('fio_sagrado'))).toContain('exposto');
    expect(saiDe(hab('fragmentos_gelo'))).toContain('fissura');
  });

  it('Derrubar e cair: o corpo grande derrubou e a skill do céu cobra +35%', () => {
    const c = cena({ sai: ['derruba'] });
    const base = hab('lance_raio');
    const h = c.lancar(base);
    expect(c.elos().map((e) => [e.elo, e.pct])).toEqual([['derrubar_e_cair', 35]]);
    expect(h.multDano).toBeCloseTo(base.multDano * 1.35);
  });

  it('Fissuras: 8% por grão que acertou, no mesmo alvo', () => {
    const c = cena({ sai: ['fissura'], fissuras: 5 });
    c.lancar(hab('lance_gelo'));
    expect(c.elos().map((e) => [e.elo, e.pct])).toEqual([['fissuras', 40]]);
  });

  it('elos seguidos sobem o ritmo; uma skill sem elo o zera', () => {
    const c = cena({ sai: ['derruba'], ritmo: 1, ultimoElo: 'fissuras' });
    c.lancar(hab('lance_raio'));
    expect(c.elos()[0]).toMatchObject({ elo: 'derrubar_e_cair', ritmo: 2, pct: 45 });
    const d = cena({ sai: ['cerco'], ritmo: 3, ultimoElo: 'cerco' });
    d.lancar(hab('lance_raio'));
    expect(d.elos()).toEqual([]);
    expect(d.j.elo?.ritmo).toBe(0);
  });

  it('fora da janela, nenhum elo', () => {
    const c = cena({ sai: ['derruba'], tick: -10_000 });
    c.lancar(hab('lance_raio'));
    expect(c.elos()).toEqual([]);
  });
});
