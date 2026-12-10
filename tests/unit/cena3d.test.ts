// Protótipo da cena 3D (09/12/2026, D-220): a escala que amarra o mundo 3D à tela da cena 2D, a vista em células,
// a escolha das luzes pontuais e os percentis da medida.
import { describe, expect, it } from 'vitest';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { alturaDaParede, celulasDaVista, COS_ELEVACAO, direcaoDaCamera, meiaVista, unidadesPorNivel } from '../../src/render/cena3d/escala';
import { maisPerto, type FonteDeLuz } from '../../src/render/cena3d/luz3d';
import { percentis } from '../../src/bench/medida-quadro';

describe('a escala da cena 3D', () => {
  it('um nível de relevo sobe na tela os mesmos px da cena 2D', () => {
    const u = unidadesPorNivel(12);
    // Uma altura h do mundo 3D aparece h·cos30° na tela, a CELULA_PX px por unidade.
    expect(u * COS_ELEVACAO * CELULA_PX).toBeCloseTo(12, 6);
  });

  it('a parede fica com a altura de tela da cena 2D', () => {
    expect(alturaDaParede(1.15) * COS_ELEVACAO).toBeCloseTo(1.15, 6);
  });

  it('a câmera olha a 30° de elevação, com x e z iguais', () => {
    const d = direcaoDaCamera();
    expect(d.x).toBeCloseTo(d.z, 9);
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 9);
    expect(Math.asin(d.y)).toBeCloseTo(Math.PI / 6, 9);
  });

  it('a meia vista dobra quando o zoom cai à metade', () => {
    const a = meiaVista(1280, 720, 1);
    const b = meiaVista(1280, 720, 0.5);
    expect(b.x).toBeCloseTo(a.x * 2, 9);
    expect(b.y).toBeCloseTo(a.y * 2, 9);
  });

  it('a vista em células contém os cantos da tela projetados no chão', () => {
    const [x0, y0, x1, y1] = celulasDaVista(50, 50, 1280, 720, 1, 0);
    const m = meiaVista(1280, 720, 1);
    // Os cantos da tela no chão: horizontal (x − y)/√2 e vertical (x + y)·sen30°/√2 em volta do centro.
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const u = sx * m.x * Math.SQRT2;
      const v = (sy * m.y * Math.SQRT2) / Math.sin(Math.PI / 6);
      const x = 50 + (u + v) / 2;
      const y = 50 + (v - u) / 2;
      expect(x).toBeGreaterThanOrEqual(x0);
      expect(x).toBeLessThanOrEqual(x1);
      expect(y).toBeGreaterThanOrEqual(y0);
      expect(y).toBeLessThanOrEqual(y1);
    }
  });
});

describe('as luzes pontuais', () => {
  const fonte = (x: number, y: number): FonteDeLuz => ({ x, y, z: 1, cor: 0xffa040, forca: 1, raio: 4 });

  it('escolhe as mais perto, da mais perto para a mais longe', () => {
    const fontes = [fonte(10, 0), fonte(1, 0), fonte(5, 0), fonte(2, 2), fonte(30, 30)];
    expect(maisPerto(fontes, 0, 0, 3).map((f) => f.x)).toEqual([1, 2, 5]);
  });

  it('com menos fontes que vagas, devolve todas', () => {
    expect(maisPerto([fonte(3, 3)], 0, 0, 8)).toHaveLength(1);
  });
});

describe('a medida do quadro', () => {
  it('percentis por ordem, com a média', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    const p = percentis(v);
    expect(p.media).toBe(50.5);
    expect(p.p50).toBe(51);
    expect(p.p95).toBe(96);
    expect(p.p99).toBe(100);
  });

  it('sem amostras, tudo zero', () => {
    expect(percentis([])).toEqual({ media: 0, p50: 0, p95: 0, p99: 0 });
  });
});
