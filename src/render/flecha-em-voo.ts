import type { Graphics } from 'pixi.js';

type Flecha = 'madeira' | 'curta' | 'vento' | 'arcana' | 'radiante' | 'perfurante' | 'venenosa';
export function tipoDaFlecha(id: string): Flecha | null {
  if (id === 'basico_arcocurto') return 'curta';
  if (id === 'flecha_perfurante' || id === 'flecha_herdeira') return 'perfurante';
  if (id === 'flecha_venenosa') return 'venenosa';
  if (id === 'seta_arcana') return 'arcana';
  if (id === 'lanca_radiante') return 'radiante';
  if (id === 'flecha_de_vento') return 'vento';
  return id === 'flecha' || id === 'tiro' || id === 'basico_arco' ? 'madeira' : null;
}

/** Uma haste por projétil vivo. A ponta marca a posição e a esteira de ar termina nas penas. */
export function desenharFlechaEmVoo(g: Graphics, x: number, y: number, angulo: number, tipo: Flecha): void {
  const cos = Math.cos(angulo), sin = Math.sin(angulo);
  const p = (eixo: number, lado: number): [number, number] => [x + eixo * cos - lado * sin, y + eixo * sin + lado * cos];
  const vento = tipo === 'vento';
  if (tipo === 'curta') {
    // O recuo da salva é menor que o comprimento de três flechas longas.
    g.moveTo(...p(-10,0)).lineTo(...p(-2,0)).stroke({ color: 0x392e25, width: 3.4 });
    g.moveTo(...p(-10,0)).lineTo(...p(-2,0)).stroke({ color: 0xe6bd7f, width: 1.7 });
    g.poly([...p(2,0),...p(-3,-2.3),...p(-3,2.3)]).fill(0xf0e3cb).stroke({ color: 0x382f29, width: .8 });
    for (const lado of [-1,1]) g.moveTo(...p(-8,0)).lineTo(...p(-11,lado*2.4)).stroke({ color: 0xe3cba8, width: 1.5 });
    return;
  }
  if (tipo === 'arcana' || tipo === 'radiante') {
    const luz = tipo === 'arcana' ? 0xe5caff : 0xffe799;
    const sombra = tipo === 'arcana' ? 0x634386 : 0x947345;
    const cauda = tipo === 'arcana' ? -12 : -25;
    g.moveTo(...p(cauda, 0)).lineTo(...p(-2, 0)).stroke({ color: sombra, width: 3.1 });
    g.moveTo(...p(cauda, 0)).lineTo(...p(-2, 0)).stroke({ color: luz, width: 1.5 });
    g.poly([...p(3,0), ...p(-7,-3.4), ...p(-4,0), ...p(-7,3.4)]).fill(luz).stroke({ color: sombra, width: 0.9 });
    if (tipo === 'arcana') g.poly([...p(-9,-2.5),...p(-6,0),...p(-9,2.5),...p(-12,0)]).stroke({ color: luz, width: 1 });
    return;
  }
  const contorno = vento ? 0x193e41 : 0x332b28;
  const madeira = vento ? 0x9ce7d0 : 0xd4ae74;
  const metal = tipo === 'venenosa' ? 0xc5de86 : vento ? 0xebfff7 : 0xe8e4d7;
  if (vento) {
    for (const lado of [-1, 1]) {
      g.moveTo(...p(-25, lado*4)).quadraticCurveTo(...p(-18, lado*7), ...p(-10, lado*2))
        .stroke({ color: 0xb3f3dd, width: 1.15, alpha: .8 });
    }
  }
  g.moveTo(...p(-17,0)).lineTo(...p(-2,0)).stroke({ color: contorno, width: 3.2 });
  g.moveTo(...p(-17,0)).lineTo(...p(-2,0)).stroke({ color: madeira, width: 1.6 });
  const ponta = tipo === 'perfurante' || tipo === 'venenosa' ? 6 : 2;
  g.poly([...p(ponta,0), ...p(-5,-2.7), ...p(-4,0), ...p(-5,2.7)]).fill(metal).stroke({ color: contorno, width: tipo === 'venenosa' ? 1.5 : .8 });
  for (const lado of [-1, 1]) {
    g.poly([...p(-12,0), ...p(-17,lado*2.8), ...p(-20,lado*2.7), ...p(-17,0)])
      .fill({ color: vento ? 0xc5f9e6 : 0xdacbb1 }).stroke({ color: contorno, width: .7 });
  }
}
