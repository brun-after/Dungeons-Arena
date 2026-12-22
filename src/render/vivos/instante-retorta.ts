import { formulaDe, type Formula, type Uso } from '../../combat/alquimista/tipos';
import { fenomenoDe } from '../../combat/alquimista/ultimates-tipos';
import { destinoDaUltimate } from '../../combat/alquimista/ultimates-impacto';
import type { EstadoJogo } from '../../core/estado';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';

export interface AlvoDoFrasco { id: number; x: number; y: number; piso?: number }

export interface RelogioDaRetorta {
  gestoRetorta?: { inicio: number; visto: number };
}

/** A previsão do movimento pode adiantar o relógio local mais que a duração do
 * gesto. Conte a partir do primeiro quadro que trouxe esse comando do servidor. */
export function tickDoGesto(m: RelogioDaRetorta, e: Entidade, tickVisual: number) {
  const gesto = e.retorta?.gesto;
  if (!gesto) return tickVisual;
  if (m.gestoRetorta?.inicio !== gesto.inicio) m.gestoRetorta = { inicio: gesto.inicio, visto: tickVisual };
  return gesto.inicio + Math.max(0, tickVisual - m.gestoRetorta.visto);
}

export interface InstanteDaRetorta {
  agoraMs: number;
  tick: number;
  reduzido: boolean;
  controle?: { tipo: 'atrair' | 'repelir'; progresso: number; angulo: number };
  uso?: Uso | undefined;
  ultimate?: {
    a: Formula; b: Formula; progresso: number;
    arremesso?: AlvoDoFrasco;
  };
}

/** A ultimate conserva a fórmula em preparo. A cor da sua conjuração vem do par
 * cadastrado, que pode ser diferente do preparo mantido pelo personagem. */
export function instanteDaRetorta(ctx: ContextoSimulacao, e: Entidade, estado: EstadoJogo, agoraMs: number,
  reduzido: boolean, progresso: number | null, tickVisual = estado.tick): InstanteDaRetorta | undefined {
  if (e.morto) return;
  const { tick } = estado;
  const acao = e.acao;
  const gesto = e.retorta?.gesto;
  if (!acao && gesto && tickVisual >= gesto.inicio && tickVisual < gesto.fim) {
    const { tipo, angulo, inicio, fim } = gesto;
    return { agoraMs, tick, reduzido, controle: { tipo, angulo, progresso:(tickVisual-inicio)/(fim-inicio) } };
  }
  if (acao && fenomenoDe(acao.habilidadeId)) {
    const par = ctx.conteudo.ultimates.get(acao.habilidadeId)?.par;
    if (par) {
      const a = formulaDe(par[0]), b = formulaDe(par[1]);
      if (a && b) return { agoraMs, tick, reduzido, ultimate: {
        a, b, progresso: progresso ?? 0,
        ...(a === 'eter' || b === 'eter' ? { arremesso: {
          id: acao.acaoId, ...destinoDaUltimate({estado,ctx}, e, { x: acao.alvoX, y: acao.alvoY }),
        } } : {}),
      } };
    }
  }
  if (e.retorta || acao?.uso) return { agoraMs, tick, reduzido, uso: acao?.uso };
  return undefined;
}

/** Vira o modelo pelo caminho curto, sem mudar a direção física do jogador. */
export function anguloDoControle(atual: number, t?: InstanteDaRetorta) {
  if (!t?.controle || t.reduzido) return atual;
  const { angulo, progresso } = t.controle;
  const delta = angulo - atual;
  const peso = Math.min(1, progresso*5, (1-progresso)*3);
  return atual + Math.atan2(Math.sin(delta),Math.cos(delta)) * peso*peso*(3-2*peso);
}
