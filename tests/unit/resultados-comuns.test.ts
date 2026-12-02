import { describe, expect, it, vi } from 'vitest';
import { idGerada } from '../../src/combat/chave-habilidade';
import { celulasDaForma } from '../../src/combat/formas';
import type { Animacao, Pincel } from '../../src/render/vfx/pincel';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao, EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { areaDaComum, ligarResultadosDasComuns, usaGestoGenerico, areaPelaSimulacao } from '../../src/render/vfx/comuns-resultados';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import { aspectoDoCampo } from '../../src/render/campos-comuns';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

describe('sinais das variantes comuns', () => {
  it('a cruz de Sangue roubado só aparece no beneficiário de uma cura positiva', () => {
    const es = criarEstado({ semente: 9, faseId: 'teste' });
    const j = criarJogador(CONTEUDO.classes.get('mago')!, 'mago', 3, 3, ctx.balance);
    es.entidades.push(j);
    const eventos: EventoSimulacao[] = [];
    const origem = { id: j.id, x: j.x, y: j.y, habilidadeId: 'cura_trevas' };
    const bus = new Barramento<EventosDaSimulacao>();
    const nucleo = vi.fn();
    ligarResultadosDasComuns(bus, { nucleo } as unknown as DiretorVfx, id => id === j.id ? j : null, id => resolverHabilidade(ctx, id) ?? undefined, id => id === 'cura_trevas');
    const curar = () => {
      aplicarEfeito(es, ctx, j, construirEfeito('cura', { valor: 8 }), origem, null, eventos);
      for (const ev of eventos.splice(0)) if (ev.t === 'efeitoResultado') bus.emitir(ev.t, ev);
    };
    j.hp = j.hpMax;
    curar();
    expect(nucleo).not.toHaveBeenCalled();
    j.hp -= 10;
    curar();
    expect(nucleo).toHaveBeenCalledExactlyOnceWith('cura', expect.objectContaining({ em: j }));
    expect(usaGestoGenerico(resolverHabilidade(ctx, 'cura_trevas')!, 'cura')).toBe(false);
    expect(resolverHabilidade(ctx, 'lance_trevas')?.visual?.assinatura).toBe('dardo_de_sangue');
  });

  it('somente a purificação que remove um mal confirma o gesto', () => {
    const es = criarEstado({ semente: 5, faseId: 'teste' });
    const j = criarJogador(CONTEUDO.classes.get('mago')!, 'mago', 3, 3, ctx.balance);
    es.entidades.push(j);
    const eventos: EventoSimulacao[] = [];
    const origem = { id: j.id, x: j.x, y: j.y, habilidadeId: 'cura_veneno' };
    const purificar = () => aplicarEfeito(es, ctx, j, construirEfeito('purificar'), origem, null, eventos);
    purificar();
    expect(eventos).toHaveLength(0);
    const removivel = ctx.balance.tatica.removiveis[0]!;
    aplicarEfeito(es, ctx, j, construirEfeito(removivel, { duracaoMs: 3000, valor: 1 }), origem, null, eventos);
    purificar();
    expect(eventos.some(e => e.t === 'efeitoAplicado' && e.tipo === 'purificar')).toBe(true);
    expect(j.efeitos.some(f => f.tipo === removivel)).toBe(false);
  });

  it('uma renovação sem skill substitui a proveniência anterior do mesmo estado', () => {
    const es = criarEstado({ semente: 5, faseId: 'teste' });
    const j = criarJogador(CONTEUDO.classes.get('mago')!, 'mago', 3, 3, ctx.balance);
    const efeito = construirEfeito('cura_periodica', { duracaoMs: 4000, valor: 1 });
    aplicarEfeito(es, ctx, j, efeito, { id: 'um', x: 3, y: 3, habilidadeId: 'cura_fisico' }, null, []);
    aplicarEfeito(es, ctx, j, efeito, { id: 'dois', x: 3, y: 3 }, null, []);
    expect(j.efeitos[0]?.origemId).toBe('dois');
    expect(j.efeitos[0]?.habilidadeId).toBeUndefined();
  });

  it('as 30 combinações geradas conservam as formas e cada área só emite nas células atingíveis', () => {
    const formas = new Set<string>();
    const origem = { x: 3, y: 5 }, mira = { x: 5, y: 5 };
    for (let i = 1; i <= 3000 && formas.size < 30; i++) {
      const h = resolverHabilidade(ctx, idGerada(Math.imul(i, 2654435761) >>> 0, 4))!;
      const forma = h.tipoArea === 'nenhuma' ? h.politicaImpacto : h.tipoA