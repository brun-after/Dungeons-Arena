import type { Graphics } from 'pixi.js';
import { SELOS, type ElementoDeSelo, type Selo } from '../mundo/selos';
import { raioDoPortao } from '../world/guardas';
import type { Refugio } from '../world/refugio';
import { CELULA_PX } from './camera-calculo';
import { centroNoChao, type Projecao } from './projecao';

export const luzDoSelo: Record<ElementoDeSelo, number> = {
  fogo: 0xff853c, gelo: 0x98efff, raio: 0xefd16a, terra: 0xdfac64, sagrado: 0xffed96,
  trevas: 0x9161e0, veneno: 0x83df70, psiquico: 0xf88ae4, vento: 0x87efcc,
};

export function auraRunica(g: Graphics, x: number, y: number, raio: number, selo: Selo | undefined,
  impacto: number, tempo: number, iso: boolean): void {
  const elemento = selo && SELOS[selo].elemento;
  const cor = elemento ? luzDoSelo[elemento] : 0xaddcff;
  const r = raio * CELULA_PX;
  const pulso = 0.5 + 0.5 * Math.sin(tempo / 640);
  g.circle(x, y, r).fill({ color: cor, alpha: 0.035 + impacto * 0.08 });
  for (const [largura, alpha] of [[15, 0.06], [8, 0.12], [2, 0.72]] as const) {
    g.circle(x, y, r).stroke({ width: largura, color: cor, alpha: alpha * (0.8 + pulso * 0.2) });
  }
  for (let i = 0; i < 16; i++) {
    const angulo = i * Math.PI / 8;
    const px = x + Math.cos(angulo) * r, py = y + Math.sin(angulo) * r;
    const h = (7 + 4 * Math.sin(tempo / 370 + i) + impacto * 22) * (raio > 1 ? 1 : 0.7);
    const dx = iso ? -h : 0, dy = -h;
    g.poly([px - 5, py + 1, px + dx - 1, py + dy * 2, px + 5, py + 1]).fill({ color: cor, alpha: 0.12 + impacto * 0.21 });
    g.moveTo(px - 3, py).lineTo(px + dx * 0.5, py + dy * 0.5 - 3).lineTo(px + 3, py).lineTo(px, py + 3).closePath()
      .stroke({ width: 1.6, color: cor, alpha: 0.9 });
    if (i % 2 === 0) g.moveTo(px, py).lineTo(px + dx, py + dy).stroke({ width: 1.4, color: 0xf1ffff, alpha: 0.65 });
  }
}

export function portaoDaVila(g: Graphics, vila: Refugio, dx: number, dy: number, proj: Projecao | undefined,
  visivel: (x: number, y: number) => boolean): void {
  const r = raioDoPortao(vila.raio - 0.5, dx, dy);
  const { x, y } = centroNoChao(proj, vila.x + dx * r, vila.y + dy * r);
  if (!visivel(x, y)) return;
  const sx = dy * CELULA_PX * 1.5, sy = dx * CELULA_PX * 1.5;
  const hx = proj?.visao === 'iso' ? -29 : dx * 8, hy = proj?.visao === 'iso' ? -29 : dy * 8;
  const canto = (k: number, h: number) => ({ x: x + k * sx + h * hx, y: y + k * sy + h * hy });
  const trave = (k: number, h: number, j: number, z: number, largura: number, cor: number) => {
    const a = canto(k, h), b = canto(j, z);
    g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: cor, width: largura });
  };
  const a = canto(-1, 0), b = canto(1, 0), c = canto(1, 1), d = canto(-1, 1);
  g.poly([a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y]).fill(0x342d2b);
  for (let i = -5; i <= 5; i++) trave(i / 5, 0, i / 5, 1, 5, i % 2 ? 0x896142 : 0x6e4932);
  trave(-1, 0.22, 1, 0.22, 4, 0x82858a);
  trave(-1, 0.8, 1, 0.8, 4, 0x82858a);
  trave(0, 0, 0, 1, 3, 0x262124);
  for (const lado of [-1, 1]) trave(lado, 0, lado, 1.18, 8, 0xaca195);
}
