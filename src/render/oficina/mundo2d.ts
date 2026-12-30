import { Graphics, type Container } from 'pixi.js';
import type { EstadoJogo } from '../../core/estado';
import { msDe } from '../../core/tempo';
import type { Oficio } from '../../progression/bancadas';
import { centroDaCelula, type Projecao } from '../projecao';
import { alfaDoDesfeito, DESCONEXAO_MS, graoDesfeito } from '../movimento/desconexao';

function pintar(g: Graphics, oficio: Oficio) {
  for (const x of [-21,16]) {
    g.rect(x,-23,5,23).fill(0x693528);
    g.rect(x,-5,5,3).fill(0xc9974e);
  }
  g.roundRect(-25,-30,50,16,2).fill(0x693528);
  g.roundRect(-25,-33,50,15,2).fill(0xb57043).stroke({color:0x482e29,width:1});
  if (oficio === 'Magias') {
    g.rect(-19,-32,38,13).fill(0xffda95);
    g.ellipse(0,-25,9,5).stroke({color:0x914036,width:1});
    for (const x of [-7,0,7]) g.circle(x,x ? -23 : -30,2).fill(0x6c3a71);
  } else if (oficio === 'Poções') {
    for (const [x,c] of [[-14,0xefac49],[0,0x34f3bf],[13,0xde52b7]] as const) {
      g.rect(x-2,-40,4,10).fill(0xbfe3db);
      g.circle(x,-29,6).fill(c).stroke({color:0xffebcf,width:1});
      g.rect(x-3,-41,6,3).fill(0x96602c);
    }
  } else {
    g.rect(-11,-31,22,7).fill(0x333048);
    g.rect(-16,-36,32,6).fill(0x848799);
    g.rect(-9,-37,21,2).fill(0xff8b26);
  }
}

export class Mesas2d {
  private mesas = new Map<string, { mesa: Graphics; efeito: Graphics; inicio: number; visto: number }>();
  constructor(private camada: Container) {}

  quadro(s: EstadoJogo, proj: Projecao, agora: number, reduzido: boolean) {
    for (const j of s.entidades) {
      if (!j.bancadas) continue;
      for (const b of j.bancadas) {
        const id = j.id + '/' + b.oficio;
        const c = centroDaCelula(b.x+.32,b.y+.32);
        const p = proj.projetar(c.x,c.y);
        let m = this.mesas.get(id);
        if (!m) {
          m = { mesa:new Graphics(), efeito:new Graphics(), inicio:agora, visto:agora };
          this.mesas.set(id,m);
          pintar(m.mesa,b.oficio);
          this.camada.addChild(m.efeito,m.mesa);
        }
        m.visto = agora;
        const { mesa, efeito } = m;
        efeito.clear();
        const t = b.interrompida === undefined ? 0 : Math.min(1, msDe(s.tick-b.interrompida)/DESCONEXAO_MS);
        const u = reduzido || t ? 1 : Math.min(1,(agora-m.inicio)/1150);
        mesa.alpha = alfaDoDesfeito(t);
        mesa.scale.set(Math.min(1,Math.max(0,(u-.17)*1.4)));
        efeito.position.set(p.x,p.y);
        mesa.position.set(p.x,p.y);
        mesa.zIndex = p.z;
        efeito.zIndex = p.z + (t ? 1 : -1);
        if (u < 1) efeito.ellipse(0,0,33,14).fill({color:0x3249ae,alpha:1-u}).stroke({color:0x6ffff4,width:2,alpha:1-u});
        if (t) {
          const solto = { dx:0,dy:0,alto:0,tamanho:0 };
          for (let i=0; i<(reduzido ? 14 : 44); i++) {
            const g = graoDesfeito(i,t,reduzido,solto);
            if (g.tamanho > .02) efeito.circle(44*g.dx,18*g.dy-40*g.alto,2.4*g.tamanho).fill(i%4 ? 0xffbd58 : 0xfff4c9);
          }
        }
      }
    }
    for (const [id,m] of this.mesas) if (m.visto !== agora) {
      m.mesa.destroy();
      m.efeito.destroy();
      this.mesas.delete(id);
    }
  }
}
