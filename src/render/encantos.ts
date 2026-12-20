import type { Graphics } from 'pixi.js';
import type { Elemento } from '../combat/elementos';
import type { EstadoJogo } from '../core/estado';
import type { Celula } from '../core/comandos';
import elementos from '../data/elementos.json';
import { msDe } from '../core/tempo';

const cores = new Map(elementos.elementos.map(e => [e.id, Number.parseInt(e.cor.slice(1), 16)]));
export const corDoEncanto = (el: Elemento) => cores.get(el) ?? 0xc1fff0;

/** Projeta cada ponto da borda no terreno, inclusive em câmera isométrica. */
export function desenharEncantos(g: Graphics, estado: EstadoJogo, projetar: (x: number,y: number) => Celula, cena3d: boolean, reduzido: boolean, emCamera?: (x:number,y:number)=>boolean) {
  for (const c of estado.encantos ?? []) {
    if (emCamera && !emCamera(c.x,c.y)) continue;
    const cor = corDoEncanto(c.elemento);
    const t = reduzido ? .4 : msDe(estado.tick - c.inicio)/1000;
    const { x,y } = projetar(c.x,c.y);
    const alpha = Math.min(1, msDe(c.ateTick - estado.tick)/350);
    if (c.tipo === 'lanca') {
      let de = { x,y: y-30 };
      for (const id of c.fila) {
        const e = estado.entidades.find(v => v.id === id);
        if (!e) continue;
        const p = projetar(e.x,e.y);
        g.moveTo(de.x,de.y).lineTo(p.x,p.y).stroke({ width: 1.5, color: cor, alpha: .65 });
        g.ellipse(p.x,p.y,16,8).stroke({ width: 2, color: 0xffedaa });
        de = p;
      }
      if (!cena3d) {
        const h = y-36+3*Math.sin(t*5);
        g.poly([x-23,h+7,x+6,h-5,x+5,h-10,x+23,h-8,x+9,h+2,x+9,h-2]).fill(cor).stroke({width:1,color:0xffffff});
      }
      continue;
    }
    if (c.tipo === 'olho') for (const m of c.marcas) {
      const alvo = estado.entidades.find(e => e.id === m.alvoId);
      if (!alvo || alvo.morto) continue;
      const p = projetar(alvo.x,alvo.y);
      g.poly([p.x,p.y-53,p.x+5,p.y-46,p.x,p.y-39,p.x-5,p.y-46]).fill(corDoEncanto(m.elemento)).stroke({color:0xffffff,width:1.5});
    }
    const terreno = c.tipo === 'forja' || c.tipo === 'olho';
    const raio = c.tipo === 'onda' || c.tipo === 'explosao' ? c.raio*Math.min(1,t*2.5) : c.raio;
    const n = c.tipo === 'forja' ? 6 : 36;
    for (let i=0;i<=n;i++) {
      const a = Math.PI*2*i/n;
      const p = projetar(c.x+raio*Math.cos(a),c.y+raio*Math.sin(a));
      if (!i) g.moveTo(p.x,p.y);
      else g.lineTo(p.x,p.y);
    }
    g.closePath().fill({ color:cor,alpha:.045*alpha }).stroke({color:cor,width:terreno ? 2.2 : 1.3,alpha:alpha*(terreno ? .92 : .58)});
    if (terreno) for (let i=0; i<6; i++) {
      const a = i*Math.PI/3+(c.tipo === 'olho' ? t : 0);
      const p = projetar(c.x+raio*Math.cos(a),c.y+raio*Math.sin(a));
      g.circle(p.x,p.y,3.5).fill(0x141d2e).stroke({color:cor,width:1.5,alpha});
    }
    if (cena3d) continue;
    if (c.tipo === 'golem') {
      g.roundRect(x-11,y-30,22,21,5).fill(cor);
      g.roundRect(x-7,y-42,14,13,3).fill(0x353144).stroke({color:cor,width:2});
      g.moveTo(x-4,y-35).lineTo(x+4,y-35).stroke({color:0xffffff,width:2});
      for (const s of [-1,1]) {
        g.circle(x+s*16,y-22+3*Math.sin(t*4),6).fill(cor);
        g.circle(x+s*7,y-5,5).fill(cor);
      }
    } else if (c.tipo === 'tornado') {
      for (let i=1;i<=9;i++) g.ellipse(x+i*.6*Math.sin(t*6+i),y-i*6,5+2*i,4+i/2).stroke({color:cor,width:3,alpha:.78});
    } else if (c.tipo === 'prisma' || c.tipo === 'elo') {
      g.poly([x,y-57,x+8,y-48,x,y-39,x-8,y-48]).fill(cor).stroke({width:1,color:0xffffff});
    } else if (c.tipo === 'chuva') {
      for (let i=0;i<14;i++) {
        const p=projetar(c.x+Math.sin(i*7)*1.4,c.y+Math.cos(i*5)*1.4);
        const h=p.y-48*((i*.39+t*1.6)%1);
        g.moveTo(p.x,h).lineTo(p.x-2,h+10).stroke({color:cor,width:2});
      }
    }
  }
}
