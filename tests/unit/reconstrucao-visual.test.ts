import { describe, expect, it, vi } from 'vitest';
import type { Graphics } from 'pixi.js';
import { FragmentosDoCenario } from '../../src/render/fragmentos-do-cenario';
import { novoObjeto } from '../../src/world/objeto-novo';
import { ticksDe } from '../../src/core/tempo';
import { INICIO_RECONSTRUCAO } from '../../src/world/reconstrucao';

describe('fragmentos na câmera', () => {
  it('ao se aproximar vê só a pilha atual e só em câmera', () => {
    const camada = new FragmentosDoCenario();
    const o = novoObjeto('madeira', 'quebravel', 6, 8, { abertoTick: 30, ref: 'barril' });
    o.destrocos = 5;
    const poly = vi.fn(() => ({ fill: vi.fn() }));
    const g = { poly } as unknown as Graphics;
    camada.testemunhar(o.objetoId, 30, false);
    camada.desenhar(g, o, 42, undefined, () => false);
    expect(poly).not.toHaveBeenCalled();
    camada.desenhar(g, o, 42, undefined, () => true);
    const perto = [...poly.mock.calls];
    expect(perto.length).toBeGreaterThan(0);
    poly.mockClear();
    camada.desenhar(g, o, 50, undefined, () => true);
    expect(poly.mock.calls).toEqual(perto);
    poly.mockClear();
    o.destrocos = 0;
    camada.desenhar(g, o, 51, undefined, () => true);
    expect(poly).not.toHaveBeenCalled();
  });

  it('não repete a quebra ao chegar e refaz a trajetória original na reconstrução', () => {
    const camada = new FragmentosDoCenario();
    const o = novoObjeto('barril', 'quebravel', 5, 7, { abertoTick: 100, ref: 'barril' });
    const poly = vi.fn(() => ({ fill: vi.fn() }));
    const g = { poly } as unknown as Graphics;
    const metadeDaQuebra = ticksDe(800);
    const metadeDaReconstrucao = ticksDe(1500);
    const quadro = (idade: number, visivel: boolean) => {
      poly.mockClear();
      camada.desenhar(g, o, o.abertoTick + idade, undefined, () => visivel);
      return [...poly.mock.calls];
    };
    camada.testemunhar(o.objetoId, o.abertoTick, false);
    expect(quadro(metadeDaQuebra, true)).toHaveLength(0);
    camada.testemunhar(o.objetoId, o.abertoTick, true);
    expect(quadro(metadeDaQuebra, false)).toHaveLength(0);
    const destruicao = quadro(metadeDaQuebra, true);
    expect(destruicao.length).toBeGreaterThan(0);
    camada.atualizar(o.abertoTick + INICIO_RECONSTRUCAO);
    expect(quadro(INICIO_RECONSTRUCAO + metadeDaReconstrucao, false)).toHaveLength(0);
    expect(quadro(INICIO_RECONSTRUCAO + metadeDaReconstrucao, true)).toEqual(destruicao);
  });
});
