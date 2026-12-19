// O lobo do Pergaminho do entregador (06/12/2026, D-217), feito à mão: um lobo de pelo amarelo com uma mochila de
// couro nas costas. A cena conta a entrega em três tempos, pelo tick em que ele chegou (`abertoTick`) e o tick em que
// some (`valor`): surge numa poeirinha ao lado do dono, senta abanando o rabo com a mochila cheia e sai trotando
// para longe, sumindo no caminho. Só o dono vê (o servidor nem manda aos outros).

import type { Graphics } from 'pixi.js';
import type { ObjetoNoMundo } from '../core/estado';
import { msDe } from '../core/tempo';

const PELO = 0xe8b62e;
const PELO_CLARO = 0xf6d779;
const PELO_ESCURO = 0x9a6c12;
const COURO = 0x7a4b26;
const COURO_ESCURO = 0x4e2e14;
const FIVELA = 0xd9c27a;

const CHEGA_MS = 600;
const SENTADO_MS = 1300;

/** Desenha o lobo com os pés em (cx, cy); `tick` é o da cena, `tMs` o relógio (o passo e o rabo). */
export function desenharLoboEntregador(g: Graphics, o: ObjetoNoMundo, cx: number, cy: number, tick: number, tMs: number): void {
  const total = Math.max(1, msDe(o.valor - o.abertoTick));
  const t = Math.max(0, msDe(tick - o.abertoTick));
  if (o.itemId === 'mensageiro_banco') {
    const u = Math.min(1, t / total);
    const portal = Math.max(0, Math.min(1, u / 0.12, (1 - u) / 0.14));
    if (portal > 0) {
      g.ellipse(cx + 62, cy - 34, 12 * portal, 23 * portal).fill(0x34224e).stroke({ color: 0xae88ff, width: 3 * portal });
      g.ellipse(cx + 62, cy - 34, 8 * portal, 19 * portal).stroke({ color: 0x73daff, width: portal });
    }
    if (u < 0.12 || u >= 0.87) return;
    const distancia = Math.max(0, 1 - (u - 0.12) / 0.35, (u - 0.62) / 0.25);
    const x = cx + 8 + 54 * distancia, y = cy - 13 * distancia;
    const passo = (u < 0.47 || u > 0.62) ? Math.sin(tMs / (u > 0.62 ? 52 : 90)) : 0;
    const tronco = y - 14 - Math.abs(passo) * 2;
    g.moveTo(x - 3, tronco).lineTo(x - 4 + passo * 6, y).moveTo(x + 3, tronco).lineTo(x + 4 - passo * 6, y).stroke({ width: 4, color: 0x433546 });
    g.roundRect(x - 6, tronco - 14, 12, 17, 4).fill(0x428b89);
    g.circle(x, tronco - 19, 6).fill(0xdaaa83);
    g.roundRect(x - 16, tronco - 20, 16, 23, 5).fill(COURO).stroke({ width: 2, color: COURO_ESCURO });
    g.roundRect(x - 18, tronco - 24, 20, 7, 3).fill(0xc4a375);
    g.rect(x - 10, tronco - 14, 4, 5).fill(FIVELA);
    return;
  }
  const correndo = t > SENTADO_MS;
  const corrida = correndo ? t - SENTADO_MS : 0;
  // Sai para o alto e à direita (para longe da câmera), cada vez mais rápido.
  const dx = 18 + corrida * 0.05 + corrida * corrida * 0.00003;
  const dy = -dx * 0.45 + 18 * 0.45;
  const chega = Math.min(1, t / CHEGA_MS);
  const some = Math.min(1, Math.max(0, (total - t) / 700));
  const alfa = Math.min(chega, some);
  if (alfa <= 0) return;
  const x = cx + dx, y = cy + dy;
  if (t < CHEGA_MS) poeira(g, cx + 18, cy, chega);
  g.ellipse(x, y, 15, 5).fill({ color: 0x000000, alpha: 0.28 * alfa });
  if (correndo) loboCorrendo(g, x, y, tMs, alfa);
  else loboSentado(g, x, y, tMs, alfa);
}

function poeira(g: Graphics, x: number, y: number, k: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const r = 6 + k * 12;
    g.circle(x + Math.cos(a) * r, y - 6 + Math.sin(a) * r * 0.4, 4 * (1 - k) + 1).fill({ color: 0xd8c9a0, alpha: 0.5 * (1 - k) });
  }
}

/** A mochila nas costas: o saco com a aba, a alça em volta do peito e a fivela. */
function mochila(g: Graphics, x: number, y: number, alfa: number): void {
  g.roundRect(x - 8, y - 9, 16, 12, 4).fill({ color: COURO, alpha: alfa }).stroke({ width: 1, color: COURO_ESCURO, alpha: alfa });
  g.roundRect(x - 8, y - 10, 16, 5, 2).fill({ color: COURO_ESCURO, alpha: alfa });
  g.rect(x - 1.5, y - 6, 3, 3).fill({ color: FIVELA, alpha: alfa });
  // Um rolo amarrado em cima (o que vai para o banco).
  g.roundRect(x - 6, y - 14, 12, 4, 2).fill({ color: 0xcdb48a, alpha: alfa }).stroke({ width: 0.8, color: COURO_ESCURO, alpha: alfa });
}

function cabeca(g: Graphics, x: number, y: number, alfa: number): void {
  g.circle(x, y, 6).fill({ color: PELO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.poly([x + 3, y - 2, x + 11, y + 1, x + 3, y + 4]).fill({ color: PELO_CLARO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.circle(x + 11, y + 1, 1.3).fill({ color: 0x2a1a0a, alpha: alfa });
  g.poly([x - 4, y - 4, x - 2, y - 11, x + 1, y - 5]).fill({ color: PELO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.poly([x, y - 5, x + 3, y - 11, x + 4, y - 4]).fill({ color: PELO_ESCURO, alpha: alfa });
  g.circle(x + 2.5, y - 1, 1.1).fill({ color: 0x1a0f05, alpha: alfa });
}

function loboSentado(g: Graphics, x: number, y: number, tMs: number, alfa: number): void {
  // O rabo abana atrás.
  const abano = Math.sin(tMs / 90) * 0.6;
  g.moveTo(x - 9, y - 6).quadraticCurveTo(x - 18, y - 10 + abano * 6, x - 16 + abano * 3, y - 18).stroke({ width: 4, color: PELO, alpha: alfa, cap: 'round' });
  // O corpo sentado: as ancas embaixo e o peito em pé.
  g.ellipse(x - 3, y - 6, 10, 7).fill({ color: PELO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.ellipse(x + 4, y - 13, 6, 9).fill({ color: PELO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.ellipse(x + 6, y - 11, 3, 6).fill({ color: PELO_CLARO, alpha: alfa });
  g.moveTo(x + 5, y - 5).lineTo(x + 5, y).moveTo(x + 9, y - 6).lineTo(x + 9, y).stroke({ width: 2.5, color: PELO_ESCURO, alpha: alfa, cap: 'round' });
  mochila(g, x - 3, y - 10, alfa);
  cabeca(g, x + 7, y - 24, alfa);
}

function loboCorrendo(g: Graphics, x: number, y: number, tMs: number, alfa: number): void {
  const passo = Math.sin(tMs / 70);
  const sobe = Math.abs(passo) * 2;
  const by = y - 10 - sobe;
  g.moveTo(x - 12, by - 1).quadraticCurveTo(x - 20, by - 3, x - 22, by - 8 + passo * 2).stroke({ width: 4, color: PELO, alpha: alfa, cap: 'round' });
  // As pernas em tesoura: as da frente e as de trás em fase oposta.
  const pernas: [number, number][] = [[-8, passo], [-5, -passo], [6, -passo], [9, passo]];
  for (const [px, f] of pernas) g.moveTo(x + px, by + 3).lineTo(x + px + f * 4, y).stroke({ width: 2.5, color: PELO_ESCURO, alpha: alfa, cap: 'round' });
  g.ellipse(x, by, 13, 6).fill({ color: PELO, alpha: alfa }).stroke({ width: 1, color: PELO_ESCURO, alpha: alfa });
  g.ellipse(x + 2, by + 2.5, 8, 2.5).fill({ color: PELO_CLARO, alpha: alfa });
  mochila(g, x - 2, by - 3, alfa);
  cabeca(g, x + 14, by - 6, alfa);
}
