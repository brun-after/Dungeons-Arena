import type { Graphics } from 'pixi.js';

/** O bumerangue possui duas asas dentadas e uma empunhadura. Gira tanto na ida quanto na volta. */
export function desenharSerrilhado(g: Graphics, x: number, y: number, angulo: number): void {
  const cos = Math.cos(angulo), sin = Math.sin(angulo);
  const p = (u: number, v: number): [number, number] => [x + cos*u - sin*v, y + sin*u + cos*v];
  for (const lado of [-1, 1]) {
    g.poly([...p(0,-4),...p(lado*6,-2),...p(lado*13,5),...p(lado*15,10),
      ...p(lado*10,6),...p(lado*10,8),...p(lado*6,3),...p(lado*6,5),...p(lado*2,1),...p(0,2)])
      .fill(0xaebbb5).stroke({ color: 0x263d36, width: 1.4, join: 'round' });
    g.moveTo(...p(lado*4,-1)).lineTo(...p(lado*9,2)).lineTo(...p(lado*14,8)).stroke({ color: 0xf2eee0, width: 1.4 });
  }
  g.poly([...p(-3,-3),...p(0,-5),...p(3,-3),...p(2,1),...p(0,3),...p(-2,1)]).fill(0x51865f).stroke({ color: 0x203b31, width: 1 });
}
