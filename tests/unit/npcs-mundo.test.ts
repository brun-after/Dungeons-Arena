import { describe, expect, it } from 'vitest';
import { novoObjeto } from '../../src/world/objeto-novo';
import { entregaDoBanco, figuraDoNpc, modeloDoNpc } from '../../src/render/npcs-mundo';
import inimigos from '../../src/data/inimigos.json';

describe('Figuras do mundo', () => {
  it('reserva o boneco de treino para o alvo, inclusive nas escoltas', () => {
    expect(inimigos.presets.filter(p => p.modelo === 'generico').map(p => p.id)).toEqual(['boneco']);
    expect(inimigos.presets.find(p => p.id === 'peregrino')?.modelo).toBe('aventureiro');
  });

  it('distingue o banqueiro, a Voz da Alvorada e o mensageiro do lobo', () => {
    const banco = novoObjeto('m1', 'npc', 1, 1, { ref: 'banco' });
    const voz = novoObjeto('encontro_emissario_a', 'npc', 2, 2, { ref: 'andarilho:a', itemId: 'mago' });
    const entrega = novoObjeto('m2', 'lobo_entregador', 3, 3, { itemId: 'mensageiro_banco' });
    expect([banco, voz, entrega].map(o => {
      const fig = figuraDoNpc(o);
      return fig && modeloDoNpc(o, fig);
    })).toEqual(['npc:banqueiro', 'npc:alvorada', 'npc:mensageiro']);
    expect(figuraDoNpc({ ...entrega, itemId: null })).toBeNull();
    expect(figuraDoNpc(banco)?.balcao).toBe(true);
    expect(figuraDoNpc(voz)?.aviso).toBe(true);
  });

  it('mantém a carga grande do ambulante durante o comércio e a partida', () => {
    for (const ref of ['errante', 'noturno', 'saida_mercador']) {
      const o = novoObjeto(ref, ref === 'saida_mercador' ? 'npc' : 'loja', 1, 1, { ref });
      const fig = figuraDoNpc(o);
      expect(fig && modeloDoNpc(o, fig)).toBe('npc:ambulante');
    }
  });

  it('abre a passagem antes da saída, para junto do jogador e retorna pela mesma passagem', () => {
    const o = novoObjeto('m3', 'lobo_entregador', 5, 8, { abertoTick: 10, valor: 110 });
    const cena = (tick: number) => entregaDoBanco(o, tick);
    expect(cena(10).abertura).toBe(0);
    expect(cena(20).escala).toBe(0);
    expect(cena(60)).toMatchObject({ andando: false, abertura: 1, escala: 1 });
    expect(cena(80).angulo - cena(40).angulo).toBeCloseTo(Math.PI);
    expect(cena(98).x).toBeCloseTo(cena(20).portalX);
    expect(cena(98).y).toBeCloseTo(cena(20).portalY);
    expect(cena(110)).toMatchObject({ escala: 0, abertura: 0 });
  });
});
