import { Container, Graphics, MeshPlane, Texture } from 'pixi.js';
import { expect, it, vi } from 'vitest';
import type { CampoTatico } from '../../src/combat/estado-tatico';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { PisosDosCampos } from '../../src/render/pisos-dos-campos';
import { criarProjecao } from '../../src/render/projecao';
import * as pintura from '../../src/render/superficie-magica';

it('a película cobre o alcance real e cada reflexo começa dentro da poça mesmo longe da origem do mapa', () => {
  const pintar = vi.spyOn(pintura, 'texturaDoCampo').mockImplementation(() => new Texture());
  const pai = new Container();
  const pisos = new PisosDosCampos(pai);
  const campo: CampoTatico = { id: 289, tipo: 'veneno', habilidadeId: 'campo_veneno', donoId: 'j', equipe: 'herois',
    x: 22, y: 18, raio: 1, ateTick: 810, proximoPulso: 460, intervaloTicks: 60, efeito: null };
  try {
    for (const visao of ['iso','cima'] as const) for (const reduzido of [false,true]) {
      const proj = criarProjecao(visao, 50, 50);
      pisos.desenhar([campo], 450, 2147, proj, reduzido, reduzido);
      const camada = pai.children[0];
      const malha = camada?.children.find(c => c instanceof MeshPlane);
      const bolhas = camada?.children.find(c => c instanceof Graphics);
      if (!malha || !bolhas) throw Error('Superfície ou bolhas ausentes');
      const diagonal = proj.projetar((campo.x + 2)*CELULA_PX, (campo.y + 2)*CELULA_PX);
      const buffer = malha.geometry.getAttribute('aPosition').buffer.data;
      expect(buffer[buffer.length-2]).toBeCloseTo(diagonal.x, 2);
      expect(buffer[buffer.length-1]).toBeCloseTo(diagonal.y, 2);
      const piso = malha.getLocalBounds(), detalhe = bolhas.getLocalBounds();
      expect(detalhe.minX).toBeGreaterThanOrEqual(piso.minX - 5);
      expect(detalhe.minY).toBeGreaterThanOrEqual(piso.minY - 5);
      expect(detalhe.maxX).toBeLessThanOrEqual(piso.maxX + 5);
      expect(detalhe.maxY).toBeLessThanOrEqual(piso.maxY + 5);
    }
    expect(pintar).toHaveBeenCalledTimes(1);
    pisos.desenhar([campo], campo.ateTick, 5300, criarProjecao('cima',50,50), false, false);
    expect(pai.children[0]?.children).toHaveLength(1);
    expect(pai.getLocalBounds().width).toBe(0);
  } finally {
    pisos.destruir();
    pintar.mockRestore();
  }
});
