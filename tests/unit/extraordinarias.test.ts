import { describe, expect, it } from 'vitest';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { EXTRAORDINARIAS } from '../../src/combat/fusao/extraordinarias';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { bonusDaHabilidade } from '../../src/ui/bonus-habilidade';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | null | undefined): T {
  if (v == null) throw new Error('Ausente');
  return v;
}

describe('uma propriedade por transmutação', () => {
  for (const [tipo, regra] of Object.entries(EXTRAORDINARIAS)) {
    it(regra.nome + ' em qualquer ordem e raridade, sem exigir repetição', () => {
      const material = regra.material ?? null;
      for (const partes of [regra.partes, [...regra.partes].reverse()]) {
        for (const raridade of [1, 2, 3] as const) {
          const receita = { partes, material, raridade };
          const normal = obter(resolverHabilidade(ctx, idDaFusao({ ...receita, runas: [] })));
          const h = obter(resolverHabilidade(ctx, idDaFusao({ ...receita, runas: [regra.runa] })));
          expect(normal.extraordinaria).toBeUndefined();
          expect(h.extraordinaria).toBe(tipo);
          expect(h.nome.startsWith(regra.nome)).toBe(true);
          expect(h.recargaMs).toBe(normal.recargaMs);
          expect(h.custoRecurso).toBe(normal.custoRecurso);
          expect(bonusDaHabilidade(ctx, h).filter(b => b.fonte === 'extraordinaria')).toMatchObject([{ titulo: regra.nome }]);
        }
      }
    });
  }
  it('a runa serve ao par condutor, e o material pode ocupar qualquer encaixe', () => {
    const h = (id: string) => obter(resolverHabilidade(ctx, id)).extraordinaria;
    expect(h('f__projetil_fogo__rr_fogo__mm_filacterio_rachado__mm_filacterio_rachado__mm_filacterio_rachado')).toBe('supernova');
    expect(h('f__investida_fisico__explosao_sagrado__cura_sagrado__rr_sagrado_trevas')).toBe('retorno');
    expect(h('f__cura_sagrado__investida_fisico__explosao_sagrado__rr_sagrado')).toBeUndefined();
    expect(h('f__projetil_fogo__rr_trevas__mm_filacterio_rachado')).toBeUndefined();
    expect(h('f__projetil_fogo__cura_sagrado__rr_fogo__mm_filacterio_rachado')).toBeUndefined();
  });
});

const id = 'f__investida_fisico__explosao_sagrado__rr_sagrado';
function avancar() {
  const st = criarEstado({ semente: 18, faseId: ctx.fase.id });
  const j = comKit(criarJogador(obter(ctx.conteudo.classes.get('mago')), 'j', 2, 5, ctx.balance), [id]);
  const alvo = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), 'g', 7, 5, ctx.balance);
  st.entidades.push(j, alvo);
  const saida: EventoSimulacao[] = [];
  expect(iniciarAcao(st, ctx, j, id, { x: 8, y: 5 }, saida)).toBe(true);
  st.tick = obter(j.acao).lancamentoTick;
  processarAcoes(st, ctx, saida);
  expect(j.retornoCelestial).toBeUndefined();
  st.tick = obter(st.fases?.find(f => f.pulso)).tick;
  processarAcoes(st, ctx, saida);
  expect(j.x).toBeGreaterThan(2);
  expect(j.retornoCelestial).toMatchObject({ x: 2, y: 5, ateTick: st.tick + ticksDe(2000) });
  return { st, j, alvo, saida };
}

describe('Retorno Celestial', () => {
  it('volta uma vez com mana zero, ignora a nova mira e conserva recarga e vida do alvo', () => {
    const { st, j, alvo, saida } = avancar();
    j.mana = 0;
    const recargas = { ...st.recargas };
    const hp = alvo.hp;
    saida.length = 0;
    expect(iniciarAcao(st, ctx, j, id, { x: 9, y: 7 }, saida)).toBe(true);
    expect(j).toMatchObject({ x: 2, y: 5, mana: 0 });
    expect(j.retornoCelestial).toBeUndefined();
    expect(st.recargas).toEqual(recargas);
    expect(alvo.hp).toBe(hp);
    expect(saida.some(e => e.t === 'impacto' || e.t === 'pulsoAlquimico')).toBe(false);
    expect(saida.some(e => e.t === 'extraordinaria' && e.fase === 'impacto')).toBe(true);
    expect(iniciarAcao(st, ctx, j, id, undefined, saida)).toBe(false);
  });
  it('preserva a janela se a origem estiver ocupada ou houver parede no caminho', () => {
    const { st, j, saida } = avancar();
    const mapa = [...SALA_ABERTA];
    mapa[5] = '#..#.......#';
    expect(iniciarAcao(st, contexto(faseDeTexto(mapa)), j, id, undefined, saida)).toBe(false);
    const aliado = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'a', 2, 5, ctx.balance);
    st.entidades.push(aliado);
    expect(iniciarAcao(st, ctx, j, id, undefined, saida)).toBe(false);
    st.entidades.pop();
    expect(iniciarAcao(st, ctx, j, id, undefined, saida)).toBe(true);
  });
  it('atordoamento bloqueia a volta e a janela expira no limite exato', () => {
    const { st, j, alvo, saida } = avancar();
    aplicarEfeito(st, ctx, j, construirEfeito('atordoar'), alvo, j, saida);
    expect(iniciarAcao(st, ctx, j, id, undefined, saida)).toBe(false);
    st.tick = obter(j.retornoCelestial).ateTick;
    processarAcoes(st, ctx, saida);
    expect(j.retornoCelestial).toBeUndefined();
    expect(saida.some(e => e.t === 'extraordinaria' && e.fase === 'fim')).toBe(true);
  });
  it('a cópia e os patches preservam a janela, efeitos ativos e sua remoção', () => {
    const { st, j, saida } = avancar();
    const gerador = new GeradorDePatches();
    const base = clonarEstado(st);
    gerador.gerar(base);
    st.tick++;
    st.coroasDoInverno = [{ atorId: j.id, geracao: j.geracao, raio: 2, x: 1, y: 1, ateTick: 1000, atingidos: ['a'] }];
    st.supernovas = [{ x: 3, y: 3, donoId: j.id, acaoId: 9, dano: 10, tick: 1000 }];
    st.pactosDeSangue = [{ atorId: j.id, geracao: 0, aliadoId: 'a', geracaoAliado: 0, vitimaId: 'g', geracaoVitima: 0, ateTick: 1000, restante: 5, fracao: 0 }];
    const copia = clonarEstado(st);
    expect(recortarPorInteresse(copia, 'ausente', 10)).toMatchObject({ coroasDoInverno: [], pactosDeSangue: [], supernovas: [] });
    expect(recortarPorInteresse(copia, j.id, 1)).toMatchObject({ coroasDoInverno: [], supernovas: [] });
    const atual = aplicarPatch(base, gerador.gerar(copia));
    expect(atual).toEqual(st);
    st.coroasDoInverno[0]?.atingidos.push('b');
    expect(copia.coroasDoInverno?.[0]?.atingidos).toEqual(['a']);
    delete st.coroasDoInverno;
    delete st.pactosDeSangue;
    delete st.supernovas;
    st.tick = obter(j.retornoCelestial).ateTick;
    processarAcoes(st, ctx, saida);
    expect(aplicarPatch(atual, gerador.gerar(st))).toEqual(st);
  });
});
