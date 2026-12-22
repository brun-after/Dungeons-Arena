// As mesmas curvas em células orientam o relevo 3D e o atlas do Pixi.
import type { P } from './cena';

export const TAU = Math.PI * 2;
export const saturar = (v: number) => Math.min(1, Math.max(0, v));
export const polar = (p: P, a: number, r: number): P => ({ x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) });

/** A coroa segue o contorno de Chebyshev do Moinho, sem preencher o miolo. */
export function bordaDoMoinho(p: P, raio: number, volta: number): P {
  const u = ((volta % 1) + 1) % 1 * 4;
  const f = (u % 1) * 2 - 1;
  return {
    x: p.x + raio * (u < 1 ? f : u < 2 ? 1 : u < 3 ? -f : -1),
    y: p.y + raio * (u < 1 ? -1 : u < 2 ? f : u < 3 ? 1 : -f),
  };
}

export function entre(a: P, b: P, f: number, curva = 0): P {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.max(0.001, Math.hypot(dx, dy));
  return { x: a.x + dx * f - dy / d * curva, y: a.y + dy * f + dx / d * curva };
}

export function fio(de: P, ate: P, u: number, t: number, i: number): P {
  return entre(de, ate, u, Math.sin(Math.PI * u) * Math.sin(TAU * (u * 1.67 + i / 3 - t)) * 0.16);
}
