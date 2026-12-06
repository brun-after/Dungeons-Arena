// A ombreira do Alquimista vestida no braço (06/12/2026, D-215): cobre mais quanto mais rara e mais forte.
import { describe, expect, it } from 'vitest';
import { camadaDaOmbreira, camadasDeOmbreira, coberturaDaOmbreira, ehOmbreira, FORCA_DA_OMBREIRA } from '../../src/render/ombreira-camada';

describe('ombreira no braço', () => {
  it('o couro comum só cobre o ombro e o oricalco lendário é o braço artificial', () => {
    expect(coberturaDaOmbreira('ombreira', 0)).toBe(0);
    expect(coberturaDaOmbreira('ombreiraoricalco', 5)).toBe(5);
  });

  it('a cobertura nunca diminui com a raridade nem com a força do modelo', () => {
    const modelos = Object.keys(FORCA_DA_OMBREIRA);
    for (const modelo of modelos) for (let g = 1; g <= 5; g++) expect(coberturaDaOmbreira(modelo, g)).toBeGreaterThanOrEqual(coberturaDaOmbreira(modelo, g - 1));
    for (let g = 0; g <= 5; g++) for (let i = 1; i < modelos.length; i++) {
      expect(coberturaDaOmbreira(modelos[i] ?? '', g)).toBeGreaterThanOrEqual(coberturaDaOmbreira(modelos[i - 1] ?? '', g));
    }
  });

  it('cada modelo e grau tem a camada do atlas, e só as ombreiras são do braço', () => {
    const nomes = new Set(camadasDeOmbreira().map((c) => c.nome));
    expect(nomes.size).toBe(17);
    for (const modelo of Object.keys(FORCA_DA_OMBREIRA)) for (let g = 0; g <= 5; g++) expect(nomes.has(camadaDaOmbreira(modelo, g))).toBe(true);
    expect(ehOmbreira('ombreiraprata')).toBe(true);
    expect(ehOmbreira('bandoleira')).toBe(false);
  });
});
