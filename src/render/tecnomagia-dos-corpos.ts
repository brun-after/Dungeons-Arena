// Marco 63 (23/12/2026, D-239): a tecnomagia na camada das entidades. Com o mundo em 3D, os construtos e a máquina de cada
// corpo são pedidos à cena (render/cena3d/artifice/), e a silhueta de reserva some; sem GPU, é ela que aparece (D-216).

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { PontaElemental } from '../progression/vinculo';
import type { Marcador } from './marcador';
import type { OpcoesEntidades } from './sprites';
import { dobraDoVortice, instanteVortice } from './movimento/voo-artifice';
import { KINGMACHINA } from './vivos/kingmachina';

/** Quem está dentro de uma máquina fica parado nela: quem anda são as pernas dela. */
export const naMaquina = (e: Entidade): boolean => !!e.tecno?.maquina && !e.invocacao;
/** A Fornalha-Mãe é montada como bicho: quem a veste vai na sela, não de pé. */
const MONTADAS: ReadonlySet<string> = new Set(['ult_ob_canhao_fole']);
export const poseNaMaquina = (e: Entidade): 'montar' | undefined => (naMaquina(e) && MONTADAS.has(e.tecno?.maquina?.obra ?? '') ? 'montar' : undefined);
const COR_FISICO = 0xd8dce4;

export class TecnomagiaDosCorpos {
  constructor(private readonly o: Pick<OpcoesEntidades, 'vivos' | 'corElemento' | 'idLocal'>) {}

  private readonly cor = (p: PontaElemental): number => (p === 'fisico' ? COR_FISICO : this.o.corElemento?.(p) ?? COR_FISICO);

  desenhar(m: Marcador, e: Entidade, ctx: ContextoSimulacao, p: { x: number; y: number }, alturaPx: number, tick: number, agoraMs: number): void {
    // A conjuração da obra-prima dura mais do que o forno leva: a máquina já está pronta quando o círculo fecha.
    if (e.acao && ctx.conteudo.artifice.obras.has(e.acao.habilidadeId)) this.o.vivos?.conjurando?.(e.acao.habilidadeId,e.aparencia?.skin === KINGMACHINA);
    if (!e.tecno) return;
    const modo = e.movimentoClasse?.modo;
    const escala = modo?.tipo === 'vortice' ? 1 - dobraDoVortice(instanteVortice(modo, tick)) : 1;
    const corpo = !!e.invocacao?.tecno;
    if (corpo && this.o.vivos?.tecnomagia) m.silhueta.visible = m.seta.visible = false;
    const topo = this.o.vivos?.tecnomagia?.(e, {
      x: p.x, y: p.y, angulo: m.angulo, escala: m.escalaAtlas, dobra: escala, alturaPx, visivel: m.raiz.visible && m.raiz.alpha > 0.4, local: e.id === this.o.idLocal || e.invocacao?.donoId === this.o.idLocal, tick, agoraMs, ctx, cor: this.cor,
    });
    if (topo) m.topo = corpo ? -topo : Math.min(m.topo, -topo);
  }
}
