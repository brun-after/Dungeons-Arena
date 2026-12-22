import { Container, Text } from 'pixi.js';
import { expect, it } from 'vitest';
import { ALTURA_ROTULO_VIAGEM, RotulosDeViagem } from '../../src/render/movimento/rotulo-viagem';

it('reutiliza os rótulos da névoa e do posto, acompanhando os pés e ocultando os que saíram', () => {
  const camada = new Container();
  const rotulos = new RotulosDeViagem(camada);
  rotulos.mostrar('Entrar', { x: 50, y: 130 });
  rotulos.mostrar('Viajar', { x: 120, y: 140 });
  rotulos.fimDoQuadro();
  const [primeiro, segundo] = camada.children;
  expect(primeiro?.y).toBe(130 - ALTURA_ROTULO_VIAGEM);
  expect(segundo?.visible).toBe(true);

  rotulos.mostrar('Viajar', { x: 122, y: 145 });
  rotulos.fimDoQuadro();
  expect(camada.children).toHaveLength(2);
  expect(camada.children[0]).toBe(primeiro);
  expect(primeiro?.children.find(e => e instanceof Text)?.text).toBe('Viajar');
  expect(primeiro?.x).toBe(122);
  expect(segundo?.visible).toBe(false);
  rotulos.fimDoQuadro();
  expect(primeiro?.visible).toBe(false);
  rotulos.destruir();
  expect(camada.children).toHaveLength(0);
});
