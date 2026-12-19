import type { Graphics } from 'pixi.js';
import { porteDaLanca, raioDoCerco, REUNIR_MS, voos, type Telecinese } from '../combat/telecinese';
import type { Celula } from '../core/comandos';
import { msDe } from '../core/tempo';
import { PALETA } from './vfx/grimorio/arte';

type Projetar = (x: number, y: number) => Celula;
const [violeta, brilho] = PALETA.psiquico;

function lasca(g: Graphics, x: number, y: number, s: number, a: number, indice: number): void {
  // Três faces de pedra irregulares, com luz na aresta e uma fissura da cor da magia.
  const n = Math.sin(indice * 42);
  const u = Math.cos(a) * s, v = Math.sin(a) * s;
  const ponto = (dx: number, dy: number) => [x + u * dx - v * dy, y + v * dx + u * dy];
  const topo = ponto(0.26 + n * 0.29, -0.83);
  const direita = ponto(0.94, -0.26 + n * 0.23);
  const base = ponto(0.56, 0.57 + n * 0.18);
  const pe = ponto(-0.48, 0.7);
  const esquerda = ponto(-0.92, -0.13);
  const canto = ponto(-0.57 - n * 0.14, -0.59);
  const veio = ponto(0.13 * n, 0.09);
  g.poly([...esquerda, ...canto, ...topo, ...direita, ...base, ...pe])
    .fill(0x554846).stroke({ color: violeta, width: 1.3 });
  g.poly([...esquerda, ...canto, ...topo, ...veio, ...pe]).fill(indice % 2 ? 0x876e5c : 0x997d65);
  g.poly([...canto, ...topo, ...direita, ...veio]).fill(0xc1a483);
  g.poly([...topo, ...veio, ...ponto(0.32, 0.41), ...ponto(0.26, 0.04)]).fill(brilho);
}

function lanca(g: Graphics, x: number, y: number, a: number, quantidade: number): void {
  const tamanho = porteDaLanca(quantidade);
  const l = 26 + 7 * tamanho, r = 3 + 1.3 * tamanho;
  const dx = Math.cos(a), dy = Math.sin(a);
  const ponto = (u: number, v: number) => [x + dx * u - dy * v, y + dy * u + dx * v];
  g.poly([...ponto(-l, -r * 0.42), ...ponto(l * 0.36, -r * 0.42), ...ponto(l * 0.19, -r),
    ...ponto(l, 0), ...ponto(l * 0.19, r), ...ponto(l * 0.36, r * 0.42), ...ponto(-l, r * 0.42)])
    .fill(0x776459).stroke({ color: violeta, width: 2 });
  g.poly([...ponto(l * 0.25, -r), ...ponto(l, 0), ...ponto(-l, 0)]).fill(brilho);
  g.poly([...ponto(l * 0.25, r), ...ponto(l, 0), ...ponto(l * 0.46, 0)]).fill(0xbda387);
}

export function desenharTelecinese(g: Graphics, t: Telecinese, tick: number, proj: Projetar, reduzido: boolean, emCamera?: (x: number, y: number) => boolean): void {
  const ms = msDe(tick - t.inicio);
  const cerco = t.id === 'telecinese_cerco';
  if (ms < REUNIR_MS) {
    let i = 0;
    const q = reduzido ? 1 : Math.min(1, ms / REUNIR_MS);
    const destino = cerco || t.id === 'telecinese_prensa' || t.id === 'telecinese_chuva' ? t.mira : t;
    for (const origem of t.origens) {
      for (let j = 0; j < origem.quantidade && i < 32; j++, i++) {
        const a = i * Math.PI * 2 / Math.min(32, t.quantidade);
        const r = cerco ? raioDoCerco(t.quantidade) : t.id === 'telecinese_redemoinho' ? 1.6 : 0.15;
        const fim = t.id === 'telecinese_puxao' ? origem : { x: destino.x + r * Math.cos(a), y: destino.y + r * Math.sin(a) };
        const x = origem.x + (fim.x - origem.x) * q, y = origem.y + (fim.y - origem.y) * q;
        if (emCamera && !emCamera(x, y)) continue;
        const p = proj(x, y);
        const altura = q * (cerco ? 4 : 27) + Math.sin(Math.PI * q) * (21 + i % 5 * 4);
        const de = proj(origem.x, origem.y);
        if (!reduzido) g.moveTo(de.x, de.y).lineTo(p.x, p.y - altura).stroke({ color: violeta, alpha: 0.35 * (1 - q), width: 1.4 });
        lasca(g, p.x, p.y - altura, 5 + i % 3, a + q * 2, i);
      }
    }
    return;
  }
  for (const [i, v] of voos(t, ms).entries()) {
    if (emCamera && !emCamera(v.x, v.y)) continue;
    const p = proj(v.x, v.y);
    const frente = proj(v.x + Math.cos(v.angulo), v.y + Math.sin(v.angulo));
    const a = Math.atan2(frente.y - p.y, frente.x - p.x);
    const y = p.y - 42 * v.altura;
    g.ellipse(p.x, p.y, 7, 3).fill({ color: 0x241e26, alpha: 0.38 });
    if (!reduzido) g.moveTo(p.x, y).lineTo(p.x - 18 * Math.cos(a), y - 18 * Math.sin(a))
      .stroke({ color: violeta, alpha: 0.52, width: 2.5 });
    if (t.id === 'telecinese_lanca') lanca(g, p.x, y, a, t.quantidade);
    else {
      const s = t.id === 'telecinese_trinca' ? 11 : t.id === 'telecinese_rajada' ? 5 : 7 + i % 3;
      const indice = t.id === 'telecinese_trinca' || t.id === 'telecinese_rajada' ? v.onda : i;
      lasca(g, p.x, y, s, a + indice * 1.7 + (reduzido ? 0 : ms * 0.004), indice);
    }
  }
}
