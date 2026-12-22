import { describe, expect, it } from 'vitest';
import { estadoPublico } from '../../src/arena/estado-publico';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { deixarResiduo } from '../../src/combat/alquimista/campos';
import { processarTrampolins } from '../../src/combat/trampolim';
import type { Comando } from '../../src/core/comandos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { integrarEntidade, velocidadeDeViagem } from '../../src/world/movimento';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined): T {
  if (v === undefined) throw Error('Faltou uma peça do cenário de teste');
  return v;
}

const x: Comando = { t: 'movimentoClasse', botao: 2 };

function cena(comIa = false) {
  const s = criarEstado({ semente: 31, faseId: 'teste' });
  const ctx = contexto(faseDeTexto([...SALA_ABERTA]));
  const jogador = (classe: string, id: string, px: number, py: number) => {
    const e = criarJogador(obter(CONTEUDO.classes.get(classe)), id, px, py, ctx.balance);
    e.autoAtaque = false;
    s.entidades.push(e);
    return e;
  };
  const j = jogador('alquimista', 'j', 5, 5);
  const inimigo = (px: number, py: number, preset = 'boneco') => {
    const e = criarInimigo(obter(CONTEUDO.presets.get(preset)), 'o', px, py, ctx.balance);
    s.entidades.push(e);
    return e;
  };
  const eventos: EventoSimulacao[] = [];
  const passo = (cmd?: Comando, ator = j) => {
    simular(s, ctx, cmd ? [{ tick: s.tick, entidadeId: ator.id, cmd }] : [], eventos, DT_MS, !comIa);
  };
  const ate = (tick: number) => { while (s.tick < tick) passo(); };
  return { s, ctx, j, jogador, inimigo, passo, ate, eventos };
}

describe('Trampolim do Alquimista', () => {
  it('parado quica onde está por seis segundos, com um único gasto e sem repetir efeitos de equipamento', () => {
    const { s, j, passo, ate, eventos } = cena();
    j.px = 5.25;
    passo(x);
    const t = obter(s.trampolins?.[0]);
    expect(t).toMatchObject({ x: 5.25, y: 5, raio: 2, donoId: j.id, desdeTick: 0, ateTick: ticksDe(6000) });
    expect(j.movimentoClasse?.modo).toMatchObject({ tipo: 'salto', trampolim: t.id, partidaX: 5.25, velocidade: 0, saltoAteTick: ticksDe(600) });
    ate(ticksDe(1800));
    expect(t.impulsoTick).toBe(ticksDe(1800));
    expect(j.movimentoClasse?.modo?.desdeTick).toBe(t.impulsoTick);
    expect([j.px, j.py]).toEqual([5.25, 5]);
    ate(t.ateTick + 1);
    expect(s.trampolins).toBeUndefined();
    expect(j.movimentoClasse?.modo).toBeUndefined();
    expect(j.movimentoClasse?.cargas.vestir_filo).toHaveLength(1);
    expect(eventos.filter(ev => ev.t === 'movimentoClasse')).toHaveLength(2);
  });

  it('em movimento salta cinco células, conserva a explosão na chegada e deixa o trampolim na partida', () => {
    const { s, j, ctx, passo, ate, inimigo } = cena();
    const o = inimigo(10, 6);
    passo({ t: 'mover', dir: 'E' });
    const origem = j.px;
    const b = ctx.balance.movimentoClasse;
    const velocidade = velocidadeDeViagem(j, s, ctx) * (1 + b.viagemPct / 100) * b.salto.velocidadeParadoPct / 100;
    passo(x);
    expect(j.px).toBeGreaterThan(origem);
    const salto = obter(j.movimentoClasse?.modo);
    expect(salto.velocidade).toBeCloseTo(velocidade);
    expect(salto).toMatchObject({ partidaX: origem, partidaY: 5, x: 10, y: 5, saltoInicial: true });
    passo({ t: 'mover', dir: 'parado' });
    ate(obter(salto.saltoAteTick) + 1);
    expect(j.movimentoClasse?.modo).toBeUndefined();
    expect([j.px, j.py]).toEqual([10, 5]);
    expect(s.trampolins?.[0]?.x).toBe(origem);
    expect(o.hp).toBeLessThan(o.hpMax);
  });

  it('guarda o toque de direção feito no ar até o próximo quique', () => {
    const { j, passo, ate } = cena();
    passo(x);
    passo({ t: 'mover', dir: 'S' });
    passo({ t: 'mover', dir: 'parado' });
    ate(ticksDe(600));
    const salto = obter(j.movimentoClasse?.modo);
    expect(salto).toMatchObject({ x: 5, y: 10, desdeTick: ticksDe(600) });
    ate(obter(salto.saltoAteTick) + 1);
    expect([j.px, j.py]).toEqual([5, 10]);
    expect(j.movimentoClasse?.cargas.vestir_filo).toHaveLength(1);
  });

  it('respeita a viagem de aliados e interrompe o salto de um servo recolhido pela névoa', () => {
    const { s, ctx, passo, jogador, inimigo, eventos } = cena();
    passo(x);
    const passageiro = jogador('mago','a',6,5), viajante = jogador('guerreiro','b',4,5);
    passageiro.movimentoClasse = { ativo:'', cargas:{}, passageiroDe:'necro' };
    viajante.movimentoClasse = { ativo:'', cargas:{}, travessiaAteTick:s.tick+8 };
    const servo = inimigo(5,6);
    servo.invocacao = { donoId:'necro', expiraTick:999, dominado:false, comportamento:'agressivo',
      avatar:false, golpesRestantes:3, abates:0, criadoTick:0, nivelDominacao:0, necromancia:'servo' };
    processarTrampolins(s,ctx);
    expect(passageiro.movimentoClasse.modo).toBeUndefined();
    expect(viajante.movimentoClasse.modo).toBeUndefined();
    expect(servo.movimentoClasse?.modo?.trampolim).toBeDefined();
    servo.invocacao.nevoaAteTick = s.tick+30;
    integrarEntidade(servo,s,ctx,eventos,DT_MS);
    processarTrampolins(s,ctx);
    expect(servo.movimentoClasse?.modo).toBeUndefined();
  });

  it('um aliado na borda quica e escolhe a saída sem gastar movimento nem atacar ao pousar', () => {
    const { jogador, inimigo, passo, ate, eventos } = cena();
    const a = jogador('guerreiro', 'a', 7, 5);
    a.movimentoClasse = { ativo: 'arremetida', cargas: { arremetida: [999] } };
    const o = inimigo(7, 9);
    passo(x);
    ate(ticksDe(600));
    expect(a.movimentoClasse.modo).toMatchObject({ velocidade: 0, desdeTick: ticksDe(600) });
    passo({ t: 'mover', dir: 'S' }, a);
    ate(ticksDe(1200));
    const salto = obter(a.movimentoClasse.modo);
    expect(salto).toMatchObject({ x: 7, y: 10 });
    passo({ t: 'mover', dir: 'parado' }, a);
    ate(obter(salto.saltoAteTick) + 1);
    expect(a.movimentoClasse).toEqual({ ativo: 'arremetida', cargas: { arremetida: [999] } });
    expect(o.hp).toBe(o.hpMax);
    expect(o.efeitos).toEqual([]);
    expect(eventos.some(ev => ev.t === 'movimentoClasse' && ev.id === a.id)).toBe(false);
  });

  it('um inimigo que entra andando salta a 45 graus do rumo, sem atingir quem está no pouso', () => {
    const { passo, ate, inimigo, jogador } = cena();
    const o = inimigo(2, 5);
    const alvo = jogador('mago', 'a', 7, 9);
    passo(x);
    expect(o.movimentoClasse?.modo).toBeUndefined();
    passo({ t: 'mover', dir: 'E' }, o);
    ate(ticksDe(600));
    const m = obter(o.movimentoClasse?.modo);
    const dx = obter(m.x) - obter(m.partidaX);
    const dy = obter(m.y) - obter(m.partidaY);
    expect(Math.abs(Math.atan2(dy, dx)) * 180 / Math.PI).toBeCloseTo(45, 0);
    passo({ t: 'mover', dir: 'parado' }, o);
    ate(obter(m.saltoAteTick) + 1);
    expect([o.px, o.py]).toEqual([m.x, m.y]);
    expect(alvo.hp).toBe(alvo.hpMax);
    expect(alvo.efeitos).toEqual([]);
  });

  it('desvia da rota de perseguição real de um goblin sem direcional', () => {
    const { s, ctx, j, passo, inimigo } = cena(true);
    const o = inimigo(2, 5, 'goblin');
    o.ia = criarEstadoIa(s, o, ctx.balance.ia);
    comecarPerseguicao(s, ctx, o, o.ia, j.id, []);
    passo({ t: 'movimentoClasse', botao: 2, dx: 1000, dy: 0 });
    expect(o.waypoints.length + o.caminho.length).toBeGreaterThan(0);
    expect(o.direcao).toBe('parado');
    while (!o.movimentoClasse?.modo && s.tick < ticksDe(1500)) passo();
    const m = obter(o.movimentoClasse?.modo);
    expect(m.trampolim).toBe(s.trampolins?.[0]?.id);
    expect(m.partidaX).toBeGreaterThanOrEqual(3);
    const dx = obter(m.x) - obter(m.partidaX);
    const dy = obter(m.y) - obter(m.partidaY);
    expect(Math.abs(Math.atan2(dy, dx)) * 180 / Math.PI).toBeCloseTo(45, 0);
  });

  it('X primeiro detona a bomba e depois implode o núcleo antes de permitir o salto', () => {
    const { s, ctx, j, passo, ate } = cena();
    const b = obter(criarBomba(s, ctx, j, 'resina', undefined, { x: 9, y: 5 }));
    const nucleo = deixarResiduo(s, j, { x: 2, y: 2 }, 'eter');
    ate(ticksDe(500));
    passo(x);
    expect(s.bombas?.some(c => c.id === b.id)).toBeFalsy();
    expect(nucleo.ateTick).toBeGreaterThan(s.tick);
    expect(s.trampolins).toBeUndefined();
    passo(x);
    expect(nucleo.ateTick).toBeLessThan(s.tick);
    expect(s.trampolins).toBeUndefined();
    passo(x);
    expect(s.trampolins).toHaveLength(1);
  });

  it('sincroniza o campo, os novos impulsos e a expiração por patch sem alterar as cópias anteriores', () => {
    const { s, j, passo, ate, jogador } = cena();
    const longe = jogador('mago', 'l', 10, 10);
    const gerador = new GeradorDePatches();
    let cliente = estadoPublico(s);
    gerador.gerar(cliente);
    const sincronizar = () => { cliente = aplicarPatch(cliente, gerador.gerar(estadoPublico(s))); };
    passo(x);
    sincronizar();
    expect(cliente.trampolins).toEqual(s.trampolins);
    expect(recortarPorInteresse(cliente, longe.id, 2).trampolins).toEqual([]);
    expect(recortarPorInteresse(cliente, j.id, 2).trampolins).toEqual(s.trampolins);
    const copia = clonarEstado(s);
    ate(ticksDe(600));
    sincronizar();
    expect(copia.trampolins?.[0]?.impulsoTick).toBe(0);
    expect(cliente.trampolins?.[0]?.impulsoTick).toBe(ticksDe(600));
    expect(cliente.entidades[0]?.movimentoClasse?.modo).toEqual(j.movimentoClasse?.modo);
    ate(ticksDe(6000) + 1);
    sincronizar();
    expect(cliente.trampolins).toBeUndefined();
    expect(cliente.entidades[0]?.movimentoClasse?.modo).toBeUndefined();
  });
});
