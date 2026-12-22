// 20/11/2026 (D-191): o corpo que anda de frente contra o relevo escala o muro ou desce a queda num pulo curto, em vez
// de travar (as regras em world/escalada.ts). Aqui sai o começo da travessia (a célula da frente, o ponto de chegada
// e a duração) e o andamento dela a cada tick. Puro e determinístico: o cliente (predição) e o servidor chegam igual.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { msDe, ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { invadeCelula } from './corpo';
import { duracaoDaSubidaMs, lentidaoDaQuedaPct, progressoDaEscalada, travessiaAPe } from './escalada';
import { passavel } from './fase';
import { podePisarNoRefugio } from './refugio';
import { seloImpedePasso } from '../mundo/selos';
import { alturaEm } from './relevo';
import { temTronco } from './troncos';

/** Limita o alcance ao longo do rumo. Quem só roça a encosta continua deslizando ao lado dela. */
const ALCANCE_BORDA = 1.5;

/** O corpo cabe em (x, y) para quem fica na altura `h0` (o relevo medido de lá). */
export type CabeNaAltura = (x: number, y: number, h0: number) => boolean;

// Na diagonal a lateral do corpo chega à face antes da ponta. Dentre as células
// que barraram o passo, escolhe a primeira que o centro cruzaria mantendo o rumo.
// Uma quina tangenciada fica de fora.
function bordaNoRumo(e: Entidade, sx: number, sy: number, raio: number, ctx: ContextoSimulacao) {
  const { fase } = ctx;
  const origem = { x: e.px, y: e.py };
  const x = e.px + sx, y = e.py + sy;
  const h0 = alturaEm(fase, e.px, e.py);
  const s = Math.hypot(sx, sy);
  if (s < 1e-9) return null;
  const ux = sx / s, uy = sy / s;
  let borda = null;
  for (let j = Math.round(y - raio); j <= Math.round(y + raio); j++) {
    for (let i = Math.round(x - raio); i <= Math.round(x + raio); i++) {
      if (!invadeCelula(x, y, raio, i, j, origem)) continue;
      const h1 = alturaEm(fase, i, j);
      const tipo = travessiaAPe(ctx.balance.relevo, h1 - h0);
      if (tipo === 'andar' || !passavel(fase, i, j) || temTronco(fase, i, j)) continue;
      // Entrada exata no quadrado. Um eixo parado precisa estar dentro da faixa.
      if ((!ux && Math.round(e.px) !== i) || (!uy && Math.round(e.py) !== j)) continue;
      const tx = ux ? (i - .5 * Math.sign(ux) - e.px) / ux : 0;
      const ty = uy ? (j - .5 * Math.sign(uy) - e.py) / uy : 0;
      const t = Math.max(0, tx, ty);
      if (t > ALCANCE_BORDA || (borda && t >= borda.t)) continue;
      const bx = e.px + ux * t, by = e.py + uy * t;
      if (Math.abs(bx - i) > .5 + 1e-9 || Math.abs(by - j) > .5 + 1e-9) continue;
      borda = { ci: i, cj: j, tipo, t, ux, uy, h0, h1 };
    }
  }
  return borda;
}

/**
 * O passo (sx, sy) não coube: se a frente do corpo toca uma célula de chão que se escala ou se desce num pulo, começa a
 * travessia até um pouco dentro dela. Devolve se começou.
 */
export function iniciarTravessia(e: Entidade, sx: number, sy: number, estado: EstadoJogo, ctx: ContextoSimulacao, raio: number, velocidade: number, cabe: CabeNaAltura): boolean {
  if (!ctx.fase.alturas) return false;
  const borda = bordaNoRumo(e, sx, sy, raio, ctx);
  if (!borda?.tipo) return false;
  const { ci, cj, tipo, t, ux, uy, h0, h1 } = borda;
  const regras = ctx.balance.relevo;
  // A folga é perpendicular à face. Aplicada ao longo da diagonal, encolhia
  // abaixo do raio e mandava o corpo de volta ao centro, às vezes para trás.
  const entrada = regras.escalada.entradaNaCelula;
  const pouso = (de: number, u: number, celula: number) => {
    if (Math.round(de) !== celula) return celula - Math.sign(u) * (.5 - entrada);
    const alvo = de + u * (t + entrada);
    return Math.round(alvo) === celula ? alvo : de;
  };
  let px = pouso(e.px, ux, ci);
  let py = pouso(e.py, uy, cj);
  if (!cabe(px, py, h1)) {
    if (!cabe(ci, cj, h1)) return false;
    px = ci;
    py = cj;
  }
  const niveis = Math.abs(h1 - h0);
  let ms: number;
  if (tipo === 'subir') ms = duracaoDaSubidaMs(regras.escalada, niveis, e.atributos);
  else {
    // O pulo curto: o caminho no ar mais lento que o passo, pela altura.
    const dist = Math.hypot(px - e.px, py - e.py);
    ms = (1000 * dist) / Math.max(0.1, velocidade * (1 - lentidaoDaQuedaPct(regras, niveis) / 100));
  }
  e.escalada = { tipo, deX: e.px, deY: e.py, paraX: px, paraY: py, desdeTick: estado.tick, ateTick: estado.tick + Math.max(1, ticksDe(ms)), niveis };
  return true;
}

/**
 * O tick da travessia: o corpo segue do começo ao fim (a subida devagar no início, o pulo reto). No fim, o pulo cobra
 * o impacto (a lentidão da queda por `impactoMs`). Devolve se acabou.
 */
export function andarNaTravessia(e: Entidade, estado: EstadoJogo, ctx: ContextoSimulacao): boolean {
  const s = e.escalada;
  if (!s) return true;
  // O tick que acaba de passar conta (o integrador roda antes de o relógio avançar).
  const p = progressoDaEscalada(s, estado.tick + 1);
  // A subida: as mãos acham a borda e o corpo se ergue (devagar no começo, mais rápido no fim).
  const u = s.tipo === 'subir' ? p * p : p;
  const x = s.deX + (s.paraX - s.deX) * u, y = s.deY + (s.paraY - s.deY) * u;
  if (!podePisarNoRefugio(estado, ctx, e, x, y) || (ctx.modo.acampamento && seloImpedePasso(estado, e, x, y))) {
    e.escalada = null;
    return true;
  }
  e.px = x;
  e.py = y;
  if (p < 1) return false;
  e.px = s.paraX;
  e.py = s.paraY;
  e.escalada = null;
  if (s.tipo === 'descer') {
    const regras = ctx.balance.relevo;
    const pct = lentidaoDaQuedaPct(regras, s.niveis);
    const ate = estado.tick + ticksDe(regras.escalada.impactoMs);
    const vale = (e.recuoAteTick ?? 0) > estado.tick;
    e.recuoPct = Math.max(pct, vale ? (e.recuoPct ?? 0) : 0);
    e.recuoAteTick = Math.max(ate, vale ? (e.recuoAteTick ?? 0) : 0);
  }
  return true;
}

/** Quanto falta da travessia (ms), para a tela e os testes. */
export const faltaDaTravessiaMs = (s: { ateTick: number }, tick: number): number => msDe(Math.max(0, s.ateTick - tick));
