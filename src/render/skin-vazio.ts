// O Bebedor é um atlas em ambas as cenas. A skin mantém até a passada dos clipes Zombie da receita original.
import { Graphics } from 'pixi.js';
import { servoDoPosto } from '../combat/posto-dos-mortos';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { Marcador } from './marcador';

export const BEBEDOR = 'bebedor';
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

/** A tampa, em perspectiva, com duas cintas de ferro e um selo de ossos. Uma peça só por servo. */
function caixao(): Graphics {
  const g = new Graphics({ label: 'caixao' });
  g.ellipse(0, -1, 18, 5).fill({ color: 0x070411, alpha: .56 });
  g.poly([-10,-48, -4,-52, 9,-52, 16,-43, 11,-4, 6,0, -7,0]).fill(0x100c18).stroke({ color: 0x07040d, width: 2 });
  g.poly([6,-48, 9,-52, 16,-43, 11,-40]).fill(0x51435a);
  g.poly([-10,-48, 6,-48, 11,-40, 6,0, -7,0, -15,-40]).fill(0x30202b).stroke({ color: 0x947986, width: 1.2 });
  g.poly([-9,-45, 4,-45, 8,-39, 4,-3, -5,-3, -12,-39]).fill(0x140f1b).stroke({ color: 0x604650, width: 1 });
  for (const x of [-7, -2, 3]) g.moveTo(x,-44).lineTo(x * .6,-4).stroke({ color: 0x312333, width: 1 });
  for (const [y, w] of [[-39, 12.5], [-10, 7.5]] as const) {
    const l = -1.5 - w, r = w - 1.5;
    g.poly([l,y, r,y, r+5,y-3, r+5,y, r,y+3, l,y+3]).fill(0x504353);
    g.moveTo(l,y).lineTo(r,y).lineTo(r+5,y-3).stroke({ color: 0xb1967c, width: 1 });
    for (const x of [l+2,r-2]) g.circle(x,y+1.5,.85).fill(0xe7cca6);
  }
  g.poly([-2,-36, 3,-27, -1,-13, -7,-27]).fill(0x563868);
  g.moveTo(-2,-34).lineTo(-1,-16).moveTo(-8,-28).lineTo(4,-28).stroke({ color: 0xe1c8a6, width: 2 });
  g.poly([-1.7,-31, .6,-28, -1.7,-24, -4,-28]).fill(0xf1e6ff);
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
  const c = m.cinzas ??= { g: m.raiz.addChildAt(new Graphics({ label: 'cinzas' }), 1), ultima: p, ms, flocos: [] as Floco[] };
  const d = Math.hypot(p.x - c.ultima.x, p.y - c.ultima.y);
  if (d > 64 || ms - c.ms > 350) {
    c.ultima = p;
    c.ms = ms;
  } else if (d > 1 && ms - c.ms >= (reduzido ? 110 : 40)) {
    for (let i = 0; i < (reduzido ? 1 : 3); i++) {
      const fase = ms * .047 + i * 2.4;
      c.flocos.push({ x: c.ultima.x + 8 * Math.sin(fase), y: c.ultima.y - 21 + 16 * Math.cos(fase * 3), inicio: ms, fase });
    }
    c.ultima = p;
    c.ms = ms;
  }
  if (!c.flocos.length) return;
  const g = c.g.clear();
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
