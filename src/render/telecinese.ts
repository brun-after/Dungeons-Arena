import type { LoteDestrocos } from './lote-destrocos';
import type { Graphics } from 'pixi.js';
import { porteDaLanca, raioDoCerco, REUNIR_MS, voos, type Telecinese } from '../combat/telecinese';
import type { Celula } from '../core/comandos';
import { msDe } from '../core/tempo';
import { PALETA } from './vfx/grimorio/arte';

type Projetar = (x: number, y: number) => Celula;
const [violeta, brilho] = PALETA.psiquico;

function lasca(lote: LoteDestrocos, x: number, y: number, s: number, rot: number, i: number): void {
  if (lote.pincel) {
    lote.pincel.desenhar(i % 2 ? 'basalto' : 'rocha', x, y, { sx: s / 12, rot, cor: 0xc5ab96 });
  } else lote.usar('lasca', x, y, pedra, rot, s / 8);
}

function pedra(g: Graphics): void {
  g.poly([-7, -2, 1, -7, 8, -1, 4, 5, -5, 4]).fill(0x70594c).stroke({ color: violeta, width: 1.2 });
  g.poly([-7, -2, 1, -7, 8, -1, 0, 1]).fill(0xb99d81);
}

function lanca(g: Graphics): void {
  g.poly([-36, -2, 13, -2, 7, -5, 36, 0, 7, 5, 13, 2, -36, 2]).fill(0x776459).stroke({ color: violeta, width: 2 });
  g.poly([9, -5, 36, 0, -36, 0]).fill(brilho);
  g.poly([9, 5, 36, 0, 17, 0]).fill(0xbda387);
}

function sombra(g: Graphics): void {
  g.ellipse(0, 0, 7, 3).fill({ color: 0x241e26, alpha: 0.38 });
}

export function desenharTelecinese(lote: LoteDestrocos, t: Telecinese, tick: number, proj: Projetar, reduzido: boolean, emCamera?: (x: number, y: number) => boolean): void {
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
        if (!reduzido) lote.pincel?.esticar('feixe', de, { x: p.x, y: p.y - altura }, 5, { cor: violeta, alpha: 0.5 * (1 - q) });
        lasca(lote, p.x, p.y - altura, 5 + i % 3, a + q * 2, i);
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
    lote.usar('sombra', p.x, p.y, sombra);
    if (!reduzido) lote.pincel?.desenhar('feixe', p.x, y, { rot: a + Math.PI, ax: 0, sx: 0.72, sy: 0.27, cor: violeta, alpha: 0.68 });
    if (t.id === 'telecinese_lanca') {
      const tamanho = porteDaLanca(t.quantidade);
      lote.usar('lanca', p.x, y, lanca, a, (26 + 7 * tamanho) / 36, (3 + 1.3 * tamanho) / 5);
    } else {
      const s = t.id === 'telecinese_trinca' ? 11 : t.id === 'telecinese_rajada' ? 5 : 7 + i % 3;
      const indice = t.id === 'telecinese_trinca' || t.id === 'telecinese_rajada' ? v.onda : i;
      lasca(lote, p.x, y, s, a + indice * 1.7 + (reduzido ? 0 : ms * 0.004), indice);
    }
  }
}
