// O que voa na cena 3D (27/12/2026, D-255): a haste que verga sem esticar, a forma que o nome promete e quem desenha cada fase.

import { describe, expect, it } from 'vitest';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import type { Habilidade } from '../../src/combat/habilidades';
import { feitioDoVoo, formaPeloNome, lancaDe } from '../../src/render/cena3d/voo/feitios';
import { Haste, Mola, NOS, queda, Rumo, soma, unidade, type P3 } from '../../src/render/cena3d/voo/fisica';
import { Guia } from '../../src/render/cena3d/voo/guia';
import { atira, conjuraNo3d, desenhaNo3d } from '../../src/render/voo-no-3d';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const X: P3 = { x: 1, y: 0, z: 0 }, Z: P3 = { x: 0, y: 0, z: 1 }, QUADRO = 1 / 60;
const skill = (id: string): Habilidade => {
  const h = resolverHabilidade(ctx, id);
  if (!h) throw new Error(`sem a skill ${id}`);
  return h;
};
const comprimento = (h: Haste) => h.nos.slice(1).reduce((s, n, i) => s + dist(n, h.nos[i] ?? n), 0);

describe('a haste', () => {
  const feitio = { comprimento: 1.4, rigidez: 420, freio: 15 };

  it('verga na curva sem mudar de comprimento e se endireita depois', () => {
    const h = new Haste({ x: 0, y: 1, z: 0 }, X, feitio);
    let p: P3 = { x: 0, y: 1, z: 0 }, torta = 0;
    for (let i = 0; i < 20; i++) h.seguir((p = soma(p, X, 12 * QUADRO)), X, QUADRO);
    for (let i = 0; i < 8; i++) {
      h.seguir((p = soma(p, Z, 12 * QUADRO)), Z, QUADRO);
      torta = Math.max(torta, h.curva());
      expect(comprimento(h)).toBeCloseTo(1.4, 5);
    }
    expect(torta).toBeGreaterThan(0.08);
    for (let i = 0; i < 120; i++) h.seguir(p, Z, QUADRO);
    expect(h.curva()).toBeLessThan(0.02);
    expect(h.rumo().z).toBeGreaterThan(0.99);
  });

  it('treme quando crava e assenta', () => {
    const h = new Haste({ x: 0, y: 1, z: 0 }, X, feitio);
    h.sacudir({ x: 0, y: 1, z: 0 }, 5);
    let maior = 0;
    for (let i = 0; i < 12; i++) {
      h.seguir({ x: 0, y: 1, z: 0 }, X, QUADRO);
      maior = Math.max(maior, h.curva());
    }
    expect(maior).toBeGreaterThan(0.03);
    for (let i = 0; i < 150; i++) h.seguir({ x: 0, y: 1, z: 0 }, X, QUADRO);
    expect(h.curva()).toBeLessThan(0.01);
  });

  it('aguenta o quadro parado, o quadro longo e o salto sem estourar', () => {
    const h = new Haste({ x: 0, y: 1, z: 0 }, X, { ...feitio, rigidez: 1500, freio: 40 });
    for (const [p, dt] of [[{ x: 0.1, y: 1, z: 0 }, 0], [{ x: 2, y: 1, z: 1 }, 5], [{ x: 40, y: 1, z: -30 }, QUADRO]] as const) h.seguir(p, X, dt);
    expect(h.nos).toHaveLength(NOS);
    for (const n of h.nos) expect(Number.isFinite(n.x + n.y + n.z)).toBe(true);
    expect(comprimento(h)).toBeCloseTo(1.4, 5);
  });
});

describe('o rumo, a mola, a guia e a queda', () => {
  it('dá meia-volta sem estalar', () => {
    const r = new Rumo(X, 70, 11);
    let antes = r.d;
    for (let i = 0; i < 90; i++) {
      const d = r.seguir({ x: -1, y: 0, z: 0 }, QUADRO);
      expect(dist(d, antes)).toBeLessThan(0.45);
      antes = d;
    }
    expect(antes.x).toBeLessThan(-0.95);
  });

  it('a mola chega e fica', () => {
    const m = new Mola(0, 70, 11);
    for (let i = 0; i < 180; i++) m.seguir(1, QUADRO);
    expect(m.x).toBeCloseTo(1, 2);
  });

  it('a guia anda macio entre os avisos da simulação', () => {
    const v = 10, g = new Guia({ x: 0, y: 1, z: 0 }, { x: v, y: 0, z: 0 });
    let onde = 0, antes = 0, maior = 0;
    for (let q = 1; q <= 60; q++) {
      if (q % 3 === 0) onde = v * q * QUADRO;
      const p = g.seguir({ x: onde, y: 1, z: 0 }, QUADRO);
      if (q > 6) maior = Math.max(maior, Math.abs(p.x - antes - v * QUADRO));
      antes = p.x;
    }
    // Sem a guia, o corpo pararia dois quadros e saltaria três passos no terceiro.
    expect(maior).toBeLessThan(v * QUADRO * 0.8);
    expect(Math.abs(antes - onde)).toBeLessThan(0.6);
  });

  it('o que cai bate no chão, quica uma vez e para', () => {
    expect(queda(1, 0, 0).alto).toBe(1);
    const tempos = Array.from({ length: 200 }, (_, i) => queda(1, 0, i / 100));
    expect(Math.min(...tempos.map((t) => t.alto))).toBeGreaterThanOrEqual(0);
    expect(tempos.at(-1)).toEqual({ alto: 0, parou: true });
  });

  it('o rumo sem tamanho usa a reserva', () => {
    expect(unidade({ x: 0, y: 0, z: 0 }, Z)).toEqual(Z);
  });
});

describe('o corpo que o nome promete', () => {
  it('lê a primeira palavra, com ou sem acento', () => {
    expect(formaPeloNome('Seta estrondosa de relâmpago')).toBe('seta');
    expect(formaPeloNome('Lança Errante')).toBe('lanca');
    expect(formaPeloNome('Lâmina arremessada')).toBe('lamina');
    expect(formaPeloNome('Míssil arcano')).toBe('esfera');
    expect(formaPeloNome('Marca da morte')).toBeNull();
  });

  it('o livro gerado voa como o nome e na matéria dele', () => {
    const h = skill('g_22_10'), f = feitioDoVoo(h);
    expect(h.nome).toBe('Seta estrondosa de relâmpago');
    expect([f.forma, f.materia]).toEqual(['seta', 'raio']);
  });

  it('toda skill que atira tem um feitio com medidas que servem', () => {
    let vistas = 0;
    for (const id of ctx.conteudo.definicoes.keys()) {
      const h = resolverHabilidade(ctx, id);
      if (!h || !atira(h)) continue;
      const f = feitioDoVoo(h);
      vistas++;
      expect(f.comprimento, id).toBeGreaterThan(0.2);
      expect(f.comprimento, id).toBeLessThan(3);
      expect(f.raio, id).toBeGreaterThan(0.01);
    }
    expect(vistas).toBeGreaterThan(60);
  });

  it('a Lança Errante é uma lança em qualquer elemento', () => {
    for (const el of ['fogo', 'gelo', 'raio', 'terra', 'veneno', 'trevas', 'sagrado', 'psiquico', 'vento'] as const) expect(lancaDe(el, 1.3)).toMatchObject({ forma: 'lanca', materia: el });
  });
});

describe('quem desenha cada fase', () => {
  it('a skill que voa é toda da cena 3D', () => {
    for (const id of ['g_22_10', 'projetil_fogo', 'lance_gelo']) for (const fase of ['preparo', 'voo', 'impacto'] as const) expect(desenhaNo3d(ctx, skill(id), fase), `${id} ${fase}`).toBe(true);
  });

  it('a fusão de área junta a matéria na cena 3D e guarda a figura do grimório', () => {
    const h = skill('f__projetil_fogo__projetil_gelo');
    expect(conjuraNo3d(ctx, h)).toBe(true);
    expect(desenhaNo3d(ctx, h, 'impacto')).toBe(false);
    expect(feitioDoVoo(h).liga).not.toBeNull();
  });

  it('o golpe da arma e a passiva seguem com o desenho deles', () => {
    let basicas = 0;
    for (const [id, def] of ctx.conteudo.definicoes) {
      const h = resolverHabilidade(ctx, id);
      if (!h || (!def.basico && !h.passiva)) continue;
      basicas++;
      for (const fase of ['preparo', 'voo', 'impacto'] as const) expect(desenhaNo3d(ctx, h, fase), id).toBe(false);
    }
    expect(basicas).toBeGreaterThan(5);
  });
});
