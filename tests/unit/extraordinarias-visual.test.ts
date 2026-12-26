import { describe, expect, it } from 'vitest';
import { Container, Texture } from 'pixi.js';
import { Mesh, Scene } from 'three';
import { ELEMENTOS } from '../../src/combat/elementos';
import { FAMILIAS } from '../../src/combat/fusao/fenomenos';
import type { RitualVisual } from '../../src/combat/fusao/rituais';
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

function preparar(tresD: boolean, reduzido = !tresD) {
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const bus = new Barramento<EventosDaSimulacao>();
  const mundo = new Container();
  const pedidos: string[] = [];
  const ponto = (x: number, y: number) => ({ x: x * 48, y: y * 48 });
  const particulas = {
    limite: reduzido ? 0 : 300, iso: true, naTela: ponto, noChao: ponto,
    texturaDoPincel(nome: string) { pedidos.push(nome); return Texture.WHITE; },
  } as unknown as SistemaParticulas;
  const diretor = new DiretorVfx({ efeitos: mundo.addChild(new Container()), chao: new Container(), impacto: new ControladorImpacto(() => false), particulas, reduzido: () => reduzido });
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
  return { diretor, emitir, quadro, pedidos, alvo, mundo };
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

// A comparação usa só coordenadas. Uma troca de pigmento não basta para
// diferenciar famílias, runas, doações ou a presença de um terceiro eco.
const receita: RitualVisual = { familia: 'terreno', doacao: 'selo', runa: 'fogo', semente: 1472 };

function gravura(ritual: RitualVisual, t = .41, simples = false, fase: EventoExtraordinario['fase'] = 'inicio') {
  const cena = new Scene();
  const fx = new Extraordinarias3d(cena, () => 0);
  fx.quadro([{
    tipo: 'procedural', ritual, fase, de: { x: 1, y: 2 }, ate: { x: 5, y: 2 }, raio: 2, angulo: 0, t, placas: 3, simples,
  }], [0, 0, 8, 8]);
  const lote = cena.children.find((filho): filho is Mesh => filho instanceof Mesh);
  if (!lote) throw new Error('Malha ausente');
  const n = lote.geometry.drawRange.count;
  const xyz = lote.geometry.getAttribute('position');
  expect(n).toBeGreaterThan(6);
  let hash = 0;
  for (let i = 0; i < n; i++) {
    for (const v of [xyz.getX(i), xyz.getY(i), xyz.getZ(i)]) {
      if (!Number.isFinite(v)) throw new Error('Coordenada inválida');
      hash = Math.imul(hash ^ Math.round(v * 10000), 16777619);
    }
  }
  fx.destruir();
  return hash;
}

describe('rituais de fusão', () => {
  it.each([true, false])('muda a silhueta mesmo com a mesma runa, doação e semente (reduzido %s)', simples => {
    const gestos = ['chuva', 'nova', 'leque', 'detonar', 'explosao', 'marca', 'prisao', 'amarra', 'maldicao'] as const;
    for (const fase of ['inicio', 'impacto'] as const) {
      const formas3d = new Set<number>(), formas2d = new Set<string>();
      for (const gesto of gestos) {
        const familia = ['marca', 'prisao', 'amarra', 'maldicao'].includes(gesto) ? 'selo' : 'onda';
        const ritual: RitualVisual = { ...receita, familia, gesto };
        formas3d.add(gravura(ritual, .45, simples, fase));
        const pixi = preparar(false, simples);
        pixi.emitir('procedural', fase, { ritual, duracaoMs: 1000 });
        pixi.quadro(450);
        const tracos = pixi.mundo.children.flatMap(c => c.children.flatMap(camada =>
          camada.children.map(s => [s.x, s.y, s.rotation, s.scale.x, s.scale.y])));
        expect(tracos.length).toBeGreaterThan(3);
        expect(tracos.flat().every(Number.isFinite)).toBe(true);
        formas2d.add(JSON.stringify(tracos));
        pixi.diretor.destruir();
      }
      expect(formas3d.size).toBe(gestos.length);
      expect(formas2d.size).toBe(gestos.length);
    }
  });

  it('mostra a doação dentro da mesma família e distingue amparo de drenagem no impacto', () => {
    const r: RitualVisual = { ...receita, familia: 'onda', gesto: 'nova', doacao: 'onda', runa: 'trevas' };
    expect(gravura({ ...r, gestoDoado: 'chuva' })).not.toBe(gravura({ ...r, gestoDoado: 'nova' }));
    expect(gravura({ ...r, aliados: true }, .44, true, 'impacto')).not.toBe(gravura(r, .44, true, 'impacto'));
  });

  it('preserva todas as faces com oito impactos densos e 48 sinais reduzidos e limpa o quadro seguinte', () => {
    const cena = new Scene();
    const fx = new Extraordinarias3d(cena, () => 0);
    const ritual: RitualVisual = { familia: 'terreno', doacao: 'dardo', runa: 'veneno', eco: 'fio', secundaria: 'raio', semente: 135375 };
    const q = { tipo: 'procedural', ritual, fase: 'impacto', de: { x: 1, y: 2 }, ate: { x: 5, y: 2 },
      raio: 2, angulo: 0, t: .51, placas: 3, simples: false } as const;
    const faces = () => cena.children.filter((m): m is Mesh => m instanceof Mesh && m.visible)
      .reduce((n, m) => n + m.geometry.drawRange.count / 3, 0);
    for (const quantidade of [8, 48]) {
      fx.quadro([{ ...q, simples: quantidade > 8 }], []);
      const uma = faces();
      expect(uma).toBeGreaterThan(0);
      const lote = Array.from({ length: quantidade }, () => q);
      fx.quadro(lote, []);
      expect(faces()).toBe(quantidade * uma);
      const tamanho = cena.children.length;
      fx.quadro([], []);
      expect(faces()).toBe(0);
      fx.quadro(lote, []);
      expect(cena.children).toHaveLength(tamanho);
    }
    fx.destruir();
    expect(cena.children).toHaveLength(0);
  });

  it('os oito condutores e as oito doações têm geometrias próprias', () => {
    expect(new Set(FAMILIAS.map(familia => gravura({ ...receita, familia }))).size).toBe(FAMILIAS.length);
    expect(new Set(FAMILIAS.map(doacao => gravura({ ...receita, doacao }))).size).toBe(FAMILIAS.length);
    expect(gravura({ ...receita, eco: 'fio' })).not.toBe(gravura(receita));
  });

  it('a runa muda a geometria e a receita repete o desenho no mesmo instante', () => {
    expect(new Set(ELEMENTOS.map(runa => gravura({ ...receita, runa }))).size).toBe(ELEMENTOS.length);
    const a = gravura(receita);
    expect(gravura({ ...receita, secundaria: 'gelo' })).not.toBe(a);
    expect(gravura({ ...receita, semente: 5115 })).not.toBe(a);
    expect(gravura(receita, .62)).not.toBe(a);
    expect(gravura(receita)).toBe(a);
  });

  it.each(FAMILIAS)('preserva %s no Pixi sem partículas e no WebGL reduzido', familia => {
    const pixi = preparar(false);
    const ritual = { ...receita, familia };
    pixi.emitir('procedural', 'inicio', { ritual });
    pixi.quadro(105);
    expect(pixi.pedidos.length).toBeGreaterThan(2);
    expect(gravura(ritual, .4, true)).not.toBe(0);
    pixi.diretor.destruir();
  });

  it('o impacto encerra só sua própria ação e a raiz de gelo sobrevive à passagem', () => {
    const { quadro, emitir, diretor } = preparar(true);
    const gelo: RitualVisual = { ...receita, raiz: true, runa: 'gelo' };
    emitir('procedural', 'inicio', { ritual: receita, acaoId: 10 });
    emitir('procedural', 'inicio', { ritual: receita, acaoId: 11 });
    emitir('procedural', 'inicio', { ritual: gelo, acaoId: 12 });
    expect(quadro(110)).toHaveLength(3);
    emitir('procedural', 'impacto', { ritual: receita, acaoId: 10 });
    emitir('procedural', 'impacto', { ritual: gelo, acaoId: 12 });
    expect(quadro(240).map(v => v.fase)).toEqual(['inicio', 'inicio', 'impacto', 'impacto']);
    expect(quadro(660).map(v => v.ritual?.runa)).toEqual(['fogo', 'gelo']);
    diretor.destruir();
  });

  it('as oito raízes alternativas têm silhuetas distintas inclusive no modo reduzido', () => {
    const raizes = ELEMENTOS.filter(e => e !== 'trevas');
    const formas = raizes.map(runa => gravura({ ...receita, raiz: true, runa }, .48, true,
      runa === 'terra' || runa === 'sagrado' ? 'impacto' : 'inicio'));
    expect(new Set(formas).size).toBe(raizes.length);
  });

  it('mesmo sem partículas o vento acompanha a presa e o aviso de chão continua fixo', () => {
    const { diretor, emitir, quadro, alvo } = preparar(true, true);
    const ritual: RitualVisual = { ...receita, raiz: true, runa: 'vento' };
    emitir('procedural', 'inicio', { ritual, acaoId: 3, origemId: 'ator', destinoId: 'inimigo' });
    emitir('procedural', 'inicio', { ritual: receita, acaoId: 4, destinoId: 'inimigo' });
    expect(quadro(70)[0]?.simples).toBe(true);
    alvo.x = 8;
    expect(quadro(320).map(v => v.ate.x)).toEqual([8, 6]);
    diretor.destruir();
  });
});
