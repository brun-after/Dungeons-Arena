import { describe, expect, it } from 'vitest';
import { iniciarFenomeno } from '../../src/combat/fusao/pulsar';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { idGerada } from '../../src/combat/chave-habilidade';
import { definicaoDe, resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { encontro, FAMILIAS, familiaDaParte, historiaDoFenomeno } from '../../src/combat/fusao/fenomenos';
import { definicaoDaFusao } from '../../src/combat/fusao/fundir';
import { idDaFusao } from '../../src/combat/fusao/receita';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { fundivel } from '../../src/progression/alquimia';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const id = (...partes: string[]) => idDaFusao({ partes, runas: [], material: null });
const obter = <T>(v: T | null | undefined): T => {
  if (v == null) throw new Error('Ausente');
  return v;
};
const alvor = id('explosao_sagrado', 'investida_fisico');

describe('transmutação pelo encontro', () => {
  it('todo par ordenado fundível tem uma reação e as oito famílias admitem todos os ecos', () => {
    const ids = [...ctx.conteudo.definicoes.keys(), idGerada(1, 5), idGerada(859, 40)].filter(x => fundivel(ctx, x));
    const defs = new Map(ids.map(x => [x, obter(definicaoDe(ctx, x))]));
    const representativas = new Map([...defs.values()].map(d => [familiaDaParte(d), d]));
    expect(representativas.size).toBe(FAMILIAS.length);
    const gestos = new Set<string>();
    for (const a of FAMILIAS) for (const b of FAMILIAS) {
      gestos.add(encontro(a,b).nome);
      for (const c of FAMILIAS) {
        const partes: string[] = [];
        for (const familia of [a,b,c]) partes.push(obter([...defs.values()].find(d => familiaDaParte(d) === familia && !partes.includes(d.base.id))).base.id);
        const h = obter(resolverHabilidade(ctx, id(...partes)));
        expect(obter(h.fenomeno).figuras.length).toBeGreaterThan(0);
      }
    }
    expect(gestos.size).toBe(36);
    for (const a of ids) for (const b of ids) if (a !== b) {
      const d = definicaoDaFusao(ctx, id(a,b), x => defs.get(x) ?? null);
      if (!d?.base.fenomeno?.figuras.length || !historiaDoFenomeno(d.base.fenomeno)) throw new Error(`Sem reação para ${a} + ${b}`);
    }
  }, 60000);

  it('o Clarão ocorre somente no pouso real e também quando a vítima sai da área', () => {
    const st = criarEstado({ semente: 18, faseId: ctx.fase.id });
    const j = comKit(criarJogador(obter(ctx.conteudo.classes.get('mago')), 'j', 2, 5, ctx.balance), [alvor]);
    const alvo = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), 'g', 7, 5, ctx.balance);
    st.entidades.push(j, alvo);
    const eventos: EventoSimulacao[] = [];
    expect(iniciarAcao(st, ctx, j, alvor, { x: 8, y: 5 }, eventos)).toBe(true);
    st.tick = obter(j.acao).lancamentoTick;
    processarAcoes(st, ctx, eventos);
    const f = obter(st.fases?.find(fase => fase.pulso));
    expect(f.x).toBe(j.x);
    expect(f.x).toBeLessThan(7);
    expect(f.tick).toBeGreaterThan(st.tick);
    expect(st.projeteis).toHaveLength(0);
    expect(eventos.some(e => e.t === 'impacto' || e.t === 'pulsoAlquimico')).toBe(false);
    const esquiva = clonarEstado(st);
    esquiva.entidades = esquiva.entidades.filter(e => e.id !== alvo.id);
    for (const estado of [st, esquiva]) {
      const pulsos: EventoSimulacao[] = [];
      estado.tick = f.tick;
      processarAcoes(estado, ctx, pulsos);
      expect(pulsos.filter(e => e.t === 'pulsoAlquimico')).toHaveLength(1);
      expect(pulsos.some(e => e.t === 'impacto' && e.alvoId === alvo.id)).toBe(estado === st);
      expect(estado.fases).toBeUndefined();
    }
  });

  it('a Lâmina Votiva converte a vida da primeira vítima em cura somente para o aliado ferido atrás dela', () => {
    const st = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const classe = obter(ctx.conteudo.classes.get('mago'));
    const ator = criarJogador(classe, 'ator', 2, 5, ctx.balance);
    const aliado = criarJogador(classe, 'aliado', 5, 5, ctx.balance);
    const fora = criarJogador(classe, 'fora', 5, 4, ctx.balance);
    const goblin = obter(ctx.conteudo.presets.get('goblin'));
    const frente = criarInimigo(goblin, 'frente', 4, 5, ctx.balance);
    const atras = criarInimigo(goblin, 'atras', 6, 5, ctx.balance);
    st.entidades.push(ator, aliado, fora, frente, atras);
    aliado.hp = fora.hp = 1;
    const h = obter(resolverHabilidade(ctx, id('projetil_fisico', 'cura_sagrado')));
    const fonte = { ...fonteDaHabilidade(ator, ctx, st.tick, h), d20Minimo: 20 };
    const mira = { x: 7, y: 5 };
    iniciarFenomeno(st, ctx, ator, h, { acaoId: 1, fonte, hab: h, mira }, null, mira, 6, []);
    expect(frente.hp).toBeLessThan(frente.hpMax);
    expect(atras.hp).toBe(atras.hpMax);
    expect(aliado.hp).toBeGreaterThan(1);
    expect(fora.hp).toBe(1);
  });

  it('o espinheiro armado só dispara quando um inimigo entra, e expira se continuar vazio', () => {
    const st = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const ator = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'j', 2, 5, ctx.balance);
    st.entidades.push(ator);
    const h = obter(resolverHabilidade(ctx, id('projetil_fogo', 'campo_gelo')));
    const mira = { x: 5, y: 5 };
    const eventos: EventoSimulacao[] = [];
    iniciarFenomeno(st, ctx, ator, h, { acaoId: 1, fonte: fonteDaHabilidade(ator, ctx, 0, h), hab: h, mira }, null, mira, 6, eventos);
    expect(eventos.some(e => e.t === 'pulsoAlquimico')).toBe(false);
    const vazio = clonarEstado(st);
    vazio.tick = 999;
    processarAcoes(vazio, ctx, eventos);
    expect(vazio.fases).toBeUndefined();
    expect(eventos.some(e => e.t === 'pulsoAlquimico')).toBe(false);
    const intruso = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), 'g', 5, 5, ctx.balance);
    st.entidades.push(intruso);
    st.tick++;
    processarAcoes(st, ctx, eventos);
    expect(eventos.some(e => e.t === 'pulsoAlquimico' && e.figura === 'cruz')).toBe(true);
    expect(eventos.some(e => e.t === 'impacto' && e.alvoId === intruso.id)).toBe(true);
  });

  it('as duas ordens do clarão e as infusões antigas continuam resolvendo pela receita', () => {
    expect(resolverHabilidade(ctx, id('investida_fisico','explosao_sagrado'))?.nome).toBe('Passagem do Alvorecer');
    expect(resolverHabilidade(ctx, alvor)?.nome).toBe('Passagem do Alvorecer');
    const simples = obter(resolverHabilidade(ctx, 'f__projetil_fogo__mm_minerio_ferro'));
    expect(simples.fenomeno).toBeUndefined();
    expect(simples.politicaImpacto).toBe('projetil');
    expect(resolverHabilidade(ctx, id('explosao_sagrado','investida_fisico','campo_gelo'))?.fenomeno?.eco).toBe('terreno');
  });
});
