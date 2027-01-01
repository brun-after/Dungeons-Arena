import type { Graphics } from 'pixi.js';
import type { Golem } from '../combat/mago';
import type { Celula } from '../core/comandos';
import { ALTURA_FANTASMA, corpoOculto, corpoVivo, montarFantasma, montarGolem, raiosDoGolem, type PecaDoGolem } from './golem';
import { luz } from './selos-mago';
import { CELULA_PX } from './camera-calculo';
import { COS_ELEVACAO } from './cena3d/escala';
import { alturaDoGolem } from './altura-golem';
import { desenharFios } from './fios-do-golem';

export function fios2d(g: Graphics, c: Golem, tick: number, t: number, reduzido: boolean,
  x: number, y: number, k: number, alpha: number) {
  const a = Math.PI/4-(c.direcao ?? Math.PI/4);
  const cos = Math.cos(a), sen = Math.sin(a);
  const px = (u:number,w:number) => x+k*(u*cos+w*sen);
  const py = (u:number,v:number,w:number) => y-k*(v-.42*(w*cos-u*sen));
  desenharFios(c,tick,t,reduzido,(tipo,color,u,v,w,U,V,W,r) => {
    const bx = px(u,w), by = py(u,v,w), ex = px(U,W), ey = py(U,V,W);
    const largura = Math.max(.75,k*r*2);
    if (tipo === 'folha') {
      const dx = ex-bx, dy = ey-by, d = Math.max(1,Math.hypot(dx,dy));
      const mx = (ex+bx)/2, my = (ey+by)/2;
      const nx = dy*k*r/d, ny = -dx*k*r/d;
      g.poly([bx,by,mx+nx,my+ny,ex,ey,mx-nx,my-ny]).fill({color,alpha});
      g.poly([bx,by,mx+nx,my+ny,ex,ey]).fill({color:0x232126,alpha:alpha*.48});
      return;
    }
    if (tipo === 'metal') g.moveTo(bx,by).lineTo(ex,ey).stroke({color:0x24232a,width:largura+1.5,alpha,cap:'round'});
    if (tipo === 'arco') g.moveTo(bx,by).lineTo(ex,ey).stroke({color:0xffb500,width:largura*2.25,alpha:alpha*.24,cap:'round'});
    g.moveTo(bx,by).lineTo(ex,ey).stroke({color,width:largura,alpha,cap:'round'});
  },()=>{});
}

export function desenharGolem(g: Graphics, c: Golem, tick: number, t: number, alpha: number, reduzido: boolean,
  projetar: (x: number, y: number) => Celula) {
  if (corpoOculto(c,tick)) return;
  const { x,y } = projetar(c.x,c.y);
  const frente = Math.sin(Math.PI/4-(c.direcao ?? Math.PI/4));
  const apenasAdornos = corpoVivo(c,tick);
  const tamanho = alturaDoGolem(c)*CELULA_PX*COS_ELEVACAO;
  const k = tamanho/(c.elemento === 'sagrado' ? 1.57 : 1);
  if (!c.dash || tick >= c.dash.ateTick) g.ellipse(x,y,tamanho*.19,tamanho*.054).fill({color:0x17111e,alpha:.33*alpha});
  if (c.elemento === 'raio' || (c.elemento === 'fogo' && !apenasAdornos)) {
    fios2d(g,c,tick,t,reduzido,x,y,k,alpha);
  }
  raiosDoGolem(c,tick,reduzido,(x,y,X,Y,h,r,cor,H) => {
    const a = projetar(x,y), b = projetar(X,Y);
    const inicio = a.y-k*h/1.4, fim = b.y-k*H/1.4;
    g.moveTo(a.x,inicio).lineTo(b.x,fim).stroke({color:0xffae00,width:k*r*2.65,alpha:.3*alpha,cap:'round'});
    g.moveTo(a.x,inicio).lineTo(b.x,fim).stroke({color:cor,width:k*r*1.2,alpha,cap:'round'});
  });
  // Vista de três quartos. Os membros da frente avançam na direção da marcha
  // sem achatar a leitura das asas e das faces nos deslocamentos laterais.
  montarGolem(c, tick, t, reduzido, pecas(g, x, y, k, frente, alpha), apenasAdornos);
}

export function fantasma2d(g: Graphics, x: number, y: number, t: number) {
  montarFantasma(t, pecas(g, x, y, ALTURA_FANTASMA * CELULA_PX * COS_ELEVACAO, 0, 1));
}

function pecas(g: Graphics, x: number, y: number, k: number, frente: number, alpha: number): PecaDoGolem {
  return (forma,color,dx,dy,dz,rx,ry,_rz,a=0,b=0) => {
    const px = x+k*(dx+.78*dz*frente), py = y-k*(dy-.24*dz);
    const ux = rx*k*Math.cos(a), uy = rx*k*Math.sin(a);
    const vx = ry*k*(Math.sin(a)+.78*frente*Math.sin(b)*Math.cos(a));
    const vy = -ry*k*Math.cos(a)*(Math.cos(b)-.24*Math.sin(b));
    const ponto = (u: number,v: number) => [px+ux*u+vx*v,py+uy*u+vy*v];
    if (forma === 'luz') {
      g.poly([...ponto(0,1),...ponto(1,0),...ponto(0,-1),...ponto(-1,0)]).fill({color,alpha});
    } else if (forma === 'chama') {
      g.poly([...ponto(0,-1),...ponto(-1,-.44),...ponto(-.49,.15),...ponto(.22,1),...ponto(.33,.24),...ponto(.81,-.37)])
        .fill({color:0xff570b,alpha:alpha*.87});
      g.poly([...ponto(-.52,-.39),...ponto(0,.43),...ponto(.48,-.44),...ponto(0,-.8)]).fill({color:0xffdf53,alpha});
    } else if (forma === 'gelo') {
      g.poly([...ponto(0,-1),...ponto(-1,.56),...ponto(-.34,1),...ponto(.81,.83),...ponto(1,.48)])
        .fill({color:0x52b4f4,alpha}).stroke({color:0x215885,width:.77,alpha});
      g.poly([...ponto(0,-1),...ponto(-1,.56),...ponto(-.34,1),...ponto(.22,.91)]).fill({color,alpha:.81*alpha});
    } else if (forma === 'veu') {
      for (let i=0; i<5; i++) {
        const v = 1-i*.4;
        g.poly([...ponto(-1,v),...ponto(1,v),...ponto(1,v-.4),...ponto(-1,v-.4)])
          .fill({color,alpha:alpha*(5-i)*.093});
      }
    } else if (forma === 'vulto') {
      g.poly([...ponto(0,-1),...ponto(-1,-.25),...ponto(-.7,.74),...ponto(.07,1),...ponto(.85,.56),...ponto(1,-.35)])
        .fill({color,alpha:.47*alpha});
    } else {
      g.poly([...ponto(-1,.48),...ponto(-.42,1),...ponto(.56,.84),...ponto(1,0),...ponto(.6,-.83),...ponto(-.66,-1),...ponto(-1,-.33)])
        .fill({color,alpha}).stroke({color:0x1c1923,width:1,alpha});
      g.poly([...ponto(-1,-.33),...ponto(0,-.38),...ponto(1,0),...ponto(.6,-.83),...ponto(-.66,-1)])
        .fill({color:0x1c1923,alpha:.47*alpha});
      g.poly([...ponto(-1,.48),...ponto(-.42,1),...ponto(.56,.84),...ponto(.4,.39),...ponto(-.5,0)])
        .fill({color:luz,alpha:alpha*(forma === 'aco' ? .68 : .26)});
    }
  };
}
