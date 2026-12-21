import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { processarRiosDePrata } from '../../src/combat/movimento-alquimista';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { clonarEntidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function montar() {
  const mapa = Array.from({ length: 27 }, () => '#'+'.'.repeat(25)+'#');
  const ctx = contexto(faseDeTexto(mapa));
  const classe = CONTEUDO.classes.get('alquimista');
  if (!classe) throw Error('Classe ausente');
  const s = criarEstado({ semente: 11, faseId: ctx.fase.id });
  const e = criarJogador(classe, 'a', 13, 13, ctx.balance);
  s.entidades.push(e);
  const passo = (cmd?: Comando) => {
    simular(s, ctx, cmd ? [{ cmd, tick: s.tick, entidadeId: e.id }] : [], [], DT_MS);
  };
  const iniciar = (dx: number, dy: number, botao = 1) => { passo({ t: 'movimentoClasse', botao, dx, dy }); };
  return { s, ctx, e, passo, iniciar };
}

describe('Deslizamento guiado', () => {
  it.each([-1, 1])('gira suavemente, no máximo 90° desde a saída, com sinal %i', sinal => {
    const { e, iniciar, passo } = montar();
    e.olhando = 'E';
    iniciar(-1000, 0);
    expect(e.px).toBeLessThan(13);
    expect(e.py).toBe(13);
    let anterior = 0;
    for (let i = 0; i < 38; i++) {
      passo({ t: 'guiarDeslize', dx: 720, dy: 900 * sinal });
      const m = e.movimentoClasse?.modo;
      if (!m || m.rumoX === undefined || m.rumoY === undefined) throw Error('Terminou cedo');
      const angulo = Math.atan2(m.rumoY * sinal, -m.rumoX);
      expect(angulo).toBeGreaterThan(0);
      expect(angulo - anterior).toBeLessThanOrEqual(Math.PI / 36 + 1e-6);
      expect(angulo).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
      expect(Math.hypot(m.rumoX, m.rumoY)).toBeCloseTo(1);
      anterior = angulo;
    }
    expect(anterior).toBeCloseTo(Math.PI / 2, 4);
    expect(e.olhando).toBe(sinal > 0 ? 'S' : 'N');
    expect(e.direcao).toBe('parado');
  });

  it('a trilha e os efeitos seguem os pés, sem atalhos, sem projetar a saída em linha reta', () => {
    const { e, ctx, s, iniciar, passo } = montar();
    iniciar(1000, 0);
    const copia = clonarEntidade(e);
    const ordem: Comando = { t: 'guiarDeslize', dx: 0, dy: 1000 };
    for (let i = 0; i < 50; i++) passo(i === 0 ? ordem : undefined);
    expect(e.movimentoClasse?.modo).toBeUndefined();
    const pontos = e.alquimia?.rio?.celulas ?? [];
    expect(pontos[0]).toEqual({ x: 13, y: 13 });
    expect(pontos.at(-1)).toEqual({ x: e.px, y: e.py });
    expect(copia.alquimia?.rio?.celulas.length).toBeLessThan(pontos.length);
    const distancia = pontos.slice(1).reduce((total, p, i) => {
      const antes = pontos[i];
      if (!antes) throw Error('Amostra ausente');
      const trecho = Math.hypot(p.x - antes.x, p.y - antes.y);
      expect(trecho).toBeLessThan(.61);
      return total + trecho;
    }, 0);
    expect(distancia).toBeCloseTo(10, 1);
    const aliado = (id: string, x: number, y: number) => {
      const classe = CONTEUDO.classes.get('guerreiro');
      if (!classe) throw Error('Classe ausente');
      const a = criarJogador(classe, id, x, y, ctx.balance);
      a.equipe = e.equipe;
      s.entidades.push(a);
      return a;
    };
    const naCurva = aliado('b', e.x, e.y - 2);
    const naReta = aliado('c', 20, 13);
    s.tick = ticksDe(ctx.balance.circulosAlquimicos.prata.pulsoMs) * 5;
    processarRiosDePrata(s, ctx, []);
    expect(naCurva.efeitos.some(f => f.tipo === 'acelerado')).toBe(true);
    expect(naReta.efeitos.some(f => f.tipo === 'acelerado')).toBe(false);
  });

  it('pode corrigir a curva sem desviar a Propulsão ou alterar a caminhada', () => {
    const { e, iniciar, passo } = montar();
    passo({ t: 'guiarDeslize', dx: 0, dy: 1000 });
    expect(e.direcao).toBe('parado');
    iniciar(1000, 0);
    for (let i = 0; i < 6; i++) passo({ t: 'guiarDeslize', dx: 0, dy: 1000 });
    expect(e.movimentoClasse?.modo?.rumoY).toBeGreaterThan(0);
    for (let i = 0; i < 12; i++) passo({ t: 'guiarDeslize', dx: 0, dy: -1000 });
    expect(e.movimentoClasse?.modo?.rumoY).toBeLessThan(0);
    const p = montar();
    p.iniciar(1000, 0, 0);
    p.passo({ t: 'guiarDeslize', dx: 0, dy: 1000 });
    expect(p.e.movimentoClasse?.modo?.id).toBe('solve_et_coagula');
    expect(p.e.py).toBe(13);
  });

  it('só aceita vetores inteiros válidos na rede', () => {
    const cmd = { t: 'guiarDeslize', dx: 0, dy: -1000 };
    expect(lerComando(cmd)).toEqual(cmd);
    for (const dy of [0, undefined, 0.1, 1001, -1001, NaN, Infinity]) {
      expect(lerComando({ ...cmd, dy })).toBeNull();
    }
  });
});
