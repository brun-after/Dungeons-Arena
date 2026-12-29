import * as T from 'three';
import { sorteio, V } from './sombrio-base';
import { type Alfaiate, ang, corte, girar, pi } from './skin-guia-malha';
import { pintar } from './skin-guia-tecidos';

// A pintura acompanha a curvatura das órbitas. O nariz, o arco dos lábios e o queixo
// fazem parte da mesma superfície da testa à mandíbula, inclusive de perfil.
function retrato(g: CanvasRenderingContext2D) {
  g.scale(1, 2);
  const pele = g.createLinearGradient(0, 178, 0, 512);
  for (const [t, cor] of [[0,'#a66263'], [.34,'#d99383'], [.58,'#efb29c'], [.92,'#f9c5a7'], [1,'#dc9582']] as const) pele.addColorStop(t, cor);
  g.fillStyle = pele;
  g.fillRect(0, 0, 1024, 512);
  function forma(d: string, cor: string | CanvasGradient) {
    g.fillStyle = cor;
    g.fill(new Path2D(d));
  }
  function oval(x: number, y: number, a: number, b: number, cor: string | CanvasGradient) {
    g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 2*pi);
    g.fillStyle = cor; g.fill();
  }
  g.translate(512, 0);
  for (const lado of [-1, 1]) {
    g.save(); g.scale(lado, 1);
    const blush = g.createRadialGradient(106, 347, 0, 106, 347, 67);
    blush.addColorStop(0, '#e6756266'); blush.addColorStop(1, '#e6756200');
    oval(106, 347, 70, 66, blush);
    forma('M24 270 Q57 263 103 242 Q123 235 145 244 Q126 242 105 252 Q46 279 30 276Z', '#554048');
    forma('M34 268 Q92 243 117 242 Q85 253 34 268', '#c4a9a0');
    forma('M31 296 Q71 266 130 278 Q118 318 80 330 L36 313Z', '#bb736e');
    forma('M36 287 Q72 260 123 271 Q79 265 36 290Z', '#794748');
    const ojo = new Path2D('M31 307 Q57 279 122 285 Q114 318 94 324 Q59 332 36 315Z');
    g.save(); g.clip(ojo);
    g.fillStyle = '#fff6e8'; g.fillRect(15, 265, 134, 78);
    const iris = g.createLinearGradient(0, 283, 0, 327);
    iris.addColorStop(0, '#111226'); iris.addColorStop(.54, '#325186'); iris.addColorStop(1, '#6ee7ff');
    oval(71, 302, 25, 27, '#201931');
    oval(71, 302, 21, 25, iris);
    oval(71, 300, 9, 18, '#101327');
    forma('M50 304 Q58 328 87 312 Q65 339 50 304', '#95f6ff');
    forma('M24 311 Q64 288 126 297 L128 274 H20Z', '#2d203963');
    oval(59, 295, 6.5, 5.5, 'white'); oval(84, 311, 3, 2.5, 'white');
    g.restore();
    forma('M28 310 Q48 277 107 278 L134 274 L125 282 L137 281 L116 297 L119 287 Q62 281 28 310', '#251b2b');
    forma('M120 295 Q112 324 82 329 Q102 328 115 314Z', '#41252c');
    forma('M40 326 Q55 333 73 333 Q51 336 40 326', '#995552');
    g.restore();
  }
  forma('M0 339 L-8 367 L6 375 L-2 366Z', '#b26355');
  oval(3, 361, 3.6, 3, '#fff3dd');
  forma('M-37 414 Q-28 408 -4 410 Q18 409 34 414 Q10 412 -1 414 Q-15 411 -37 414', '#672e38');
  forma('M-15 423 Q0 427 14 422 Q3 433 -15 423', '#d08a78');
}

function fios(g: CanvasRenderingContext2D) {
  const r = sorteio(667);
  const base = g.createLinearGradient(0, 0, 0, 1024);
  for (const [t, c] of [[0,'#7f7791'],[.24,'#d2cddd'],[.42,'#e6e3eb'],[.54,'#c8c7d9'],[.75,'#9dabc9'],[1,'#696d8c']] as const) base.addColorStop(t, c);
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 150; i++) {
    const x = r()*1024;
    g.strokeStyle = r() > .4 ? '#3931551f' : '#ffffff6b';
    g.lineWidth = 1 + 9*r();
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (r()-.5)*80, 512, x, 1024); g.stroke();
  }
  for (const l of [256, 768]) {
    const linha = g.createLinearGradient(l-74, 0, l+74, 0);
    linha.addColorStop(0,'#31274400'); linha.addColorStop(.5,'#312744a0'); linha.addColorStop(1,'#31274400');
    g.fillStyle = linha; g.fillRect(l-74, 0, 148, 1024);
  }
}

export function cabeca(c: Alfaiate) {
  const origem = c.ponto('Head').add(V(0, -31, 21));
  const local = (p: T.Vector3) => girar(p, -.075).add(origem);
  const pele = pintar('rosto', retrato, .78, 0, .23);
  const prata = pintar('prata', fios, .41, .09, .17);
  const gauss = (x: number, y: number) => Math.exp(-x*x-y*y);
  c.grade('Rosto', pele, 128, 100, (u, v) => {
    const a = ang(u), y = 201*(1-v);
    const [w,d,z] = corte(y, [[0,1,2,64],[4,16,20,51],[13,32,43,35],[28,53,66,17],[46,70,83,3],
      [63,78,92,-3],[83,80,94,-5],[102,81,98,-5],[129,82,94,-7],[161,74,82,-8],[187,51,58,-9],[198,27,35,-8],[201,1,1,-8]]);
    const x = Math.sin(a)*w;
    let frente = Math.cos(a)*d + z;
    if (Math.cos(a)>0) {
      const b = Math.abs(x);
      frente += 8*gauss(x/8,(y-59)/8) + 7*gauss(x/10,(y-71)/17)
        + 3*gauss(x/19,(y-40)/4) - 2*gauss(x/17,(y-31)/4)
        - 5*gauss((b-34)/20,(y-82)/11) + 5*gauss((b-37)/24,(y-64)/14)
        + 4*gauss((b-37)/22,(y-95)/9);
    }
    return [local(V(x, y, frente)), 'Head'];
  });
  for (const s of [-1,1]) {
    c.grade('Orelha', pele, 24, 16, (u,v) => {
      const f = Math.sin(v*pi)**.6, a = ang(u);
      const p = V(s*(77 + 12*f*Math.sin(a) - 7*v), 94 - v*42, 2 + 15*f*Math.cos(a) + 10*v);
      return [local(p), 'Head'];
    }).geometry.getAttribute('uv').array.fill(.18);
  }
  c.grade('Coroa', prata, 72, 32, (u, v) => {
    const a = ang(u), b = v*(1.91 - .68*Math.cos(a));
    return [local(V(93*Math.sin(a)*Math.sin(b), 113+100*Math.cos(b), -13+107*Math.cos(a)*Math.sin(b))), 'Head'];
  });
  // Mechas de seção lenticular. A crista percorre cada curva da risca até a ponta.
  const mecha = (pontos: T.Vector3[], largura: number, normal: T.Vector3) => {
    const eixo = new T.CatmullRomCurve3(pontos);
    const secoes = Array.from({ length: 23 }, (_,i) => {
      const t = i/22, p = eixo.getPoint(t), dir = eixo.getTangent(t);
      const x = normal.clone().cross(dir).normalize(), z = dir.clone().cross(x);
      return { p, x, z };
    });
    c.grade('Mecha', prata, 14, 22, (u,v) => {
      const {p,x,z} = secoes[Math.round(v*22)] as typeof secoes[number];
      const f = largura*(.015 + Math.pow(Math.sin(pi*(.12+.88*v)), .71)*(1-.34*v));
      const a = ang(u);
      const q = p.clone().addScaledVector(x, f*Math.sin(a)).addScaledVector(z, f*(.48*Math.cos(a) - .12*Math.abs(Math.sin(a))));
      return [local(q), 'Head'];
    });
  };
  const r = sorteio(247);
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 16; i++) {
      const a = (i+.5+.4*(k%2))/16*4.64+.82;
      const radial = (b: number) => V(Math.sin(b),0,Math.cos(b));
      const p = (b: number, raio: number, y: number) => radial(b).multiplyScalar(raio).add(V(0,y,-12));
      const h = 12*r(), curva = a < pi ? 1 : -1;
      mecha([p(a-.23,18,203),p(a-.14,78,174+k*9),p(a,96+k*4,112+k*29),
        p(a+curva*.13, 86+16*k+r()*21, 26+41*k+25*Math.cos(a)+h)], 30-k*4, radial(a));
    }
  }
  type P = [number, number, number];
  const franja = (w: number, ...p: P[]) => { mecha(p.map(([x,y,z])=>V(x,y,z)),w,V(0,.32,1)); };
  franja(28, [-26,197,21],[-71,171,50],[-91,116,46],[-78,46,44]);
  franja(26, [5,205,10],[69,172,49],[91,114,42],[75,38,38]);
  franja(25, [-5,207,16],[-49,182,70],[-73,126,78],[-63,65,68]);
  franja(27, [-29,199,32],[32,187,72],[66,133,80],[52,72,79]);
  franja(29, [-8,204,21],[-46,176,79],[-53,138,94],[-31,94,95]);
  franja(29, [-32,191,55],[-4,176,92],[39,125,98],[62,91,88]);
  franja(24, [-31,186,66],[-29,151,100],[-12,115,104],[-8,67,100]);
  franja(22, [-45,177,63],[-21,163,99],[10,129,110],[23,78,102]);
  franja(14, [-21,184,71],[18,159,103],[50,132,98],[82,119,88]);
  franja(13, [-28,184,72],[-66,154,90],[-86,122,74],[-105,84,60]);
  franja(10, [-19,192,62],[13,215,41],[44,211,16],[79,179,0]);
  franja(6, [-27,184,71],[-19,209,55],[4,221,23],[40,216,-5]);
  franja(5, [-30,183,71],[-64,186,70],[-92,171,54],[-115,161,39]);
  franja(8, [-25,182,72],[-54,168,89],[-85,146,85],[-109,128,72]);
  franja(7, [3,193,57],[61,182,68],[85,156,60],[115,147,45]);
  franja(8, [-30,170,92],[-52,149,102],[-63,117,95],[-46,83,93]);
  franja(6, [-16,186,78],[25,155,103],[69,128,90],[97,91,78]);
  franja(5, [-31,173,93],[-5,153,112],[22,126,107],[30,75,91]);
}
