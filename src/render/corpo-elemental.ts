// O corpo elemental segue o mesmo relógio do impacto, inclusive ao entrar no meio do avanço.
import { Graphics } from 'pixi.js';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { FaseAgendada } from '../core/estado';
import type { Marcador } from './sprites';
import type { Projecao } from './projecao';
import { corDoFenomeno } from './vfx/fenomeno-alquimico';

export function posicaoDaTravessia(voo: FaseAgendada, tick: number): { x: number; y: number } {
  const p = voo.pulso;
  const t = p ? Math.max(0, Math.min(1, (tick - p.inicio) / Math.max(1, p.chegada - p.inicio))) : 1;
  return { x: voo.x + ((voo.origemX ?? voo.x) - voo.x) * (1 - t), y: voo.y + ((voo.origemY ?? voo.y) - voo.y) * (1 - t) };
}

function silhuetaDaTravessia(g: Graphics, h: Habilidade): void {
  const f = h.fenomeno;
  g.clear();
  if (f?.sustento) {
    g.poly([-15, -12, 6, -9, 15, 0, 6, 9, -15, 12, -9, 0]).fill(0xffffff);
    g.arc(0, 0, 17, -1.25, 1.25).stroke({ color: 0xffffff, width: 2 });
  } else if (f?.efeito === 'roubo_de_vida') {
    g.ellipse(2, 0, 10, 7).fill(0xffffff);
    for (const lado of [-1, 1]) g.moveTo(0, lado * 3).quadraticCurveTo(-10, lado * 14, -24, lado * 4).stroke({ width: 3, color: 0xffffff });
  } else if (f?.figuras[0] === 'trilho' || f?.figuras[0] === 'asas') {
    for (const lado of [-1, 1]) g.poly([10, 0, -13, lado * 11, -22, lado * 10, -10, lado * 2]).fill(0xffffff);
    g.poly([-24, 0, 2, -3, 15, 0, 2, 3]).fill(0xffffff);
  } else {
    g.ellipse(-12, 0, 27, 8).fill({ color: 0xffffff, alpha: 0.2 });
    g.poly([-34, 0, 0, -6, 10, 0, 0, 6]).fill(0xffffff);
  }
}

export function desenharCorpoElemental(m: Marcador, voo: FaseAgendada | undefined, ctx: ContextoSimulacao, proj: Projecao, c: { x: number; y: number }, pt: { x: number; y: number }): void {
  if (voo?.pulso && m.raiz.visible) {
    const h = resolverHabilidade(ctx, voo.chave);
    if (h) {
      if (!m.materia) {
        m.materia = new Graphics();
        m.materia.blendMode = 'add';
        m.raiz.addChild(m.materia);
      }
      if (m.materia.label !== h.chave) {
        silhuetaDaTravessia(m.materia, h);
        m.materia.label = h.chave;
      }
      const dx = voo.x - (voo.origemX ?? voo.x), dy = voo.y - (voo.origemY ?? voo.y);
      const rumo = proj.projetar(c.x + dx, c.y + dy);
      m.materia.rotation = Math.atan2(rumo.y - pt.y, rumo.x - pt.x);
      m.materia.position.set(0, -10);
      m.materia.tint = corDoFenomeno(h);
      m.materia.visible = true;
      for (const corpo of [m.silhueta, m.seta, m.rig?.raiz, m.vivo, m.figura3d?.raiz]) if (corpo) corpo.visible = false;
    }
  } else if (m.materia) m.materia.visible = false;
}
