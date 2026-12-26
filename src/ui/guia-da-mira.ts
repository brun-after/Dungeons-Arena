// D-253 (26/12/2026): enquanto a mira de precisão do Arqueiro está esticada (combat/mira-de-precisao.ts), o mouse que se
// mexe conduz a linha. Parado, ela segue o alvo como sempre; com o direcional em uso, é ele que a move, e o mouse só volta a
// valer quando se mexer de novo. Vale para o mouse sobre o mapa, sobre a interface ou preso no botão da skill.

import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { foiToque } from '../combat/mira-de-precisao';
import type { Entidade } from '../entities/entidade';
import { rumoMudou, type Rumo } from '../input/direcao';

/** Quanto o mouse anda (px) para tomar a linha: um tremor da mão não tira a mira do alvo. */
const MEXEU_PX = 7;
/** No máximo 20 rumos por segundo, e só quando o ângulo muda de verdade (perto de 1°). */
const ENTRE_ENVIOS = 3;
const COS_REENVIAR = Math.cos(Math.PI / 180);
/** Depois disto sem a linha obedecer (um toque no chão a levou), o mouse precisa se mexer de novo. */
const PERDEU_TICKS = 12;

export interface OpcoesDoGuia {
  ctx: Pick<ContextoSimulacao, 'balance'>;
  estado: () => Pick<EstadoJogo, 'tick'>;
  jogador: () => Entidade | undefined;
  emitir: (c: Comando) => void;
  /** O rumo do personagem até o ponto do evento, na projeção de agora. */
  rumoDoMouse: (ev: PointerEvent) => Rumo;
}

export interface GuiaDaMira {
  /** A cada quadro: o personagem anda e o mouse parado muda de rumo. */
  atualizar: () => void;
  /** Antes de o tiro sair: o último rumo do mouse vai junto. */
  fechar: () => void;
  desligar: () => void;
}

export function criarGuiaDaMira(o: OpcoesDoGuia): GuiaDaMira {
  let mouse: PointerEvent | null = null;
  let parado: { x: number; y: number } | null = null;
  let enviado: { tick: number; rumo: Rumo } | null = null;
  const aoMover = (ev: PointerEvent) => { if (ev.pointerType === 'mouse') mouse = ev; };
  window.addEventListener('pointermove', aoMover);

  const guiar = (ja: boolean) => {
    const mira = o.jogador()?.miraPrecisao, { tick } = o.estado();
    const perdeu = !!enviado && mira?.guia !== 'mouse' && tick - enviado.tick > PERDEU_TICKS;
    if (!mira || !mouse || !parado || mira.guia === 'mao' || perdeu) {
      parado = mouse && { x: mouse.clientX, y: mouse.clientY };
      enviado = null;
      return;
    }
    // Um toque rápido atira no alvo: a linha só passa para o mouse depois que o botão ficou preso.
    if (!enviado && (foiToque(o.ctx, mira, tick) || Math.hypot(mouse.clientX - parado.x, mouse.clientY - parado.y) < MEXEU_PX)) return;
    const rumo = o.rumoDoMouse(mouse);
    if (rumo.dir === 'parado') return;
    if (enviado && ((!ja && tick - enviado.tick < ENTRE_ENVIOS) || !rumoMudou(enviado.rumo, rumo, COS_REENVIAR))) return;
    o.emitir({ t: 'guiarMira', dx: rumo.dx, dy: rumo.dy });
    enviado = { tick, rumo };
  };
  return {
    atualizar: () => { guiar(false); },
    fechar: () => { guiar(true); },
    desligar: () => { window.removeEventListener('pointermove', aoMover); },
  };
}
