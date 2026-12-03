import type { Graphics } from 'pixi.js';

type P = { x: number; y: number };
export function corpoLeveDoLivro(id: string): boolean {
  return id === 'fragmentos_vento' || id === 'cadeia_psiquico' || id === 'circulo_sagrado';
}

/** O espaço entre os traços deixa o alvo e a roupa do portador visíveis por trás de várias peças. */
export function desenharCorpoLeveDoLivro(g: Graphics, id: string, pos: P, dir: P, fase: number): void {
  const { x, y } = pos;
  if (id === 'fragmentos_vento') {
    const ang = Math.atan2(dir.y, dir.x);
    const p = (a: number, b: number) => [x + a*Math.cos(ang) - b*Math.sin(ang), y + a*Math.sin(ang) + b*Math.cos(ang)];
    g.poly([...p(8,0), ...p(3,-3), ...p(-3,-2.5), ...p(-1,-.6), ...p(-7,-1.1), ...p(-5,1.7), ...p(1,2.4)])
      .fill({ color: 0xbbe2d3, alpha: .9 }).stroke({ color: 0x547b74, width: .9 });
    g.poly([...p(-8,0), ...p(6,0)], false).stroke({ color: 0xf1f6dc, width: .9 });
  } else if (id === 'circulo_sagrado') {
    g.circle(x, y, 5.5).stroke({ color: 0xd7ad57, width: 1.4 });
    g.moveTo(x-2,y).lineTo(x+2,y).moveTo(x,y-3).lineTo(x,y+3).stroke({color:0xffe5a8,width:1.15});
  } else {
    const r = 5.8 + Math.sin(fase) * 1.1;
    g.ellipse(x, y, r, r * .73).stroke({ color: 0xc08cc9, width: 1.3 });
    g.poly([x,y-3.8,x+2.7,y,x,y+3.8,x-2.7,y]).stroke({ color: 0xf2c8df, width: 1 });
  }
}
