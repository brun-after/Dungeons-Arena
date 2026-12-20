import type { Graphics } from 'pixi.js';
import type { Emissao } from './presets-particula';

/** O próprio atlas traz as duas cores. Tingir ou somar luz apagaria os veios pretos. */
export function fumacaTrevas(quantidade: number, ajustes: Partial<Emissao> = {}): Emissao {
  return {
    textura: 'espectro', quantidade, cor: 0xffffff, aditivo: false,
    vidaMs: [720, 1100], escala: [0.7, 1.55], alpha: [0.84, 0], raio: 10,
    direcao: 'cima', abertura: 0.36, velocidade: [22, 38], gravidade: -18,
    turbulencia: 16, arrasto: 0.35, ...ajustes,
  };
}

/** Versão vetorial para o chão 2D e as entregas desenhadas sem o atlas. */
export function fiaposDeTrevas(g: Graphics, x: number, y: number, r: number, fase: number, alfa = 1): void {
  for (let i = 0; i < 3; i++) {
    const t = (fase / (2 * Math.PI) + i / 3) % 1;
    const base = x + (i - 1) * r * 0.44;
    const baixo = y + r * (0.55 - t * 2.2);
    const h = r * (2 + 1.6 * t);
    const dx = r * Math.sin(fase + i * 2);
    const w = r * (i === 1 ? 0.9 : 1.45);
    g.moveTo(base, baixo)
      .bezierCurveTo(base - w, baixo - h * 0.28, base + dx - w, baixo - h * 0.58, base - dx, baixo - h)
      .bezierCurveTo(base + dx + w, baixo - h * 0.65, base + w, baixo - h * 0.18, base, baixo)
      .fill({ color: i === 1 ? 0x080411 : 0x9035db, alpha: alfa * Math.sin(Math.PI * t) * (i === 1 ? 0.95 : 0.68) });
  }
}
