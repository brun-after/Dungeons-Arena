// Efeitos do Vazio. O corpo e a postura são montados em vivos/vazio.
import { Graphics } from 'pixi.js';
import { servoDoPosto } from '../combat/posto-dos-mortos';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { Marcador } from './marcador';

export const VAZIO = 'necromante-vazio';
export function usaVazio(modelo: string, skin?: string | null): boolean {
  if (modelo !== 'necromante') return false;
  if (skin) return skin === VAZIO;
  return import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).get('skin') === VAZIO;
}

export function noCaixao(e: Entidade, estado: EstadoJogo): boolean {
  if (!e.invocacao?.posto || e.bonecoAte) return false;
  const dono = buscarEntidade(estado, e.invocacao.donoId);
  return !!dono && servoDoPosto(e, dono) && usaVazio(dono.classeId ?? dono.bolsa?.classeId ?? '', dono.aparencia?.skin);
}

/** Tampa chanfrada, madeira queimada e ferro. O losango vazado repete o fecho da mortalha. */
function caixao(): Graphics {
  const g = new Graphics({ label: 'caixao' });
  const ouro = 0xba9775, ferro = 0x534652, breu = 0x090810;
  for (let i=1;i<=4;i++) g.ellipse(0,-1,9+2.7*i,2+i).fill({color:breu,alpha:.27});
  const linha = (p:number[], color:number, width=.45) => g.poly(p,false).stroke({color,width});
  const tampa = (x:number, y:number) => [
    -9+x,-49+y, 5-x,-49+y, 12-x,-39, 5-x*.72,-y, -8+x*.72,-y, -16+x,-39,
  ];
  // Profundidade e chanfros nas quinas.
  g.poly([-16,-39,-9,-49,-4,-53,10,-53,17,-43,10,-4,5,0,-8,0]).fill(breu).stroke({color:breu,width:1.5});
  g.poly([-9,-49,-4,-53,10,-53,5,-49]).fill(0x75616a);
  g.poly([5,-49,10,-53,17,-43,12,-39]).fill(0x433846);
  g.poly([12,-39,17,-43,10,-4,5,0]).fill(0x211922);
  linha([14,-40.5,7,-1.5],0x100d18,1.2);
  g.poly(tampa(0,0)).fill(0x332533).stroke({color:ouro,width:.75});
  g.poly(tampa(1,1)).fill(0x49303a).stroke({color:breu,width:.85});
  g.poly(tampa(2.5,2.5)).fill(0x1c121e).stroke({color:0xa77e60,width:.55});
  g.poly(tampa(3.4,3.4)).fill(0x301e27).stroke({color:breu,width:1});
  for (let i=-2;i<=2;i++) {
    const x=-2+i*2.95;
    linha([x,-43,x+i*.63,-38,x-i*1.16,-4],breu,.7);
    for (let j=0;j<3;j++) {
      const y=-36+j*10+Math.sin(i+j);
      const a=x+i*(.63-(y+38)*.052)+.78;
      linha([a,y,a+.2-i*.19,y+3,a-.12-i*.36,y+7],0x674236,.22);
    }
  }
  for (const [y,l,r] of [[-39,-16,12],[-9,-10,6.6]] as const) {
    g.poly([l,y,r,y,r+5,y-4,r+5,y-.5,r,y+3.5,l+.6,y+3.5]).fill(breu);
    g.poly([l,y,r,y,r-.4,y+2.6,l+.4,y+2.6]).fill(ferro);
    g.poly([r,y,r+5,y-4,r+5,y-1.4,r-.4,y+2.6]).fill(0x312933);
    linha([l,y,r,y,r+5,y-4],ouro,.66);
    linha([l+.4,y+2.4,r-.3,y+2.4],0x86706c);
    for (const x of [l+1.7,l+4.5,r-4.5,r-1.7]) {
      g.circle(x,y+1.27,.8).fill(breu).circle(x-.2,y+1,.48).fill(0xe0bf94);
    }
  }
  for (const y of [-45,-12]) {
    const d=y===-45?-1:1;
    g.poly([-5,y,-2,y+d*3,1,y,-2,y-d*2]).fill(ferro).stroke({color:ouro,width:.43});
    g.circle(-2,y,.9).fill(breu);
  }
  // Reliquário afilado com duas hastes separadas e um fundo sem reflexo.
  g.poly([-2,-38,0,-30,7,-29,2,-26,-2,-11,-6,-26,-11,-29,-4,-30]).fill(breu);
  g.poly([-2,-38,0,-30,6,-29,1,-27,-2,-12,-5,-27,-10,-29,-4,-30]).fill(ouro);
  g.poly([-2,-37,-2,-14,1,-27,5,-29,-.5,-29]).fill(0x765256);
  g.poly([-2,-34,2,-28,-2,-19,-6,-28]).fill(0x54415b).stroke({color:0xe5cb9f,width:.65});
  g.poly([-2,-32,.5,-28,-2,-22,-4.5,-28]).fill(0x06030b).stroke({color:0x9d81bc,width:.55});
  return g;
}

export function mostrarCaixao(m: Marcador, ativo: boolean): boolean {
  if (m.caixao) m.caixao.visible = ativo;
  if (!ativo) return false;
  m.caixao ??= m.corpo.addChild(caixao());
  m.silhueta.visible = m.seta.visible = false;
  if (m.figura3d) m.figura3d.raiz.visible = false;
  if (m.vivo) m.vivo.visible = false;
  m.arco?.clear();
  m.dono3d = null;
  m.topo = -54;
  return true;
}

type Ponto = { x: number; y: number };
type Floco = Ponto & { inicio: number; fase: number };
export interface Cinzas {
  g: Graphics;
  ultima: Ponto;
  ms: number;
  flocos: Floco[];
  trevas: Floco[];
}

/** Um recorte descontínuo da nuca aos ombros, que se solta por poucos pixels.
 * Vive menos que a cinza e acompanha a direção do passo em que nasceu. */
function soltarTrevas(c: Cinzas, p: Ponto, d: number, ms: number, reduzido: boolean): void {
  const dx = (p.x-c.ultima.x)/d, dy = (p.y-c.ultima.y)/d;
  const atraso = Math.min(6,d);
  for (let i=0;i<(reduzido ? 2 : 3);i++) {
    const fase = ms*.037 + i*2.17;
    const altura = 51+8*Math.sin(fase)+3*Math.cos(2.67*fase);
    const borda = 6+2.2*Math.cos(fase*1.61);
    const r = borda+atraso*.65;
    c.trevas.push({ x:p.x-dx*r, y:p.y-dy*r-altura, inicio:ms, fase });
  }
}

/** Posições no mundo projetado, relativas à raiz apenas ao pintar. A câmera não arrasta as cinzas. */
export function cinzasDoPasso(m: Pick<Marcador, 'raiz' | 'cinzas'>, ativo: boolean, p: Ponto, ms: number, reduzido: boolean): void {
  if (!ativo || !m.raiz.visible || m.raiz.alpha <= 0) {
    if (m.cinzas) {
      m.cinzas.g.destroy();
      delete m.cinzas;
    }
    return;
  }
  const c: Cinzas = m.cinzas ??= {
    g: m.raiz.addChildAt(new Graphics({ label: 'cinzas' }), 1), ultima:p, ms, flocos:[], trevas:[],
  };
  const d = Math.hypot(p.x - c.ultima.x, p.y - c.ultima.y);
  if (d > 64 || ms - c.ms > 350) {
    c.trevas.length = 0;
    c.ultima = p;
    c.ms = ms;
  } else if (d > 1 && ms - c.ms >= (reduzido ? 110 : 40)) {
    soltarTrevas(c,p,d,ms,reduzido);
    for (let i = 0; i < (reduzido ? 1 : 3); i++) {
      const fase = ms * .047 + i * 2.4;
      c.flocos.push({ x: c.ultima.x + 8 * Math.sin(fase), y: c.ultima.y - 21 + 16 * Math.cos(fase * 3), inicio: ms, fase });
    }
    c.ultima = p;
    c.ms = ms;
  }
  if (!c.flocos.length && !c.trevas.length) return;
  const g = c.g.clear();
  while (c.trevas[0] && ms-c.trevas[0].inicio >= 165) c.trevas.shift();
  for (const f of c.trevas) {
    const t = (ms-f.inicio)/165;
    const x = f.x-p.x+1.4*t*Math.cos(f.fase);
    const y = f.y-p.y-3*t;
    const lado = 1+Math.round((1-t)*(.9+.43*Math.sin(f.fase)));
    g.rect(Math.round(x),Math.round(y),lado,lado).fill({color:0x0a0716,alpha:.93*(1-t*t)});
  }
  while (c.flocos[0] && ms - c.flocos[0].inicio >= 760) c.flocos.shift();
  for (const f of c.flocos) {
    const t = (ms - f.inicio) / 760;
    const x = f.x - p.x + 11 * t * Math.cos(f.fase + t * 2);
    const y = f.y - p.y - 17 * t + 30 * t * t;
    const r = (1 - t) * (1.7 + .65 * Math.sin(f.fase));
    const a = Math.sin(f.fase + 6 * t) * r;
    g.poly([x-a,y-r, x+r,y, x+a,y+r, x-r*.65,y]).fill({ color: 0x030105, alpha: 1 - t*t });
  }
}
