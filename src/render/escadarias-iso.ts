// Marco 57 (28/11/2026, D-210): as escadarias no isométrico (world/escadaria.ts). O chão debaixo delas já sobe pelo
// relevo (a malha alisa os passos numa rampa); aqui os degraus aparecem de verdade: cada célula ganha o piso plano de
// pedra na altura do passo dela, o espelho (a face em pé) virado para quem olha quando o passo seguinte é mais baixo ao
// sul ou a leste, e a quina clara. As de degraus ganham o corrimão de ferro dos dois lados, com um balaústre a cada
// passo. A rampa da caverna fica só com a malha do relevo e umas pedras soltas na borda.
// Na camada das entidades, por célula (o `zIndex` do centro dela, um pouco antes): quem está num degrau fica na frente
// dele e atrás do degrau mais alto que está na frente.

import { Graphics, type Container } from 'pixi.js';
import { alturaDoPasso, celulasDaEscadaria, type Escadaria } from '../world/escadaria';
import type { Fase } from '../world/fase';
import { CELULA_PX } from './camera-calculo';
import { clarear, escurecer } from './modelos/svg';
import type { Projecao } from './projecao';
import { relevoDaFase } from './relevo-tela';
import { temPeca } from './descidas-iso';

const PEDRA = 0x80786c;
const FERRO = 0x2b2724;
const FERRUGEM = 0x7a4f33;
/** A altura do corrimão acima do piso (px). */
const CORRIMAO = 20;

function hash(x: number, y: number, s: number): number {
  let h = (x * 374_761_393 + y * 668_265_263 + s * 2_147_483_647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

export interface EscadariasIso {
  destruir: () => void;
}

/** As escadarias da fase na camada `camada` (as entidades), ou null sem escadarias ou sem relevo. */
export function criarEscadariasIso(camada: Container, fase: Fase, p: Projecao): EscadariasIso | null {
  const relevo = relevoDaFase(fase);
  // Só as escadarias sem peça de arte (render/descidas-iso.ts): o desenho simples fica de reserva.
  const simples = (fase.escadarias ?? []).filter((e) => !temPeca(e));
  if (!relevo || !simples.length) return null;
  const px = relevo.pxPorNivel;
  const tela = (cx: number, cy: number, nivel: number) => {
    const q = p.projetar(cx * CELULA_PX, cy * CELULA_PX);
    return { x: q.x, y: q.z - nivel * px };
  };
  const quad = (g: Graphics, pts: readonly { x: number; y: number }[]) => g.poly(pts.flatMap((q) => [q.x, q.y]));
  const feitos: Graphics[] = [];
  for (const e of simples) {
    const celulas = celulasDaEscadaria(e);
    const nivelEm = new Map(celulas.map((c) => [`${String(c.x)},${String(c.y)}`, alturaDoPasso(e, c.passo)]));
    const meia = Math.floor(e.largura / 2);
    for (const c of celulas) {
      const h = alturaDoPasso(e, c.passo);
      const g = new Graphics();
      const semente = c.x * 31 + c.y * 17;
      if (e.forma === 'degraus') degrau(g, c, h, nivelEm, tela, quad, semente);
      else pedras(g, c, h, meia, tela, semente);
      // O corrimão na borda de fora das de degraus.
      const [menos, mais] = e.bordas?.[c.passo] ?? [0, 0];
      if (e.forma === 'degraus' && meia > 0 && (c.lado === -meia - menos || c.lado === meia + mais)) corrimao(g, e, c, h, tela);
      g.zIndex = p.projetar((c.x + 0.5) * CELULA_PX, (c.y + 0.5) * CELULA_PX).z - 0.5;
      g.label = `escadaria-${e.papel}-${String(c.x)}-${String(c.y)}`;
      camada.addChild(g);
      feitos.push(g);
    }
  }
  return { destruir: () => { for (const g of feitos) g.destroy(); } };
}

type Tela = (cx: number, cy: number, nivel: number) => { x: number; y: number };
type Quad = (g: Graphics, pts: readonly { x: number; y: number }[]) => Graphics;

/** O piso plano do degrau, o espelho virado para quem olha e a quina clara. */
function degrau(g: Graphics, c: { x: number; y: number; passo: number }, h: number, nivelEm: ReadonlyMap<string, number>, tela: Tela, quad: Quad, semente: number): void {
  const tom = escurecer(clarear(PEDRA, (hash(semente, 1, 2) - 0.5) * 0.16), 0.05);
  const no = tela(c.x, c.y, h);
  const ne = tela(c.x + 1, c.y, h);
  const se = tela(c.x + 1, c.y + 1, h);
  const so = tela(c.x, c.y + 1, h);
  quad(g, [no, ne, se, so]).fill({ color: tom }).stroke({ width: 1, color: escurecer(tom, 0.35), alpha: 0.5 });
  // As faces em pé para o sul e para o leste, onde o vizinho (da escadaria) é mais baixo.
  const sul = nivelEm.get(`${String(c.x)},${String(c.y + 1)}`);
  const leste = nivelEm.get(`${String(c.x + 1)},${String(c.y)}`);
  if (sul !== undefined && sul < h) {
    quad(g, [so, se, tela(c.x + 1, c.y + 1, sul), tela(c.x, c.y + 1, sul)]).fill({ color: escurecer(tom, 0.32) });
    g.moveTo(so.x, so.y).lineTo(se.x, se.y).stroke({ width: 1.5, color: clarear(tom, 0.25), alpha: 0.8 });
  }
  if (leste !== undefined && leste < h) {
    quad(g, [ne, se, tela(c.x + 1, c.y + 1, leste), tela(c.x + 1, c.y, leste)]).fill({ color: escurecer(tom, 0.45) });
    g.moveTo(ne.x, ne.y).lineTo(se.x, se.y).stroke({ width: 1.5, color: clarear(tom, 0.2), alpha: 0.7 });
  }
  // A quina do degrau que desce para longe de quem olha: só a linha (o espelho fica escondido).
  const norte = nivelEm.get(`${String(c.x)},${String(c.y - 1)}`);
  const oeste = nivelEm.get(`${String(c.x - 1)},${String(c.y)}`);
  if (norte !== undefined && norte < h) g.moveTo(no.x, no.y).lineTo(ne.x, ne.y).stroke({ width: 1.5, color: clarear(tom, 0.28), alpha: 0.75 });
  if (oeste !== undefined && oeste < h) g.moveTo(no.x, no.y).lineTo(so.x, so.y).stroke({ width: 1.5, color: clarear(tom, 0.22), alpha: 0.7 });
  // O desgaste: uma ou duas rachas finas.
  if (hash(semente, 3, 4) < 0.35) {
    const a = tela(c.x + 0.2 + hash(semente, 5, 6) * 0.3, c.y + 0.3, h);
    const b = tela(c.x + 0.5 + hash(semente, 7, 8) * 0.3, c.y + 0.75, h);
    g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 1, color: escurecer(tom, 0.5), alpha: 0.45 });
  }
}

/** O corrimão de ferro na borda de fora: o balaústre no meio do passo e o trilho até o próximo. */
function corrimao(g: Graphics, e: Escadaria, c: { x: number; y: number; passo: number; lado: number }, h: number, tela: Tela): void {
  // A borda de fora fica do lado `lado` (perpendicular ao sentido).
  const px = -e.dy * Math.sign(c.lado);
  const py = e.dx * Math.sign(c.lado);
  const bx = c.x + 0.5 + px * 0.42;
  const by = c.y + 0.5 + py * 0.42;
  const pe = tela(bx, by, h);
  const topo = { x: pe.x, y: pe.y - CORRIMAO };
  g.moveTo(pe.x, pe.y).lineTo(topo.x, topo.y).stroke({ width: 2, color: FERRO });
  g.circle(topo.x, topo.y, 1.6).fill({ color: FERRUGEM });
  // O trilho até o balaústre do próximo passo (o último passo fecha no meio da célula).
  if (c.passo < e.comprimento - 1) {
    const h2 = alturaDoPasso(e, c.passo + 1);
    const pe2 = tela(bx + e.dx, by + e.dy, h2);
    g.moveTo(topo.x, topo.y).lineTo(pe2.x, pe2.y - CORRIMAO).stroke({ width: 2.2, color: FERRO });
    g.moveTo(topo.x, topo.y + 1).lineTo(pe2.x, pe2.y - CORRIMAO + 1).stroke({ width: 1, color: FERRUGEM, alpha: 0.5 });
    // O trilho de baixo.
    g.moveTo(pe.x, pe.y - CORRIMAO * 0.45).lineTo(pe2.x, pe2.y - CORRIMAO * 0.45).stroke({ width: 1.2, color: FERRO, alpha: 0.85 });
  }
}

/** A rampa da caverna: umas pedras soltas nas bordas, na altura do passo. */
function pedras(g: Graphics, c: { x: number; y: number; passo: number; lado: number }, h: number, meia: number, tela: Tela, semente: number): void {
  if (Math.abs(c.lado) < meia || hash(semente, 9, 1) < 0.4) return;
  const q = tela(c.x + 0.25 + hash(semente, 2, 3) * 0.5, c.y + 0.25 + hash(semente, 4, 5) * 0.5, h);
  const r = 2.5 + hash(semente, 6, 7) * 3;
  g.ellipse(q.x, q.y, r * 1.3, r * 0.8).fill({ color: 0x4a4540 }).stroke({ width: 1, color: 0x2a2724, alpha: 0.6 });
  g.ellipse(q.x - r * 0.3, q.y - r * 0.25, r * 0.5, r * 0.3).fill({ color: 0x6a645c, alpha: 0.8 });
}
