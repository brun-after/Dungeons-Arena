import type { Graphics } from 'pixi.js';
import type { Celula } from '../core/comandos';
import type { EstadoJogo } from '../core/estado';
import { PALETAS_DO_CHAO } from './chao-elemental';
import { corDoEncanto, luz, ouro, tempoDoEncanto, volta } from './selos-mago';

const pedra = 0x383142;
function gema(g: Graphics, x: number, y: number, r: number, cor: number, alpha: number) {
  g.poly([x,y-r*1.56,x+r,y,x,y+r*1.56,x-r,y]).fill({color:cor,alpha}).stroke({color:pedra,width:1.6,alpha});
  g.poly([x,y-r*1.45,x,y+.32*r,x-r*.84,y]).fill({color:luz,alpha:.7*alpha});
}

function golem(g: Graphics, x: number, y: number, t: number, cor: number, fundo: number, alpha: number) {
  const h = y-28+2*Math.sin(t*3);
  const bloco = (px: number, py: number, r: number, color: number) => {
    g.poly([px-r,py-r*.48,px-r*.42,py-r,px+r*.56,py-r*.84,px+r,py,px+r*.6,py+r*.83,px-r*.66,py+r,px-r,py+.33*r])
      .fill({color,alpha}).stroke({color:0x1c1923,width:1,alpha});
    g.poly([px-r,py+.33*r,px,py+.38*r,px+r,py,px+r*.6,py+r*.83,px-r*.66,py+r])
      .fill({color:0x1c1923,alpha:.47*alpha});
    g.poly([px-r,py-r*.48,px-r*.42,py-r,px+r*.56,py-r*.84,px+.4*r,py-.39*r,px-.5*r,py])
      .fill({color:0xfff4d5,alpha:.26*alpha});
  };
  g.ellipse(x,y,21,6).fill({color:0x17111e,alpha:.33*alpha});
  for (const s of [-1,1]) bloco(x+s*7,y-7,7,pedra);
  bloco(x,h+8,11,pedra);
  bloco(x,h,14,fundo);
  bloco(x,h-12,8,pedra);
  g.moveTo(x-5,h-12).lineTo(x+5,h-12).stroke({color:cor,width:2.6,alpha});
  for (const s of [-1,1]) {
    g.moveTo(x+s*2,h-2).lineTo(x+s*10,h-6).stroke({color:ouro,width:1.5,alpha});
  }
  gema(g,x,h,4.6,cor,alpha);
  for (const s of [-1,1]) {
    const px = x+s*19, py = h+13+s*2*Math.cos(t*3);
    bloco(px,h-2,8,pedra);
    gema(g,px+s*2,h-7,4,cor,alpha);
    bloco(px,py,8,fundo);
    g.moveTo(px-6,py-5).lineTo(px+6,py-5).stroke({color:ouro,width:2.4,alpha});
    gema(g,px,py+1,2.5,cor,alpha);
  }
}

function tornado(g: Graphics, x: number, y: number, t: number, cor: number, clara: number, alpha: number) {
  for (let i=0; i<3; i++) {
    let px = x, py = y;
    for (let k=0; k<=42; k++) {
      const u = k/42, r = 3+27*u*u, a = t*5+volta*(i/3+u*1.85);
      const X = x+Math.cos(a)*r+4*u*Math.sin(t*3);
      const Y = y-72*u+Math.sin(a)*r*.31;
      if (k) {
        const op = alpha*(.45+.35*Math.sin(a));
        g.moveTo(px,py).lineTo(X,Y).stroke({color:cor,alpha:op,width:2+6*u,cap:'round'});
        g.moveTo(px,py-2).lineTo(X,Y-2).stroke({color:k%7 === 0 ? luz : clara,alpha:op,width:1.3,cap:'round'});
      }
      px = X;
      py = Y;
    }
  }
}

/** No 3D só as indicações de mira e de marca ficam na interface. */
export function desenharEncantos(g: Graphics, estado: EstadoJogo, projetar: (x: number,y: number) => Celula, cena3d: boolean, reduzido: boolean, emCamera?: (x:number,y:number)=>boolean) {
  for (const c of estado.encantos ?? []) {
    if (c.ateTick <= estado.tick || (emCamera && !emCamera(c.x,c.y))) continue;
    if (cena3d && c.tipo !== 'lanca' && c.tipo !== 'olho') continue;
    const cor = corDoEncanto(c.elemento);
    const { meio, borda } = PALETAS_DO_CHAO[c.elemento];
    const { t, alfa: alpha } = tempoDoEncanto(c,estado.tick,reduzido);
    const { x,y } = projetar(c.x,c.y);
    if (c.tipo === 'lanca') {
      let de = { x,y: y-37 };
      for (const id of c.fila) {
        const e = estado.entidades.find(v => v.id === id);
        if (!e || e.morto) continue;
        const p = projetar(e.x,e.y);
        const n = Math.min(36,Math.ceil(Math.hypot(p.x-de.x,p.y-de.y)/9));
        for (let i=1; i<n; i++) {
          g.circle(de.x+(p.x-de.x)*i/n,de.y+(p.y-de.y)*i/n,1.36).fill({color:cor,alpha:alpha*.72});
        }
        g.ellipse(p.x,p.y,16,8).stroke({ width: 1.6, color: ouro, alpha });
        for (const s of [-1,1]) g.moveTo(p.x+s*12,p.y).lineTo(p.x+s*20,p.y).stroke({width:2,color:luz,alpha});
        de = p;
      }
      if (!cena3d) {
        const alvo = estado.tick >= c.disparo && estado.entidades.find(e=>e.id === c.fila[0]);
        const p = alvo && projetar(alvo.x,alvo.y);
        const a = p ? Math.atan2(p.y-y,p.x-x) : -.88;
        const centro = p ? x : x+49;
        const h = y-(alvo ? 28 : 48)+2*Math.sin(t*4);
        const linha = (d: number, fim: number, width: number, color: number) =>
          g.moveTo(centro+d*Math.cos(a),h+d*Math.sin(a)).lineTo(centro+fim*Math.cos(a),h+fim*Math.sin(a)).stroke({width,color,alpha});
        linha(-29,20,5,pedra);
        linha(-31,23,2,cor);
        linha(9,14,8,ouro);
        const ponta = (d: number,s: number) => [centro+d*Math.cos(a)-s*Math.sin(a),h+d*Math.sin(a)+s*Math.cos(a)];
        g.poly([...ponta(14,0),...ponta(9,-7),...ponta(36,0),...ponta(9,7)]).fill({color:cor,alpha}).stroke({color:luz,width:1.4,alpha});
        linha(14,31,1.5,luz);
      }
    } else if (c.tipo === 'olho') {
      for (const m of c.marcas) {
        const alvo = estado.entidades.find(e => e.id === m.alvoId);
        if (!alvo || alvo.morto) continue;
        const p = projetar(alvo.x,alvo.y);
        gema(g,p.x-26,p.y-44,5,corDoEncanto(m.elemento),alpha);
      }
    } else if (c.tipo === 'golem') {
      golem(g,x,y,t,cor,meio,alpha);
    } else if (c.tipo === 'tornado') {
      tornado(g,x,y,t,cor,borda,alpha);
    } else if (c.tipo === 'prisma' || c.tipo === 'elo') {
      const n = c.tipo === 'prisma' ? c.restantes : 1;
      for (let i=0; i<n; i++) {
        const a = t*2+i*volta/n;
        const px = x+(c.tipo === 'elo' ? 0 : Math.cos(a)*26);
        const py = y-(c.tipo === 'elo' ? 60 : 29)+Math.sin(a)*7;
        gema(g,px,py,4.7,cor,alpha);
        g.moveTo(px-8,py).lineTo(px+8,py).stroke({width:2,color:ouro,alpha});
      }
    } else if (c.tipo === 'chuva') {
      const n = reduzido ? 8 : 18;
      for (let i=0; i<n; i++) {
        const r = Math.sqrt((i+.5)/n)*c.raio, a = i*2.4;
        const p = projetar(c.x+r*Math.cos(a),c.y+r*Math.sin(a));
        const u = (i*.61+t*1.55)%1, h = (.85-u)*64;
        if (h>0) g.moveTo(p.x+.16*h+2,p.y-h-12).lineTo(p.x+.16*h,p.y-h).stroke({color:i%4 ? cor : borda,width:2,alpha});
        else g.ellipse(p.x,p.y,-h,-h*.46).stroke({color:borda,width:1,alpha:alpha*(1-u)*6});
      }
    }
  }
}
