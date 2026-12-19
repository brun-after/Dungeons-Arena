import { describe, expect, it, vi } from 'vitest';
import type { Graphics } from 'pixi.js';
import { FragmentosDoCenario } from '../../src/render/fragmentos-do-cenario';
import { novoObjeto } from '../../src/world/objeto-novo';
import { DURACAO_RECONSTRUCAO, INICIO_RECONSTRUCAO } from '../../src/world/reconstrucao';

describe('fragmentos na câmera', () => {
  it('não repete a quebra ao chegar e refaz a trajetória original na reconstrução', () => {
    const camada = new FragmentosDoCenario();
    const o = novoObjeto('barril', 'quebravel', 5, 7, { abertoTick: 100, ref: 'barril' });
    const poly = vi.fn(() => ({ fill: vi.fn() }));
    const g = { poly } as unknown as Graphics;
    const metade = DURACAO_RECONSTRUCAO / 2;
    const quadro = (idade: number, visivel: boolean) => {
      poly.mockClear();
      camada.desenhar(g, o, o.abertoTick + idade, undefined, () => visivel);
      return [...poly.mock.calls];
    };
    camada.testemunhar(o.objetoId, o.abertoTick, false);
    expect(quadro(metade, true)).toHaveLength(0);
    camada.testemunhar(o.objetoId, o.abertoTick, true);
    expect(quadro(metade, false)).toHaveLength(0);
    const destruicao = quadro(metade, true);
    expect(destruicao.length).toBeGreaterThan(0);
    camada.atualizar(o.abertoTick + INICIO_RECONSTRUCAO);
    expect(quadro(INICIO_RECONSTRUCAO + metade, false)).toHaveLength(0);
    expect(quadro(INICIO_RECONSTRUCAO + metade, true)).toEqual(destruicao);
  });
});
