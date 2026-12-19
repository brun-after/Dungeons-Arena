import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { posicionar, posicaoNoPasso, type Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { Camera } from '../../src/render/camera';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { tempoNaBorda, travessiaVisual } from '../../src/render/movimento/travessia-visual';
import { criarProjecao } from '../../src/render/projecao';
import type { Escalada } from '../../src/world/escalada';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function jogador(id: string) {
  const c = CONTEUDO.classes.get(id);
  if (!c) throw Error(id);
  return criarJogador(c, 'eu', 2, 5, ctx.balance);
}
const classes = ['mago', 'arqueiro', 'guerreiro', 'necromante', 'alquimista', 'aventureiro'];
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
          expect(v.alturaPx, classe + ' ' + s.tipo + ' ' + i).toBeGreaterThanOrEqual(-.01);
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
