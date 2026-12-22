import type { Graphics } from 'pixi.js';
import type { Elemento } from '../combat/elementos';
import { volta } from './selos-mago';

// Três fitas formam o funil. Detritos, chamas e descargas percorrem sua superfície
// em coordenadas locais. O Pixi projeta as mesmas trajetórias que o Three instancia.
interface Vortice {
  fitas: [number, number, number];
  giro: number;
  subida: number;
}
const vortices: Record<Elemento,Vortice> = {
  fogo:     { fitas: [0xe32a06,0xff8c16,0xffdc4f], giro: 5.7, subida: .77 },
  terra:    { fitas: [0x70422c,0xd6ac74,0x9a6643], giro: 3.2, subida: .36 },
  gelo:     { fitas: [0x1476da,0x81f2ff,0xeaffff], giro: 4.4, subida: .43 },
  raio:     { fitas: [0x3544fa,0x77bcff,0x6e64ff], giro: 7.3, subida: .8 },
  trevas:   { fitas: [0x070312,0x7024b6,0x200732], giro: 3.8, subida: .52 },
  sagrado:  { fitas: [0xffbd41,0xffffed,0xffea94], giro: 4.3, subida: .42 },
  veneno:   { fitas: [0x2f651c,0xcbff47,0x72b635], giro: 3.6, subida: .48 },
  psiquico: { fitas: [0x7322bc,0xff99fa,0xe441b3], giro: 4.8, subida: .46 },
  vento:    { fitas: [0x8ebeca,0xf8ffff,0xc7f4f8], giro: 5, subida: .53 },
};

type Forma = 'espiral' | 'rocha' | 'luz' | 'chama' | 'vulto' | 'gelo';
type Emitir = (forma: Forma, cor: number, x: number, y: number, z: number,
  sx: number, sy: number, sz: number, giro: number, inclinacao: number) => void;

export function raioDoFunil(h: number) {
  return .105 + .94*h*h + .085*Math.sin(5*h);
}

function descarga(a: number, t: number, emitir: Emitir) {
  let x = 0, y = 0, z = 0;
  for (let i=0; i<=12; i++) {
    const u = i/12, g = a+u*3.5 + .24*Math.sin(i*7.9+Math.floor(t*11));
    const r = raioDoFunil(u)+.18, px = r*Math.cos(g), pz = r*Math.sin(g), py = .08+2.44*u;
    if (i) {
      const dx = px-x, dz = pz-z, dy = py-y;
      const angulo = Math.atan2(-dz,dx), inc = -Math.atan2(Math.hypot(dx,dz),dy);
      const h = .78*Math.hypot(dx,dy,dz);
      emitir('luz',i%3 ? 0xfaffff : 0xffec62,(px+x)/2,(py+y)/2,(pz+z)/2,.052,h,.052,angulo,inc);
    }
    x = px; y = py; z = pz;
  }
}

export function montarCiclone(el: Elemento, id: number, t: number, reduzido: boolean, emitir: Emitir) {
  const { fitas, giro, subida } = vortices[el];
  const fase = giro*t + id*2.4;
  for (const [i,cor] of fitas.entries()) {
    const r = .89+i*.105;
    emitir('espiral',cor,0,.04,0,r,.96,r,fase+i*volta/3,.065);
  }
  if (el === 'raio') {
    descarga(-fase,t,emitir);
    if (!reduzido) descarga(Math.PI-fase,t,emitir);
    return;
  }
  const n = reduzido ? 9 : el === 'fogo' || el === 'terra' || el === 'trevas' ? 24 : 15;
  for (let i=0; i<n; i++) {
    const u = (i*.618+t*subida)%1;
    const a = i*1.46-fase, r = raioDoFunil(u)+.08+.09*Math.sin(i*4.3);
    const x = r*Math.cos(a), z = r*Math.sin(a), y = .16+2.36*u;
    const k = Math.min(1, u*10, (1-u)*8)*(.82+.18*Math.cos(i*4+t*5));
    const tangente = Math.PI/2-a;
    if (el === 'fogo' || el === 'trevas') {
      const fogo = el === 'fogo';
      const h = k*(.44+.13*Math.sin(t*9+i));
      const cor = fogo ? (i%3 ? 0xff771e : 0xffc74f) : (i%3 ? 0x10091e : 0x822dda);
      emitir(fogo ? 'chama' : 'vulto',cor,x,y,z,.21*k,h,.162*k,tangente,.38);
      if (fogo) {
        emitir('chama',0xffed75,x*1.08,y-h*.25,z*1.08,.092*k,h*.65,.081*k,tangente,.38);
        emitir('luz',0xffdc57,x*1.36,y+h+.13,z*1.36,.028*k,.08*k,.028*k,tangente,.58);
      }
    } else if (el === 'terra') {
      const d = k*(i%3 ? .141 : .262);
      emitir('rocha',i%2 ? 0xd69c63 : 0x8b6047,x,y,z,d,d*.84,d*.79,a,t*5+i);
      emitir('rocha',0xe6c393,1.37*x,y+.12,1.37*z,.054*k,.052*k,.066*k,-a,t*3);
    } else if (el === 'gelo') {
      const h = k*(i%2 ? .49 : .32), inc = .51+.41*Math.sin(i*5);
      emitir('gelo',i%3 ? 0x8feaff : 0xc7fcff,x,y,z,.15*k,h,.15*k,tangente,inc);
      emitir('luz',0xeaffff,x*1.12,y+.04,z*1.12,.051*k,h*.87,.051*k,tangente,inc);
    } else if (el === 'sagrado') {
      emitir('luz',0xfff5a3,x,y,z,.058*k,.255*k,.058*k,Math.PI/4,0);
      emitir('luz',0xffffff,x,y,z,.043*k,.18*k,.043*k,Math.PI/4,Math.PI/2);
    } else if (el === 'veneno') {
      const d = k*(i%2 ? .152 : .092);
      emitir('vulto',0x89d026,x,y,z,d,d,d,0,0);
      emitir('vulto',0xf4ffad,x+d*.48,y+d*.53,z+d*.48,.32*d,.32*d,.32*d,0,0);
    } else if (el === 'psiquico') {
      emitir('luz',0xffbdf7,x,y,z,.23*k,.13*k,.08*k,Math.PI/4,0);
      emitir('luz',0x56155e,x+.04,y,z+.04,.067*k,.1*k,.067*k,Math.PI/4,0);
    } else {
      emitir('luz',0xeaffff,x,y,z,.035*k,.265*k,.035*k,tangente,1.14);
    }
  }
}

export function ciclone2d(g: Graphics, x: number, y: number, el: Elemento, id: number, t: number, reduzido: boolean, alpha: number) {
  montarCiclone(el,id,t,reduzido,(forma,color,dx,dy,dz,sx,sy,_sz,giro,inc) => {
    const X = x+30*dx, Y = y-30*dy+9*dz;
    if (forma === 'espiral') {
      const n = reduzido ? 26 : 52;
      let px = X, py = Y, esp = 0;
      for (let i=0; i<=n; i++) {
        const u = i/n, r = 30*raioDoFunil(u)*sx, a = volta*1.85*u-giro;
        const qx = X+r*Math.cos(a), qy = Y-u*72*sy+r*.31*Math.sin(a);
        const e = (2+3*u)*Math.min(1,u*10,(1-u)*7);
        if (i) {
          const op = alpha*(.46+.28*Math.sin(a));
          g.poly([px,py-esp,qx,qy-e,qx,qy+e,px,py+esp]).fill({color,alpha:op});
        }
        px = qx; py = qy; esp = e;
      }
      return;
    }
    const w = 30*sx, h = 30*sy;
    const u = -h*Math.sin(inc)*Math.cos(giro), v = h*(.31*Math.sin(inc)*Math.sin(giro)-Math.cos(inc));
    const op = alpha*(dz < 0 ? .63 : .96);
    if (forma === 'rocha') {
      g.poly([X-w,Y,X-.5*w,Y-h,X+.7*w,Y-.8*h,X+w,Y+.3*h,X,Y+h,X-.8*w,Y+.56*h])
        .fill({color,alpha:op}).stroke({color:0x593325,width:.95,alpha:op});
      g.poly([X-w,Y,X-.5*w,Y-h,X+.7*w,Y-.8*h,X,Y]).fill({color:0xffdcac,alpha:op*.65});
    } else if (forma === 'chama') {
      g.moveTo(X-u,Y-v).bezierCurveTo(X-w,Y-v*.4,X-w*.8,Y+v*.23,X+u,Y+v)
        .bezierCurveTo(X+w*.7,Y+v*.53,X+w,Y-v*.58,X-u,Y-v).fill({color,alpha:op});
    } else if (forma === 'vulto') {
      g.ellipse(X,Y,w,h).fill({color,alpha:op*.72});
    } else {
      const a = Math.atan2(v,u), wx = Math.sin(a)*w, wy = -Math.cos(a)*w;
      g.poly([X-u,Y-v,X+wx,Y+wy,X+u,Y+v,X-wx,Y-wy]).fill({color,alpha:op});
    }
  });
}
