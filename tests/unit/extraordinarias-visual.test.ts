import { describe, expect, it } from 'vitest';
import { Container, Texture } from 'pixi.js';
import { Mesh, Scene } from 'three';
import type { EventoExtraordinario, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import { ControladorImpacto } from '../../src/render/impacto';
import type { SistemaParticulas } from '../../src/render/particulas';
import { Extraordinarias3d } from '../../src/render/cena3d/extraordinarias3d';
import { DiretorVfx } from '../../src/render/vfx/diretor';
import { ligarExtraordinarias } from '../../src/render/vfx/extraordinarias';
import { espacoDo } from '../../src/render/vfx/grimorio/espaco';
import { bordaDoMoinho } from '../../src/render/vfx/formas-extraordinarias';

function preparar(tresD: boolean) {
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const bus = new Barramento<EventosDaSimulacao>();
  const mundo = new Container();
  const pedidos: string[] = [];
  const ponto = (x: number, y: number) => ({ x: x * 48, y: y * 48 });
  const particulas = {
    limite: tresD ? 300 : 0, iso: true, naTela: ponto, noChao: ponto,
    texturaDoPincel(nome: string) { pedidos.push(nome); return Texture.WHITE; },
  } as unknown as SistemaParticulas;
  const diretor = new DiretorVfx({ efeitos: mundo.addChild(new Container()), chao: new Container(), impacto: new ControladorImpacto(() => false), particulas, reduzido: () => !tresD });
  const alvo = { x: 5, y: 6 };
  diretor.definirPosicoes(id => id === 'ator' ? { x: 3, y: 3 } : id === 'inimigo' ? alvo : null);
  ligarExtraordinarias(bus, diretor, () => estado, () => tresD);
  const emitir = (tipo: EventoExtraordinario['tipo'], fase: EventoExtraordinario['fase'], extra: Partial<EventoExtraordinario> = {}) => {
    bus.emitir('extraordinaria', {
      t: 'extraordinaria', tick: 2, tipo, fase, fonteId: 'ator', x: 3, y: 3, destinoX: 6, destinoY: 3,
      duracaoMs: fase === 'inicio' ? 2000 : 0, raio: 3, ...extra,
    });
  };
  const quadro = (ms: number) => {
    pedidos.length = 0;
    diretor.quadro(ms);
    return espacoDo(mundo).extraordinarias;
  };
  return { diretor, emitir, quadro, pedidos, alvo };
}

const tipos = ['floresta', 'supernova', 'retorno', 'pacto', 'fortaleza', 'coroa'] as const;
describe('técnicas extraordinárias no palco', () => {
  it.each(tipos)('%s tem silhueta no Pixi mesmo sem partículas e volume próprio no WebGL', tipo => {
    const pixi = preparar(false);
    pixi.emitir(tipo, 'inicio');
    expect(pixi.quadro(440)).toHaveLength(0);
    expect(pixi.pedidos.length).toBeGreaterThan(0);
    const webgl = preparar(true);
    const cena = new Scene();
    const fx = new Extraordinarias3d(cena, (x, y) => (x + y) * .1);
    webgl.emitir(tipo, 'inicio');
    fx.quadro(webgl.quadro(440), [0, 0, 12, 12]);
    expect(webgl.pedidos).toHaveLength(0);
    expect(cena.children).toHaveLength(1);
    const lote = cena.children.find((filho): filho is Mesh => filho instanceof Mesh);
    if (!lote) throw new Error('Malha ausente');
    const n: number = lote.geometry.drawRange.count;
    expect(n).toBeGreaterThan(6);
    const xyz = lote.geometry.getAttribute('position');
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(xyz.getX(i) + xyz.getY(i) + xyz.getZ(i))) throw new Error('Coordenada inválida');
    }
    expect(lote.visible).toBe(true);
    fx.quadro(webgl.quadro(550), [22, 23, 32, 33]);
    expect(lote.visible).toBe(false);
    fx.quadro(webgl.quadro(2600), [0, 0, 12, 12]);
    expect(lote.geometry.drawRange.count).toBe(0);
    fx.destruir();
    expect(cena.children).toHaveLength(0);
    pixi.diretor.destruir();
    webgl.diretor.destruir();
  });

  it('cada impacto quebra uma placa, e o fim interrompe imediatamente a guarda', () => {
    const { emitir, quadro } = preparar(true);
    emitir('fortaleza', 'inicio');
    expect(quadro(50)[0]?.placas).toBe(3);
    emitir('fortaleza', 'impacto');
    expect(quadro(170).map(p => p.fase)).toEqual(['inicio', 'impacto']);
    expect(quadro(630)[0]?.placas).toBe(2);
    emitir('fortaleza', 'fim');
    expect(quadro(680).map(p => p.fase)).toEqual(['fim']);
    expect(quadro(1100)).toHaveLength(0);
  });

  it('o fio acompanha o alvo visível e se rompe sem deslocar outro pacto', () => {
    const { emitir, quadro, alvo } = preparar(true);
    emitir('pacto', 'inicio', { origemId: 'inimigo', destinoId: 'ator' });
    emitir('pacto', 'inicio', { origemId: 'invisivel', destinoId: 'ator' });
    expect(quadro(100)).toHaveLength(1);
    alvo.y = 4;
    expect(quadro(200)[0]?.de).toEqual({ x: 5, y: 4 });
    emitir('pacto', 'fim', { origemId: 'inimigo', destinoId: 'ator' });
    expect(quadro(700)).toHaveLength(0);
  });

  it('a coroa preserva o miolo e segue exatamente os quatro lados do último aro', () => {
    for (let i = 0; i < 36; i++) {
      const p = bordaDoMoinho({ x: 6, y: 7 }, 3, i / 36);
      expect(Math.max(Math.abs(p.x - 6), Math.abs(p.y - 7))).toBeCloseTo(3);
    }
  });
});
