import { Graphics } from 'pixi.js';
import { expect, it, vi } from 'vitest';
import { circuloDeConjuracao } from '../../src/render/armadilhas-visual';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { centroDaCelula } from '../../src/render/projecao';

it('mantém dentes de aço nas duas metades e reserva a cor de equipe à borda do quadrado', () => {
  const armadilha = { x: 9, y: 6, id: 12, lado: 2, habilidadeId: 'armadilha_fisico' };
  const centro = centroDaCelula(armadilha.x + 0.5, armadilha.y + 0.5);
  for (const propria of [true, false]) {
    const g = new Graphics(), brilho = new Graphics();
    const poligonos = vi.spyOn(g, 'poly'), bordas = vi.spyOn(g, 'stroke'), quadrado = vi.spyOn(g, 'rect');
    circuloDeConjuracao(g, brilho, armadilha, 300, propria, false);
    const lado = 2 * CELULA_PX - 6;
    expect(quadrado).toHaveBeenCalledWith(centro.x - lado / 2, centro.y - lado / 2, lado, lado);
    expect(bordas.mock.calls[0]?.[0]).toMatchObject({ color: propria ? 0x50e3c2 : 0xc5b4a8 });
    const dentes = poligonos.mock.calls.map(([pontos]) => pontos)
      .filter((pontos): pontos is number[] => Array.isArray(pontos) && pontos.length === 6);
    for (const sinal of [-1, 1]) {
      const noLado = dentes.filter(pontos => [1, 3, 5].every(i => ((pontos[i] ?? centro.y) - centro.y) * sinal > 0));
      expect(noLado.length).toBeGreaterThanOrEqual(3);
    }
    expect(brilho.getLocalBounds().width).toBe(0);
    g.destroy();
    brilho.destroy();
  }
});
