import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import { msDe } from '../../core/tempo';
import { elementoDaAcao } from '../golpe-visual';
import { runaDoElemento } from '../runas-elementos';

export const GUIA = 'skin:mago-guia';
export type PulsoGuia = { cor: number; desdeMs: number; tempoMs: number };
type Acao = Pick<EventosDaSimulacao['acaoIniciada'], 'acaoId' | 'chave' | 'lancamentoTick'>;

/** Eventos cobrem magias instantâneas entre dois quadros. O estado cobre a entrada
 * numa sala durante a preparação. A duração segue o relógio da simulação. */
export class ConjuracoesGuia {
  private readonly recentes = new Map<string, Acao>();
  private readonly ultimas = new Map<string, Acao & { cor: number }>();

  constructor(bus: Barramento<EventosDaSimulacao>) {
    bus.on('acaoIniciada', ev => { this.recentes.set(ev.atorId,ev); });
    bus.on('acaoCancelada', ev => {
      if (this.recentes.get(ev.atorId)?.acaoId === ev.acaoId) this.recentes.delete(ev.atorId);
      if (this.ultimas.get(ev.atorId)?.acaoId === ev.acaoId) this.ultimas.delete(ev.atorId);
    });
  }

  quadro(e: Entidade, ctx: ContextoSimulacao, tick: number): PulsoGuia | undefined {
    if (e.morto) {
      this.ultimas.delete(e.id);
      return;
    }
    const atual = this.recentes.get(e.id) ?? e.acao;
    let ultima = this.ultimas.get(e.id);
    if (atual && ultima?.acaoId !== atual.acaoId) {
      const el = elementoDaAcao(ctx,e,atual.chave);
      const tinta = el && ctx.conteudo.elementos.get(el)?.cor;
      const cor = runaDoElemento(el,tinta ? Number.parseInt(tinta.slice(1),16) : null).cor;
      ultima = { acaoId: atual.acaoId, chave: atual.chave, lancamentoTick: atual.lancamentoTick, cor };
      this.ultimas.set(e.id,ultima);
    }
    if (!ultima) return;
    return { cor: ultima.cor, desdeMs: Math.max(0,msDe(tick-ultima.lancamentoTick)), tempoMs: msDe(tick) };
  }

  fimDoQuadro(vistos: ReadonlySet<string>) {
    this.recentes.clear();
    for (const id of this.ultimas.keys()) if (!vistos.has(id)) this.ultimas.delete(id);
  }
}
