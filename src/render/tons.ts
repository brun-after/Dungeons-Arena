// Clarear e escurecer uma cor (0xRRGGBB). 06/12/2026: saíram de render/modelos/svg.ts com o desenho 2D.

/** Escurece em direção ao preto: `f` de 0 (igual) a 1 (preto). */
export function escurecer(cor: number, f: number): number {
  const k = Math.max(0, Math.min(1, 1 - f));
  const r = Math.round(((cor >> 16) & 0xff) * k);
  const g = Math.round(((cor >> 8) & 0xff) * k);
  const b = Math.round((cor & 0xff) * k);
  return (r << 16) | (g << 8) | b;
}

/** Clareia em direção ao branco: `f` de 0 (igual) a 1 (branco). */
export function clarear(cor: number, f: number): number {
  const k = Math.max(0, Math.min(1, f));
  const canal = (c: number) => Math.round(c + (255 - c) * k);
  return (canal((cor >> 16) & 0xff) << 16) | (canal((cor >> 8) & 0xff) << 8) | canal(cor & 0xff);
}
