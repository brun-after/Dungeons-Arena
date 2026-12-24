import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { posicionar, posicaoNoPasso, type Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { BufferRemoto } from '../../src/net/interpolacao-remota';
import { Camera } from '../../src/render/camera';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { tempoNaBorda, travessiaVisual } from '../../src/render/movimento/travessia-visual';
import { criarProjecao } from '../../src/render/projecao';
import type { Escalada } from '../../src/world/escalada';
import { definirDirecao, integrarEntidade } from '../../src/world/movimento';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function jogador(id: string) {
  const c = CONTEUDO.classes.get(id);
  if (!c) throw Error(id);
  return criarJogador(c, 'eu', 2, 5, ctx.balance);
}
const classes = ['mago', 'arqueiro', 'guerreiro', 'necromante', 'alquimista', 'aventureiro', 'tecnoartifice'];
const chao = (x: number) => x < 2.5 ? 0 : 60;
function percurso(subir: boolean): Escalada {
  return { tipo: subir ? 'subir' : 'descer', deX: subir ? 2.18 : 2.82, deY: 5, paraX: subir ? 2.82 : 2.18, paraY: 5, niveis: 5, desdeTick: 10, ateTick: 76 };
}
function ponto(s: Escalada, t: number) {
  return { x: s.deX + (s.paraX - s.deX) * (s.tipo === 'subir' ? t * t : t), y: 5 };
}
function amostra(e: Entidade, s: Escalada, t: number) {
  return travessiaVisual(e, s, ponto(s, t), chao, false);
}

describe('travessia do relevo', () => {
  it.each(['SE', 'NE', 'SO', 'NO'] as const)('o passo %s cruza as duas faces de uma crista e anima cada travessia', dir => {
    const f = faseDeTexto(SALA_ABERTA);
    const alturas = new Uint8Array(f.largura * f.altura).map((_, i) => i % f.largura === 5 ? 5 : 0);
    const c = contexto({ ...f, alturas });
    const e = jogador('guerreiro');
    const dx = dir.endsWith('E') ? 1 : -1;
    posicionar(e, 5 - dx * 2, 5);
    definirDirecao(e, dir);
    const estado = criarEstado({ semente: 3, faseId: f.id });
    estado.entidades.push(e);
    const corpo = new CorpoEmMovimento({
      tipoDe: () => null, posicao: posicaoNoPasso,
      chaoPx: x => Math.round(x) === 5 ? 60 : 0,
    });
    const vistos = new Set<string>();
    for (; estado.tick < 250; estado.tick++) {
      integrarEntidade(e, estado, c, [], DT_MS);
      const a = corpo.ajuste(e, estado.tick * DT_MS, estado);
      if (a?.travessia && a.travessia.t > .3 && a.travessia.t < .7) {
        expect(a.estado).toBe('saltar');
        vistos.add(a.travessia.percurso.tipo);
      }
      if ((e.x - 5) * dx > 0 && !e.escalada) break;
    }
    expect([...vistos]).toEqual(['subir', 'descer']);
    expect(e.x).toBe(5 + dx);
  });

  it('a diagonal anda em encostas baixas e desliza ao lado de faces intransponíveis', () => {
    const f = faseDeTexto(SALA_ABERTA);
    for (const h of [2, 9]) {
      const alturas = new Uint8Array(f.largura * f.altura).map((_, i) => i % f.largura >= 5 ? h : 0);
      const c = contexto({ ...f, alturas });
      const e = jogador('guerreiro');
      posicionar(e, 3, 2);
      definirDirecao(e, 'SE');
      const estado = criarEstado({ semente: 3, faseId: f.id });
      estado.entidades.push(e);
      for (; estado.tick < 120; estado.tick++) {
        integrarEntidade(e, estado, c, [], DT_MS);
        expect(e.escalada ?? null).toBeNull();
      }
      expect(e.py).toBeGreaterThan(4);
      expect(e.x >= 5).toBe(h === 2);
    }
  });

  it('a posição usada por interpolação e rede não volta à célula inicial no meio da travessia', () => {
    const e = jogador('guerreiro');
    e.escalada = percurso(true);
    e.px = 2.73;
    expect(posicaoNoPasso(e).x).toBe(2.73);
    posicionar(e, 8, 5);
    expect(e.escalada).toBeNull();
    expect(posicaoNoPasso(e).x).toBe(8);
    e.x = 3;
    expect(posicaoNoPasso(e).x).toBe(3);
  });

  it('a queda curta do remoto segue a posição interpolada, inclusive após o pouso na sala', () => {
    const e = jogador('arqueiro'), s = { ...percurso(false), desdeTick: 12, ateTick: 18 };
    const estado = criarEstado({ semente: 3, faseId: 'teste' });
    estado.entidades.push(e);
    const remotos = new BufferRemoto();
    let tick = 10;
    const corpo = new CorpoEmMovimento({
      tipoDe: () => null, chaoPx: chao,
      posicao: ator => remotos.posicao(ator.id, tick) ?? posicaoNoPasso(ator),
    });
    posicionar(e, s.deX, s.deY);
    remotos.registrar(9, estado);
    e.escalada = s;
    remotos.registrar(12, estado);
    expect(corpo.ajuste(e, 0, estado)?.travessia).toBeUndefined();
    e.px = ponto(s, .5).x;
    remotos.registrar(15, estado);
    posicionar(e, s.paraX, s.paraY);
    remotos.registrar(18, estado);
    tick = 16;
    expect(corpo.ajuste(e, 100, estado)?.travessia?.t).toBeCloseTo(2 / 3);
    tick = 18;
    expect(corpo.ajuste(e, 140, estado)?.travessia).toBeUndefined();
  });

  it.each(classes)('%s cruza a face uma vez, com altura contínua, e pousa no patamar nas duas direções', classe => {
    const e = jogador(classe);
    for (const sobe of [false, true]) {
      const s = percurso(sobe);
      let x = s.deX, z = chao(x);
      for (let i = 0; i <= 100; i++) {
        const v = amostra(e, s, i / 100);
        expect(v.t).toBeCloseTo(i / 100, 6);
        expect((v.x - x) * (sobe ? 1 : -1)).toBeGreaterThanOrEqual(-1e-6);
        x = v.x;
        const altura = chao(x) + v.alturaPx;
        expect(Math.abs(altura - z)).toBeLessThan(7);
        z = altura;
        if (v.alfa > .5) expect(v.alturaPx).toBeGreaterThanOrEqual(-.01);
        if (!i || i === 100) expect(v.alfa).toBe(1);
      }
      expect(x).toBeCloseTo(s.paraX);
      expect(z).toBeCloseTo(chao(x));
    }
  });

  it('mantém os pés acima da borda nos desníveis máximos mesmo com movimento reduzido', () => {
    for (const classe of ['arqueiro', 'aventureiro', 'guerreiro']) {
      const e = jogador(classe);
      for (const sobe of [true, false]) {
        const s = { ...percurso(sobe), paraX: sobe ? 2.90 : 2.10, niveis: sobe ? 6 : 10 };
        const piso = (x: number) => x < 2.5 ? 0 : 12 * s.niveis;
        for (let i = 0; i <= 100; i++) {
          const v = travessiaVisual(e, s, ponto(s, i / 100), piso, true);
          expect(v.alturaPx, [classe, s.tipo, i].join(' ')).toBeGreaterThanOrEqual(-.01);
        }
      }
    }
  });

  it('a runa recebe o mago, a corda puxa depois do lançamento e a névoa e o pó ocultam o corpo', () => {
    const s = percurso(true);
    for (const id of ['mago', 'alquimista', 'necromante']) expect(amostra(jogador(id), s, .5).alfa).toBe(0);
    expect(amostra(jogador('mago'), s, .7).x).toBeCloseTo(s.paraX);
    expect(amostra(jogador('arqueiro'), s, .2).x).toBeCloseTo(s.deX);
    expect(amostra(jogador('arqueiro'), s, .6).x).toBeGreaterThan(s.deX);
    expect(amostra(jogador('guerreiro'), s, .6).alturaPx + chao(amostra(jogador('guerreiro'), s, .6).x)).toBeGreaterThan(60);
  });

  it('o druida inicia com salto baixo e ganha o segundo impulso do animal equipado sem gastar movimento', () => {
    const e = jogador('aventureiro'), s = percurso(true);
    const estado = criarEstado({ semente: 3, faseId: 'teste' });
    e.escalada = s;
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, chaoPx: chao, animalDe: () => 'cervo', posicao: () => ponto(s, .45) });
    const a = corpo.ajuste(e, 0, estado);
    expect(a?.travessia?.animal).toBe('cervo');
    expect(amostra(e, s, .22).alturaPx).toBeLessThan(24);
    expect(amostra(e, s, .5).alturaPx).toBeGreaterThan(40);
    expect(e.movimentoClasse?.modo).toBeUndefined();
  });

  it('a câmera centralizada não salta entre pisos', () => {
    const proj = criarProjecao('iso', 100, 100, x => x < 51 * 48 ? 0 : 60);
    const cam = new Camera(proj, 'centralizada', false);
    cam.definirVista({ largura: 640, altura: 480 });
    const s = { ...percurso(true), deX: 50.18, paraX: 50.82, deY: 50, paraY: 50 };
    let anterior = 0;
    for (let i = 0; i <= 100; i++) {
      cam.atualizar(1 / 60, { x: ponto(s, i / 100).x, y: 50 }, 3, s);
      if (i) expect(Math.abs(cam.y - anterior)).toBeLessThan(2);
      anterior = cam.y;
    }
  });

  it('preserva o curso visual na simulação com direcional pressionado e termina nos dois pisos', () => {
    const plana = faseDeTexto(SALA_ABERTA);
    const alturas = new Uint8Array(plana.largura * plana.altura).map((_, i) => (i % plana.largura >= 4 && i % plana.largura < 7) ? 4 : 0);
    const fase = { ...plana, alturas };
    const c = contexto(fase), e = jogador('arqueiro');
    const estado = criarEstado({ semente: 1, faseId: fase.id });
    estado.entidades.push(e);
    e.direcao = 'E'; e.rumoX = 1;
    const vistos = new Set<string>();
    let x = e.px;
    for (let i = 0; i < 320; i++) {
      simular(estado, c, [], [], DT_MS);
      const pos = posicaoNoPasso(e);
      if (e.escalada) {
        vistos.add(e.escalada.tipo);
        expect(tempoNaBorda(e.escalada, pos)).toBeLessThanOrEqual(1);
      }
      expect(pos.x).toBeGreaterThanOrEqual(x - .00001);
      x = pos.x;
    }
    expect([...vistos]).toEqual(['subir', 'descer']);
  });
});
