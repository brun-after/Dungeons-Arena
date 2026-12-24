// Marco 63 (23/12/2026, D-236): a tecnomagia na camada das entidades. Com o mundo em 3D, os construtos e a máquina de cada
// corpo são pedidos à cena (render/cena3d/artifice/); sem ela, entram as imagens deles, feitas dos mesmos modelos. O
// corpo do construto plantado e o da máquina vazia não têm personagem: a silhueta de reserva some.

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { PontaElemental } from '../progression/vinculo';
import type { Marcador } from './marcador';
import type { OpcoesEntidades } from './sprites';

/** Quem está dentro de uma máquina fica parado nela: quem anda são as pernas dela. */
export const naMaquina = (e: Entidade): boolean => !!e.tecno?.maquina && !e.invocacao;
const COR_FISICO = 0xd8dce4;

export class TecnomagiaDosCorpos {
  constructor(private readonly o: Pick<OpcoesEntidades, 'vivos' | 'corElemento' | 'idLocal'>) {}

  private readonly cor = (p: PontaElemental): number => (p === 'fisico' ? COR_FISICO : this.o.corElemento?.(p) ?? COR_FISICO);

  desenhar(m: Marcador, e: Entidade, ctx: ContextoSimulacao, p: { x: number; y: number }, alturaPx: number, tick: number, agoraMs: number): void {
    if (!e.tecno) return;
    const corpo = !!e.invocacao?.tecno;
    if (corpo) m.silhueta.visible = m.seta.visible = false;
    const topo = this.o.vivos?.tecnomagia?.(e, {
      x: p.x, y: p.y, angulo: m.angulo, escala: m.escalaAtlas, alturaPx, visivel: m.raiz.visible && m.raiz.alpha > 0.4, local: e.id === this.o.idLocal || e.invocacao?.donoId === this.o.idLocal, tick, agoraMs, ctx, cor: this.cor,
    });
    if (topo) m.topo = -topo;
  }
}
