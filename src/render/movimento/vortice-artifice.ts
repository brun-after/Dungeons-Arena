import type { Graphics } from 'pixi.js';

type Ponto = { x: number; y: number };

/** Mesma lente percorrida ao contrário na saída. A torção cresce perto do centro. */
export function desenharVortice(g: Graphics, p: Ponto, u: number, rei: boolean, reduzido: boolean): void {
  const t = 1 - Math.abs(2 * u - 1);
  const peso = Math.min(1, t * 5, (1 - t) * 6);
  if (peso <= 0) return;
  const x = p.x, y = p.y - 25;
  const cor = rei ? 0xff499e : 0x9054ff, luz = rei ? 0xffc8ed : 0x91faff;
  const raio = (17 + 29 * Math.sin(Math.PI * t)) * peso;
  const giro = reduzido ? 0 : t * t * 6.2;
  g.circle(x,y,raio).fill({color:0x11092a,alpha:.29*peso});
  g.circle(x,y,raio*.61).fill({color:0x0b061b,alpha:.68*peso});
  const n = reduzido ? 4 : 8;
  for (let i=0; i<n; i++) {
    const base = i * 2 * Math.PI / n + giro;
    for (let j=0; j<=24; j++) {
      const f = j/24, r = raio * (.09 + f*f);
      const a = base + (1-f)**2 * (4 + t*5);
      const px = x + r*Math.cos(a), py = y + r*Math.sin(a);
      if (!j) g.moveTo(px,py);
      else g.lineTo(px,py);
    }
    g.stroke({width:i%2 ? 1.6 : 4, color:i%2 ? luz : cor, alpha:peso*.86});
    if (!reduzido) {
      const f = (1.1 + i*.36 - t) % 1, r = raio * (1.45 - f);
      const a = base + f*2;
      g.circle(x+r*Math.cos(a), y+r*Math.sin(a), 1+f).fill({color:luz,alpha:peso});
    }
  }
  g.circle(x,y,raio*.24).fill(0x090413).stroke({color:luz,width:1.3,alpha:peso});
  if (rei) {
    for (let i=0;i<6;i++) {
      const a = i*Math.PI/3 - giro;
      g.moveTo(x+raio*1.14*Math.cos(a),y+raio*1.14*Math.sin(a)).arc(x,y,raio*1.14,a,a+.72).stroke({color:cor,width:2,alpha:peso});
    }
  }
}

/** Reserva sem modelo vivo. */
export function jatosPlanos(g: Graphics, p: Ponto, altura: number, pulso: number, rei: boolean): void {
  const y = p.y - altura;
  for (const lado of [-1,1]) {
    const x = p.x + lado*6;
    g.roundRect(x-4,y-8,8,9,2).fill(0x424a58);
    g.moveTo(x-4,y).lineTo(x+4,y).lineTo(x,y+16+pulso*3).fill(rei ? 0xff499e : 0x50ddff);
    g.moveTo(x-2,y).lineTo(x+2,y).lineTo(x,y+10).fill(0xfff6ef);
  }
}
