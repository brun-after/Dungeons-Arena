import * as T from 'three';
import { V } from './sombrio-base';
import { type Alfaiate, ang, corte, curva, girar, pi } from './skin-guia-malha';
import { cabelo } from './skin-guia-cabelo';
import { pintar } from './skin-guia-tecidos';

// A pintura acompanha a curvatura das órbitas. O nariz, o arco dos lábios e o queixo
// fazem parte da mesma superfície da testa à mandíbula, inclusive de perfil.
function retrato(g: CanvasRenderingContext2D) {
  g.scale(1, 2);
  const pele = g.createLinearGradient(0, 178, 0, 512);
  for (const [t, cor] of [[0,'#573838'], [.31,'#865748'], [.46,'#99644e'], [.6,'#a5745c'], [.85,'#ad7a60'], [.965,'#a26e55'], [1,'#704234']] as const) pele.addColorStop(t, cor);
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
    const sombra = g.createRadialGradient(79, 288, 0, 79, 288, 84);
    sombra.addColorStop(0, '#361a287a'); sombra.addColorStop(1, '#38182500');
    oval(79, 288, 85, 81, sombra);
    forma('M145 324 L121 391 L77 481 L22 512 L256 512 L245 308Z', '#40212a1d');
    forma('M17 258 L24 268 Q39 270 78 252 L119 231 L144 232 Q124 216 97 229 L36 256Z', '#19151d');
    forma('M13 251 L27 273 L50 270 L31 270Z', '#503032');
    forma('M28 290 Q79 256 130 262 Q109 249 59 268Z', '#5d3432');
    const olho = new Path2D('M25 301 L74 281 L128 268 Q116 297 95 304 Q67 310 25 301Z');
    g.save(); g.clip(olho);
    g.fillStyle = '#ab9c90'; g.fillRect(15, 263, 124, 66);
    const iris = g.createLinearGradient(0, 279, 0, 310);
    iris.addColorStop(0, '#070916'); iris.addColorStop(.66, '#121c32'); iris.addColorStop(1, '#305580');
    oval(70, 291, 22, 22, '#161222');
    oval(70, 291, 18, 20, iris);
    oval(70, 289, 9, 16, '#080915');
    forma('M23 308 Q70 284 129 283 V256 H22Z', '#21172b85');
    oval(60, 288, 4, 3, '#f0f5ff'); oval(81, 298, 2, 2, '#9dd4ff');
    g.restore();
    forma('M20 305 Q58 274 112 262 L143 247 L125 265 L138 261 L106 293 L116 273 Q79 278 20 305', '#140f18');
    forma('M118 285 Q107 310 68 309 Q104 314 118 285', '#341c22');
    forma('M59 316 Q88 326 116 299 Q96 326 59 316', '#763f36');
    forma('M6 364 L16 366 L11 369Z', '#623932');
    g.restore();
  }
  forma('M-1 314 L-10 358 L1 370 L-4 357Z', '#884a3d');
  oval(2, 354, 2, 2, '#c08c70');
  forma('M-61 432 L-49 425 L-12 421 L0 422 L12 421 L49 424 L60 431 Q30 425 0 427 Q-31 425 -61 432', '#3c2023');
  forma('M-22 438 L22 438 L7 443 L-11 443Z', '#784338');
}

export function cabeca(c: Alfaiate) {
  const origem = c.ponto('Head').add(V(0, 0, 34));
  const eixo = V(1,0,0), centro = V(0,94,0);
  const inclinacao = V(0,0,1);
  const local = (p: T.Vector3) => girar(p.sub(centro).applyAxisAngle(eixo,.275)
    .applyAxisAngle(inclinacao,.072), -.22).add(centro).add(origem);
  const pele = pintar('rosto', retrato, .85, 0, .075);
  const gauss = (x: number, y: number) => Math.exp(-x*x-y*y);
  // A ponta e as duas linhas da mandíbula convergem em V. O avanço do
  // queixo vem do perfil inteiro, para manter a aresta também de três quartos.
  const perfil: Parameters<typeof corte>[1] = [
    [0,0,0,77],[2,5.5,6,73],[16,27,29,52],[30,47,56,25],[40,60,74,8],
    [47,65,82,1],[56,70,87,-3],[67,74,90,-6],[82,76,92,-7],
    [104,77,95,-6],[131,76,92,-6],[155,68,78,-9],[178,46,54,-9],[187,24,30,-8],[190,1,1,-8],
  ];
  c.grade('Rosto', pele, 128, 100, (u, v) => {
    const a = ang(u), y = 190*(1-v);
    const [w,d,z] = corte(y, perfil);
    const x = Math.sin(a)*w;
    let frente = Math.cos(a)*d + z;
    if (Math.cos(a)>0) {
      const b = Math.abs(x);
      const mandibula = 1-curva(20,57,y);
      frente -= mandibula * d * .047 * Math.sin(2*a)**2;
      frente += 9*gauss(x/7,(y-57)/7) + 9*gauss(x/10,(y-69)/22)
        + 2*gauss(x/20,(y-35)/4) - 1*gauss(x/16,(y-26)/4)
        - 4*gauss((b-34)/19,(y-81)/10) + 3*gauss((b-46)/21,(y-63)/14)
        + 5*gauss((b-34)/22,(y-91-b*.13)/8);
    }
    return [local(V(x, y, frente)), 'Head'];
  });
  for (const s of [-1,1]) {
    c.grade('Orelha', pele, 24, 16, (u,v) => {
      const f = Math.sin(v*pi)**.6, a = ang(u);
      const p = V(s*(73 + 13*f*Math.sin(a) - 7*v), 90 - v*44, 2 + 15*f*Math.cos(a) + 10*v);
      return [local(p), 'Head'];
    }).geometry.getAttribute('uv').array.fill(.18);
  }
  cabelo(c,local);
}
