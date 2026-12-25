// Marco 22 (23/10/2026, D-089): identidade do Aventureiro (marco 61: o Druida), do Mago (encarnação) e do Arqueiro (Mira firme).
import { describe, expect, it } from 'vitest';
import { estadoPublico } from '../../src/arena/estado-publico';
import { fonteDaHabilidade } from '../../src/combat/acao';
import {
  aoAgirEncarnado,
  encarnar,
  multiplicadorEncarnacao,
  processarEncarnacoes,
  protecaoEncarnacao,
  reagirAoGolpe,
  restanteEncarnacaoMs,
  saltosEncarnacao,
  velocidadeEncarnacao,
} from '../../src/combat/encarnacao';
import { fracaoMira, ticksParaCarregar } from '../../src/combat/mira';
import { processarSobrecarga } from '../../src/combat/sobrecarga';
import { registrarParticipacao } from '../../src/combat/participacao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import type { Comando } from '../../src/core/comandos';
import { buscarEntidade, clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { fatorDeDominio } from '../../src/progression/dominio';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { Entidade } from '../../src/entities/entidade';
import { personagemNoInicio } from '../../src/save/transicao';
import { comKit, CONTEUDO, contexto, faseDeTexto, KIT_GERAL, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v == null) throw new Error(`${nome} ausente`);
  return v;
}

/** Jogador da classe em (3,5) e um boneco (sem IA) em (bonecoX,5), na sala aberta. */
function arena(classe: string, bonecoX = 5) {
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe), classe), 'j', 3, 5, ctx.balance);
  // Marco 24: o Aventureiro dos testes leva também o kit geral de antes (a Seta arcana sai do falcão).
  if (classe === 'aventureiro') comKit(j, [...KIT_GERAL, ...j.habilidades]);
  j.autoAtaque = false;
  const boneco = criarInimigo(obter(CONTEUDO.presets.get('boneco'), 'boneco'), 'b', bonecoX, 5, ctx.balance);
  estado.entidades.push(j, boneco);
  const eventos: EventoSimulacao[] = [];
  const ent = (id: string): Entidade => obter(buscarEntidade(estado, id), id);
  const tick = (cmds: [string, Comando][] = []) => {
    simular(estado, ctx, cmds.map(([entidadeId, cmd]) => ({ tick: estado.tick, entidadeId, cmd })), eventos, DT_MS);
  };
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((e): e is Extract<EventoSimulacao, { t: T }> => e.t === t);
  return { estado, eventos, j, boneco, ent, tick, ticks, de };
}

// Marco 61 (12/12/2026, D-223): o Aventureiro virou o Druida: sem falcão nem feras em campo, ele mesmo se transforma.
describe('Druida (o Aventureiro refeito)', () => {
  it('começa humano, com as garras, e não chama nenhuma criatura para o campo', () => {
    const a = arena('aventureiro');
    a.ticks(5);
    expect(a.j.formaCorpo ?? null).toBeNull();
    expect(a.estado.entidades.some((e) => e.invocacao?.donoId === a.j.id)).toBe(false);
    expect(a.j.ataqueBasico).toBe('garras_basico_ferro');
  });

  it('a forma é dele: transformado, o golpe sai do próprio corpo', () => {
    const a = arena('aventureiro');
    a.j.formaCorpo = 'lobo';
    const golpe = obter(ctx.conteudo.habilidades.get('fera_lobo_1'), 'fera_lobo_1');
    expect(fonteDaHabilidade(a.j, ctx, a.estado.tick, golpe).id).toBe(a.j.id);
  });
});

describe('encarnação elemental do Mago', () => {
  const hab = (id: string, j: Entidade) => obter(habilidadeDoAtor(ctx, j, id), id);

  it('fogo, gelo e raio trocam; outros elementos e outras classes não', () => {
    const a = arena('mago');
    expect(encarnar(ctx, a.j, hab('bola_de_fogo', a.j), 0)).toBe(true);
    expect(a.j.encarnacao).toBe('fogo');
    expect(encarnar(ctx, a.j, hab('bola_de_fogo', a.j), 0)).toBe(false);
    expect(encarnar(ctx, a.j, hab('dardo_toxico', a.j), 0)).toBe(false);
    expect(a.j.encarnacao).toBe('fogo');
    expect(encarnar(ctx, a.j, hab('lanca_de_gelo', a.j), 0)).toBe(true);
    expect(a.j.encarnacao).toBe('gelo');
    const outro = arena('arqueiro');
    expect(encarnar(ctx, outro.j, hab('bola_de_fogo', outro.j), 0)).toBe(false);
    expect(outro.j.encarnacao).toBeUndefined();
  });

  it('fogo: +5% nas magias e o toque queima quem está a 1 célula (D-225)', () => {
    const a = arena('mago', 4);
    a.j.encarnacao = 'fogo';
    a.j.encarnacaoAteTick = 99_999;
    expect(multiplicadorEncarnacao(ctx, a.j, hab('bola_de_fogo', a.j))).toBeCloseTo(1.05);
    a.j.sobrecarga = 100; // D-225: o toque fere com o corpo já tomado (estágio `toqueEstagioMin`)
    a.estado.tick = 0;
    processarSobrecarga(a.estado, ctx, a.eventos);
    expect(a.boneco.efeitos.some((f) => f.tipo === 'queimando')).toBe(true);
  });

  it('gelo: 10% menos dano e resfria quem golpeia de perto', () => {
    const a = arena('mago', 4);
    a.j.encarnacao = 'gelo';
    expect(protecaoEncarnacao(ctx, a.j)).toBeCloseTo(0.9);
    reagirAoGolpe(a.estado, ctx, a.j, a.boneco, a.eventos);
    expect(a.boneco.efeitos.some((f) => f.tipo === 'resfriado')).toBe(true);
  });

  it('raio: +15% de velocidade (menos a lentidão da carga, D-143) e um salto a mais', () => {
    const a = arena('mago');
    a.j.encarnacao = 'raio';
    expect(velocidadeEncarnacao(ctx, a.j)).toBeCloseTo(1.15 * 0.8);
    expect(saltosEncarnacao(a.j, hab('raio_em_cadeia', a.j))).toBe(1);
    a.j.encarnacao = 'fogo';
    expect(velocidadeEncarnacao(ctx, a.j)).toBeCloseTo(0.8);
    delete a.j.encarnacao;
    expect(velocidadeEncarnacao(ctx, a.j)).toBe(1);
    a.j.encarnacao = 'fogo';
    expect(saltosEncarnacao(a.j, hab('raio_em_cadeia', a.j))).toBe(0);
  });

  it('dura 10 s desde a última magia do elemento; renova ao relançar e depois se apaga', () => {
    const a = arena('mago');
    const duracao = ticksDe(ctx.balance.ajustesClasses.mago.encarnacao.duracaoMs);
    encarnar(ctx, a.j, hab('bola_de_fogo', a.j), 0);
    expect(restanteEncarnacaoMs(a.j, 0)).toBe(ctx.balance.ajustesClasses.mago.encarnacao.duracaoMs);
    a.estado.tick = duracao - 10;
    encarnar(ctx, a.j, hab('bola_de_fogo', a.j), a.estado.tick);
    a.estado.tick = duracao + 5;
    processarEncarnacoes(a.estado, ctx, a.eventos);
    expect(a.j.encarnacao).toBe('fogo');
    a.estado.tick = 2 * duracao;
    processarEncarnacoes(a.estado, ctx, a.eventos);
    expect(a.j.encarnacao).toBeUndefined();
    expect(a.de('encarnacaoAcabou')).toEqual([expect.objectContaining({ id: 'j' })]);
  });

  it('D-143: a skill recomeça a carga e o ataque básico descarrega metade do que falta', () => {
    const a = arena('mago');
    const duracao = ctx.balance.ajustesClasses.mago.encarnacao.duracaoMs;
    encarnar(ctx, a.j, hab('bola_de_fogo', a.j), 0);
    aoAgirEncarnado(ctx, a.j, true, ticksDe(2000));
    expect(restanteEncarnacaoMs(a.j, ticksDe(2000))).toBeCloseTo((duracao - 2000) / 2, -2);
    aoAgirEncarnado(ctx, a.j, false, ticksDe(3000));
    expect(restanteEncarnacaoMs(a.j, ticksDe(3000))).toBeCloseTo(duracao, -2);
  });

  it('lançar a magia emite `encarnou`; a fase nova zera', () => {
    const a = arena('mago');
    comKit(a.j, ['forja_de_auras', 'lanca_errante']);
    a.tick([['j', { t: 'usarHabilidade', id: 'lanca_errante', alvo: 'b' }]]);
    a.ticks(ticksDe(875) + 5);
    expect(a.de('encarnou')).toEqual([expect.objectContaining({ id: 'j', elemento: 'raio' })]);
    expect(personagemNoInicio(a.j, { x: 1, y: 1 }).encarnacao).toBeUndefined();
  });
});

describe('Mira firme do Arqueiro', () => {
  it('enche em 4 s (D-247, eram 6; a Destreza encurta até 25%) e zera ao levar dano', () => {
    const a = arena('arqueiro');
    a.j.atributos.destreza = 10;
    expect(ticksParaCarregar(ctx, a.j)).toBe(Math.round(4000 / DT_MS));
    a.j.atributos.destreza = 40;
    // Marco 39 (D-155): a Destreza efetiva também enche os estilos, e a classe no estilo carrega mais rápido.
    expect(ticksParaCarregar(ctx, a.j)).toBe(Math.max(1, ticksDe(3000 / fatorDeDominio(ctx, a.j, 'carga'))));
    a.j.mira = { desdeTick: 0 };
    expect(fracaoMira(ctx, a.j, ticksParaCarregar(ctx, a.j))).toBe(1);
    registrarParticipacao(a.j, 'b', 50, ctx);
    expect(fracaoMira(ctx, a.j, 50)).toBe(0);
    expect(fracaoMira(ctx, arena('mago').j, 50)).toBeNull();
  });

  it('cheia, o próximo tiro é crítico, atravessa, vai até o alcance máximo e consome a barra', () => {
    const a = arena('arqueiro');
    a.j.mira = { desdeTick: -10_000 };
    a.tick([['j', { t: 'usarHabilidade', id: 'tiro', alvo: 'b' }]]);
    for (let i = 0; i < 40 && a.estado.projeteis.length === 0; i++) a.tick();
    const p = obter(a.estado.projeteis[0], 'projétil');
    expect(a.de('tiroCarregado')).toHaveLength(1);
    expect(p.atravessa).toBe(true);
    expect(p.d20Minimo).toBe(16);
    expect(p.restante).toBeGreaterThan(2);
    expect(fracaoMira(ctx, a.j, a.estado.tick)).toBeLessThan(1);
    for (let i = 0; i < 80 && a.de('impacto').length === 0; i++) a.tick();
    expect(a.de('impacto')[0]).toMatchObject({ critico: true });
  });

  it('a barra vazia não carrega o tiro; o clone copia a mira e a fase nova zera', () => {
    const a = arena('arqueiro');
    a.j.mira = { desdeTick: 0 };
    a.tick([['j', { t: 'usarHabilidade', id: 'tiro', alvo: 'b' }]]);
    a.ticks(10);
    expect(a.de('tiroCarregado')).toHaveLength(0);
    const copia = obter(clonarEstado(a.estado).entidades.find((e) => e.id === 'j'), 'cópia');
    expect(copia.mira).toEqual(a.j.mira);
    expect(copia.mira).not.toBe(a.j.mira);
    expect(personagemNoInicio(a.j, { x: 1, y: 1 }).mira).toBeUndefined();
  });
});

describe('na rede (estado público, sem a bolsa)', () => {
  it('a classe vem do `classeId`: a forma, a encarnação e a mira continuam valendo', () => {
    const a = arena('aventureiro');
    a.j.formaCorpo = 'urso';
    a.j.formaDoador = 'falcao';
    a.tick();
    const pub = estadoPublico(a.estado);
    const j = obter(pub.entidades.find((e) => e.id === 'j'), 'j');
    expect(j.bolsa ?? null).toBeNull();
    expect([j.formaCorpo, j.formaDoador]).toEqual(['urso', 'falcao']);
    const m = arena('mago');
    m.j.encarnacao = 'gelo';
    const mPub = obter(estadoPublico(m.estado).entidades.find((e) => e.id === 'j'), 'mago');
    expect(protecaoEncarnacao(ctx, mPub)).toBeCloseTo(0.9);
    const r = arena('arqueiro');
    r.j.mira = { desdeTick: 0 };
    const rPub = obter(estadoPublico(r.estado).entidades.find((e) => e.id === 'j'), 'arqueiro');
    expect(fracaoMira(ctx, rPub, 10_000)).toBe(1);
  });
});
