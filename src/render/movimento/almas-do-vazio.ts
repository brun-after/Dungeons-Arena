import { Graphics, type Container } from 'pixi.js';

type Ponto = { x: number; y: number };
interface Rastro {
  pontos: Ponto[];
  bracos: Graphics[];
  visto: number;
}

/** Distância em pixels ao longo do caminho, inclusive em curvas. Antes do primeiro passo as almas vêm da esquerda. */
export function atras(pontos: readonly Ponto[], distancia: number): Ponto {
  let a = pontos[0] ?? { x: 0, y: 0 };
  let dx = 1, dy = 0;
  for (let i = 1; i < pontos.length; i++) {
    const b = pontos[i];
    if (!b) break;
    const d = Math.hypot(a.x-b.x, a.y-b.y);
    if (!d) continue;
    dx = (a.x-b.x)/d;
    dy = (a.y-b.y)/d;
    if (distancia <= d) break;
    distancia -= d;
    a = b;
  }
  return { x: a.x - dx * distancia, y: a.y - dy * distancia };
}

const PRETO = 0x06040b;
const ORLA = 0x91769d;

/** Do espectro até o punho. A palma avança primeiro e os dedos fecham um pouco ao tentar agarrar a névoa. */
function estender(g: Graphics, alcance: number, fechar: number): void {
  const x = alcance, y = 5 - fechar * 4;
  const borda = { color: ORLA, alpha: .68, width: .85 };
  g.clear();
  g.moveTo(-27,10).quadraticCurveTo(-13,6,-9,-5).quadraticCurveTo(-4,-15,6,-9)
    .quadraticCurveTo(11,-6,9,0).lineTo(14,4).quadraticCurveTo(3,14,-20,16)
    .lineTo(-10,9).closePath().fill(PRETO).stroke(borda);
  g.poly([-5,-4, -1,-2, -2,0]).poly([3,-2, 7,-5, 4,0]).fill(0xcbafd9);
  g.moveTo(-17,18).quadraticCurveTo(2,16,10,6).lineTo(19,9).lineTo(6,16)
    .lineTo(9,12).closePath().fill(0x26192e);
  // O cotovelo dobra na volta da mão.
  const cotovelo = 14 - fechar * 6;
  g.moveTo(0,6).quadraticCurveTo(3,2,8,3).lineTo(x*.42,cotovelo-4)
    .quadraticCurveTo(x*.56,cotovelo-8,x,y-3).lineTo(x,y+3)
    .quadraticCurveTo(x*.77,y+3,x*.46,cotovelo+4).quadraticCurveTo(x*.38,cotovelo+6,0,10)
    .closePath().fill(PRETO).stroke(borda);
  g.moveTo(x*.44,cotovelo+1).quadraticCurveTo(x*.62,cotovelo-4,x-2,y+1).stroke({ color: 0x4c3656, width: 1 });
  g.moveTo(x-2,y-2.7).lineTo(x+2,y-5).lineTo(x+5,y-11).lineTo(x+10,y-12)
    .lineTo(x+7,y-9).lineTo(x+6,y-4);
  for (let i = 0; i < 4; i++) {
    const ponta = x + 22 - (i-1)**2 - fechar * 2;
    const v = y + (i-1.5)*(5.5-fechar);
    g.lineTo(ponta-5,v-1.5).lineTo(ponta,v+fechar*3)
      .lineTo(ponta-5,v+1).lineTo(x+10,y+(i-1)*2.5);
  }
  g.lineTo(x+4,y+5).lineTo(x-2,y+2.7).closePath().fill(PRETO).stroke({ ...borda, width: .65 });
}

export class AlmasDoVazio {
  private readonly rastros = new Map<string, Rastro>();
  constructor(private readonly camada: Container) {}

  perseguir(id: string, p: Ponto, ms: number, entrada: number, reduzido: boolean): void {
    let r = this.rastros.get(id);
    if (!r) {
      r = { pontos: [p], bracos: [], visto: ms };
      this.rastros.set(id, r);
    }
    const anterior = r.pontos[0] ?? p;
    const d = Math.hypot(p.x - anterior.x, p.y - anterior.y);
    if (d > 90 || ms - r.visto > 400) r.pontos = [p];
    else if (d >= 4) {
      r.pontos.unshift(p);
      if (r.pontos.length > 34) r.pontos.pop();
    }
    r.visto = ms;
    const n = reduzido ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const g = r.bracos[i] ??= this.camada.addChild(new Graphics({ label: 'alma' }));
      const fase = (reduzido ? 0 : ms * .006) + i * 2.1;
      const estica = .5 + .5 * Math.sin(fase);
      const de = atras(r.pontos, 83 + 15*i - estica*13);
      const para = atras(r.pontos, 12 + 8*i);
      const angulo = Math.atan2(para.y-de.y, para.x-de.x);
      const lado = (i === 0 ? -1 : i === 1 ? 1 : 0) * (31 + 4 * Math.sin(fase*.8));
      const x = de.x - lado * Math.sin(angulo), y = de.y + lado * Math.cos(angulo);
      g.position.set(x, y - 24);
      g.rotation = Math.atan2(para.y-y, para.x-x);
      g.scale.set(.96-i*.07, (Math.cos(g.rotation) < 0 ? -1 : 1)*(.96-i*.07));
      g.alpha = entrada * (.98-i*.09);
      estender(g, 28 + estica*16, estica);
    }
    while (r.bracos.length > n) r.bracos.pop()?.destroy();
  }

  fimDoQuadro(ms?: number): void {
    for (const [id, r] of this.rastros) {
      if (ms === r.visto) continue;
      for (const g of r.bracos) g.destroy();
      this.rastros.delete(id);
    }
  }
}
