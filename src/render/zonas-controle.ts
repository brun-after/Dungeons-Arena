import { Graphics, type Container } from 'pixi.js';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { ANTECIPACAO, CICLO, desenhoZona, fantasma, TERRA, VENTO, VOO, type ZonaControle } from '../entities/criaturas/zona-formas';
import { descargas } from './descargas-zona';
import { fantasma2d } from './golem2d';
import { CELULA_PX as PX } from './camera-calculo';
import { centroNoChao, type Projecao } from './projecao';

const CORES: Record<string, number> = {
  ignarea: 0xff742d, hiemalia: 0x86ddff, fulguria: 0xf7dc6f, litia: 0xe2ae79, halonia: 0xffec9b,
  oniria: 0xd980fa, putrevia: 0xb2e356, umbralia: 0xb882f0, zefiria: 0x76eddb,
};
const VOLTA = 2 * Math.PI;
const SEG = ticksDe(1000);
const ponto = (p: Projecao, a: { x: number; y: number }) => centroNoChao(p, a.x, a.y);

function faixa(g: Graphics, proj: Projecao, pontos: { x: number; y: number }[], cor: number) {
  const pts = pontos.map(a => ponto(proj, a));
  for (const [width, alpha] of [[2 * PX, 0.48], [4, 0.85]] as const) {
    for (const [k, p] of pts.entries()) {
      if (k) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
    }
    g.stroke({ color: cor, alpha, width, cap: 'round', join: 'round' });
  }
}

/** Geometria fixa submetida uma vez por lançamento. As faixas usam as mesmas linhas da colisão. */
function gravar(g: Graphics, z: ZonaControle, proj: Projecao, cor: number) {
  const { x, y } = ponto(proj, z), raio = PX * z.raio;
  for (let i = 0; i < 72; i++) {
    const a = i * VOLTA / 72;
    const p = centroNoChao(proj, z.x + z.raio * Math.cos(a), z.y + z.raio * Math.sin(a));
    if (i) g.lineTo(p.x, p.y);
    else g.moveTo(p.x, p.y);
  }
  g.closePath().fill({ color: cor, alpha: 0.085 }).stroke({ color: cor, width: 4, alpha: 0.9 });
  g.circle(x, y, raio - 10).stroke({ color: cor, width: 1.5, alpha: 0.55 });
  for (let i = 0; i < 24; i++) {
    if ((z.dimensao === 'ignarea' || z.dimensao === 'fulguria' || z.dimensao === 'oniria') && i % 6) continue;
    const a = VOLTA * i / 24;
    const dx = Math.cos(a), dy = Math.sin(a);
    const u = x + (raio - 10) * dx, v = y + (raio - 10) * dy;
    g.poly([u + 9 * dx, v + 9 * dy, u - dy * 5, v + dx * 5, u - 14 * dx, v - 14 * dy, u + dy * 5, v - dx * 5])
      .fill({ color: i % 3 ? cor : 0xfff3cb, alpha: 0.93 });
  }
  const mapa = desenhoZona(z);
  if (z.dimensao === 'oniria') {
    for (const [i, pontos] of mapa.trilhas.entries()) faixa(g, proj, pontos, i ? 0x631488 : 0xd980fa);
  }
  if (z.dimensao === 'ignarea') for (const j of mapa.jatos) {
    const a = ponto(proj, j.a), b = ponto(proj, j.b);
    g.circle(a.x, a.y, 16).fill({ color: 0x23141c, alpha: .8 }).stroke({ color: 0xff832c, width: 3 });
    g.circle(b.x, b.y, 8).fill({ color: 0xff9447, alpha: .46 });
  }
  if (z.dimensao === 'fulguria') {
    for (const r of [3.5, 6.5]) g.circle(x, y, r * PX).stroke({ color: cor, width: 3, alpha: 0.7 });
  }
  // Desenhos próprios no chão, sem criar luzes, filtros ou sistemas de partículas.
  if (!['oniria', 'ignarea', 'fulguria'].includes(z.dimensao)) for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + z.semente, d = 1.9 + (i % 5) * 1.45;
    const p = centroNoChao(proj, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d);
    const u = p.x, v = p.y;
    if (z.dimensao === 'halonia') {
      g.rect(u - 6, v - 19, 12, 38).rect(u - 19, v - 6, 38, 12).fill({ color: cor, alpha: 0.48 });
    } else if (z.dimensao === 'hiemalia') {
      for (let k = 0; k < 3; k++) {
        const dx = Math.cos(a + k * Math.PI / 3) * 23, dy = Math.sin(a + k * Math.PI / 3) * 23;
        g.moveTo(u - dx, v - dy).lineTo(u + dx, v + dy);
      }
      g.stroke({ color: cor, alpha: 0.45, width: 3 });
    } else if (z.dimensao === 'putrevia') {
      g.circle(u, v, 16).circle(u + 19, v - 13, 6).circle(u - 15, v - 17, 4).fill({ color: 0x829927, alpha: 0.45 });
      g.beginPath().arc(u, v, 14, 3.5, 4.8).stroke({ color: cor, width: 3 });
    } else if (z.dimensao === 'umbralia') {
      g.beginPath().arc(u, v, 19, -0.5, 4.1).quadraticCurveTo(u - 5, v + 5, u + 16, v - 9).fill({ color: cor, alpha: 0.42 });
    } else if (z.dimensao === 'litia') {
      g.poly([u - 17, v, u - 3, v - 12, u + 16, v - 7, u + 11, v + 11, u - 8, v + 9]).stroke({ color: cor, alpha: 0.4, width: 2 });
    }
  }
}

function animar(g: Graphics, z: ZonaControle, t: number, proj: Projecao, cor: number, simples: boolean) {
  const { x, y } = ponto(proj, z);
  if (t < 0) {
    g.circle(x, y, z.raio * PX * Math.max(0, 1 + t / ANTECIPACAO)).stroke({ color: cor, width: 6, alpha: 0.85 });
    return;
  }
  switch (z.dimensao) {
    case 'ignarea':
      for (const j of desenhoZona(z).jatos) {
        const a = ponto(proj, j.a), b = ponto(proj, j.b);
        const fase = (t - j.atraso + CICLO) % CICLO;
        const f = fase / VOO;
        if (t >= j.atraso && f <= 1) {
          g.circle(b.x, b.y, PX * 1.4).fill({ color: cor, alpha: 0.12 + 0.32 * f }).stroke({ color: 0xffd269, width: 3 });
          for (let i = 3; i >= 0; i--) {
            const k = Math.max(0, f - i * 0.055), h = 4 * k * (1 - k) * PX * 1.8;
            const u = a.x + (b.x - a.x) * k, v = a.y + (b.y - a.y) * k;
            g.circle(u - h, v - h, 16 - i * 3).fill({ color: i ? 0xff5725 : 0xffdc6b, alpha: 1 - i * 0.18 });
          }
        } else if (fase > CICLO - SEG) {
          g.circle(a.x, a.y, PX * 1.1).stroke({ color: cor, width: 5, alpha: 1 - (CICLO - fase) / SEG });
        }
      }
      break;
    case 'hiemalia':
      for (const v of Object.values(z.gelo ?? {})) {
        const p = ponto(proj, v);
        const f = (z.inicio + t - v.desde) / SEG;
        g.circle(p.x, p.y, 27).stroke({ color: cor, width: 2 });
        if (f > 0) g.beginPath().arc(p.x, p.y, 29, -1.57, -1.57 + VOLTA * f).stroke({ color: 0xf6ffff, width: 5 });
        if (f < 0.28 && v.atingiu) {
          for (let k = -1; k <= 1; k++) {
            const h = (1 - f / 0.28) * (k ? 44 : 72), u = p.x + k * 19;
            g.poly([u - 13, p.y, u - h, p.y - h, u + 13, p.y]).fill({ color: cor, alpha: 0.82 }).stroke({ color: 0xf8ffff, width: 2 });
          }
        }
      }
      break;
    case 'oniria': {
      const iris = PX * (.49 + .095 * Math.cos(t * .047));
      g.circle(x, y, iris).fill({ color: 0xefafff, alpha: .68 });
      for (const [i, tr] of desenhoZona(z).trilhas.entries()) {
        const u = Math.floor(t / 3) % tr.length;
        const p = tr[i ? tr.length - 1 - u : u];
        if (!p) continue;
        const a = ponto(proj, p);
        g.circle(a.x, a.y, 9).fill({ color: i ? 0x2e0c44 : 0xf1b2ff, alpha: .86 });
      }
      break;
    }
    case 'fulguria': {
      const f = (t % CICLO) / CICLO;
      g.circle(x, y, 5 * PX).stroke({ color: cor, width: 3 * PX, alpha: t >= CICLO && f < .08 ? .24 : .035 + .16 * f ** 4 });
      descargas(z, t, simples, (a, b, largura, alfa) => {
        const p = ponto(proj, a), q = ponto(proj, b);
        const u = p.y - a.h * PX * .48, v = q.y - b.h * PX * .48;
        g.moveTo(p.x, u).lineTo(q.x, v).stroke({ color: cor, alpha: .28 * alfa, width: largura * PX * 3, cap: 'round' });
        g.moveTo(p.x, u).lineTo(q.x, v).stroke({ color: 0xffdf18, alpha: alfa, width: largura * PX, cap: 'round' });
      });
      break;
    }
    case 'umbralia':
      for (let i = 0; i < 3; i++) {
        const p = ponto(proj, fantasma(z, t, i)), u = p.x, v = p.y;
        g.circle(u, v, 1.5 * PX).fill({ color: cor, alpha: 0.13 }).stroke({ color: cor, width: 1.8 });
        fantasma2d(g, u, v, t / SEG + i);
      }
      break;
    case 'litia':
      if (t % TERRA < SEG) for (const q of desenhoZona(z, Math.floor(t / TERRA)).paredes) {
        const p = ponto(proj, q);
        g.rect(p.x - 22, p.y - 22, 44, 44).fill({ color: cor, alpha: 0.16 + (t % TERRA) / SEG * 0.4 })
          .stroke({ color: 0xffdb8c, width: 2 });
      }
      break;
    case 'zefiria':
      for (const v of desenhoZona(z, Math.floor(t / VENTO)).ventos) {
        const f = (t % VENTO - v.atraso) / ticksDe(2100);
        if (f < 0 || f > 1.09) continue;
        const a = ponto(proj, v.a), b = ponto(proj, v.b);
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: cor, width: 2 * PX, alpha: 0.08 + f * 0.2, cap: 'round' });
        for (let i = 0; i < 7; i++) {
          const k = (i + (f + 3 * f * f) % 1) / 7;
          const u = a.x + (b.x - a.x) * k, w = a.y + (b.y - a.y) * k;
          const dx = v.dx * 19, dy = v.dy * 19;
          g.moveTo(u - dx + dy, w - dy - dx).lineTo(u, w).lineTo(u - dx - dy, w - dy + dx)
            .stroke({ color: f > 0.78 ? 0xffffff : cor, width: 2 + f * 4, alpha: 0.9 });
        }
      }
      break;
  }
}

interface Camada { base: Graphics; pulso: Graphics; tick: number; visto: boolean }
export class ZonasVisuais {
  private readonly camadas = new Map<number, Camada>();
  constructor(private readonly chao: Container) {}
  desenhar(s: EstadoJogo, proj: Projecao, simples: boolean): void {
    if (!s.zonasControle && !this.camadas.size) return;
    for (const c of this.camadas.values()) c.visto = false;
    for (const z of s.zonasControle ?? []) {
      if (s.tick >= z.fim) continue;
      const cor = CORES[z.dimensao] ?? 0xffd491;
      let c = this.camadas.get(z.semente);
      if (!c) {
        const base = new Graphics(), pulso = new Graphics();
        base.cullable = pulso.cullable = true;
        this.chao.addChild(base, pulso);
        gravar(base, z, proj, cor);
        c = { base, pulso, tick: -100, visto: true };
        this.camadas.set(z.semente, c);
      }
      c.visto = true;
      if (s.tick >= c.tick && s.tick - c.tick < (simples ? 4 : 2)) continue;
      c.tick = s.tick;
      const t = s.tick - z.inicio;
      c.base.alpha = t < 0 ? 0.55 : Math.min(1, 0.4 + (z.fim - s.tick) / SEG);
      const g = c.pulso.clear();
      animar(g, z, t, proj, cor, simples);
      const dono = buscarEntidade(s, z.dono);
      if (dono) {
        const a = centroNoChao(proj, dono.px, dono.py);
        g.circle(a.x, a.y, 29).stroke({ color: cor, width: 4 });
        for (let i = 0; i < 3; i++) {
          const f = i * VOLTA / 3 + t * 0.026;
          g.beginPath().arc(a.x, a.y, 37, f, f + 0.98).stroke({ color: 0xffefc9, width: 3 });
        }
      }
    }
    for (const [id, c] of this.camadas) if (!c.visto) {
      c.base.destroy();
      c.pulso.destroy();
      this.camadas.delete(id);
    }
  }
  destruir(): void {
    for (const c of this.camadas.values()) { c.base.destroy(); c.pulso.destroy(); }
    this.camadas.clear();
  }
}
