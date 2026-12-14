// O aviso da câmera afastada (14/12/2026). Com o zoom baixo a vista pega muito mais chão e muito mais gente, e o jogo
// pode travar numa luta grande. Abaixo de `balance.visual.avisoZoom.abaixoDe` aparece um lembrete discreto no topo para
// aproximar o zoom antes de entrar na briga; com `inimigosNaVista` hostis à vista, ele vira alerta. Hostil é pela
// `relacao()` (§2.5). Não muda a câmera: só avisa. Confere duas vezes por segundo, não a cada quadro.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { vivo } from '../entities/entidade';
import { t } from '../i18n';
import { relacao } from '../modos/relacao';
import { faixaSuperior } from './aviso';

const INTERVALO_MS = 500;

export interface MeiosDoAvisoDeZoom {
  ui: HTMLElement;
  ctx: Pick<ContextoSimulacao, 'balance' | 'modo'>;
  estado: () => EstadoJogo;
  idLocal: string;
  zoom: () => number;
}

export interface AvisoDeZoom {
  /** `vista`: o retângulo visível em células (x0, y0, x1, y1). */
  atualizar: (vista: readonly [number, number, number, number], agoraMs: number) => void;
  destruir: () => void;
}

/** Quantos hostis vivos estão dentro da vista. */
export function hostisNaVista(estado: EstadoJogo, idLocal: string, modo: ContextoSimulacao['modo'], vista: readonly [number, number, number, number]): number {
  const eu = estado.entidades.find((e) => e.id === idLocal);
  if (!eu) return 0;
  const [x0, y0, x1, y1] = vista;
  let n = 0;
  for (const e of estado.entidades) {
    if (e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1 || !vivo(e)) continue;
    if (relacao(eu, e, modo) === 'hostil') n++;
  }
  return n;
}

export function criarAvisoDeZoom(m: MeiosDoAvisoDeZoom): AvisoDeZoom {
  const regras = m.ctx.balance.visual.avisoZoom;
  let el: HTMLElement | null = null;
  let proximo = 0;
  let nivel: 'nenhum' | 'atencao' | 'alerta' = 'nenhum';
  const mostrar = (novo: typeof nivel) => {
    if (novo === nivel) return;
    nivel = novo;
    if (novo === 'nenhum') { el?.remove(); el = null; return; }
    if (!el) {
      el = document.createElement('div');
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
    }
    el.className = `aviso-zoom ${novo}`;
    el.textContent = t(novo === 'alerta' ? 'zoom.aviso.alerta' : 'zoom.aviso.atencao');
    if (!el.isConnected) faixaSuperior(m.ui).append(el);
  };
  return {
    atualizar: (vista, agoraMs) => {
      if (agoraMs < proximo) return;
      proximo = agoraMs + INTERVALO_MS;
      if (m.zoom() >= regras.abaixoDe) { mostrar('nenhum'); return; }
      mostrar(hostisNaVista(m.estado(), m.idLocal, m.ctx.modo, vista) >= regras.inimigosNaVista ? 'alerta' : 'atencao');
    },
    destruir: () => { el?.remove(); el = null; },
  };
}
