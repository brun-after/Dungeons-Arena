import type { Graphics } from 'pixi.js';

export function tipoDaFlecha(id: string): 'madeira' | 'vento' | null {
  if (id === 'flecha_de_vento') return 'vento';
  return id === 'flecha' || id === 'tiro' ? 'madeira' : null;
}

/** Uma haste por projétil vivo. A ponta marca a posição e a esteira de ar termina nas penas. */
export function desenharFlechaEmVoo(g: Graphics, x: number, y: number, angulo: number, tipo: 'madeira' | 'vento'): void {
  const cos = Math.cos(angulo), sin = Math.sin(angulo);
  const p = (eixo: number, lado: number): [number, number] => [x + eixo * cos - lado * sin, y + eixo * sin + lado * cos];
  const vento = tipo === 'vento';
  const contorno = vento ? 0x193e41 : 0x332b28;
  const madeira = vento ? 0x9ce7d0 : 0xd4ae74;
  const metal = vento ? 0xebfff7 : 0xe8e4d7;
  if (vento) {
    for (const lado of [-1, 1]) {
      g.moveTo(...p(-25, lado*4)).quadraticCurveTo(...p(-18, lado*7), ...p(-10, lado*2))
        .stroke({ color: 0xb3f3dd, width: 1.15, alpha: .8 });
    }
  }
  g.moveTo(...p(-17,0)).lineTo(...p(-2,0)).stroke({ color: contorno, width: 3.2 });
  g.moveTo(...p(-17,0)).lineTo(...p(-2,0)).stroke({ color: madeira, width: 1.6 });
  g.poly([...p(2,0), ...p(-5,-2.7), ...p(-4,0), ...p(-5,2.7)]).fill(metal).stroke({ color: contorno, width: .8 });
  for (const lado of [-1, 1]) {
    g.poly([...p(-12,0), ...p(-17,lado*2.8), ...p(-20,lado*2.7), ...p(-17,0)])
      .fill({ color: vento ? 0xc5f9e6 : 0xdacbb1 }).stroke({ color: contorno, width: .7 });
  }
}
