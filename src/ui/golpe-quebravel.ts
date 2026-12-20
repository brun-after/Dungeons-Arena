// Golpe no quebrável (marco 26, 26/10/2026, D-113). Clicar ou tocar num barril, caixote ou vaso: no alcance do básico,
// o golpe sai na hora, mirado na célula; longe, o personagem anda até ele e golpeia ao chegar. A interface só emite
// intenções (`irPara` e `ataqueBasico` com a célula); quem quebra é a simulação (combat/quebraveis.ts).

import { alcanceDe } from '../combat/acao';
import { celulaOcupada } from '../combat/geometria';
import { habilidadeDoAtor } from '../combat/perfil';
import { quebravelEm } from '../combat/quebraveis';
import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';

/** Quanto tempo o golpe pendente espera o personagem chegar (depois disso, desiste). */
const ESPERA_MS = 5000;
/** Entre duas tentativas do golpe pendente (o básico pode estar em recarga): o mesmo ritmo do automático. */
const RETENTAR_MS = 250;

export interface GolpeNoQuebravel {
  escudoSelecionado: () => Celula | null;
  /** O toque caiu num quebrável? Então cuida dele (golpe ou caminho) e devolve true. */
  tocar: (c: Celula, agoraMs: number) => boolean;
  /** A cada quadro: golpeia o pendente quando ele entra no alcance. */
  atualizar: (agoraMs: number) => void;
  /** Outro comando de movimento cancela o golpe pendente. */
  esquecer: () => void;
}

export function criarGolpeNoQuebravel(o: {
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  jogador: () => Entidade | undefined;
  emitir: (cmd: Comando) => void;
}): GolpeNoQuebravel {
  let escudo: (Celula & { id: string }) | null = null;
  let pendente: (Celula & { ateMs: number; tentarEm: number }) | null = null;
  const noAlcance = (e: Entidade, c: Celula): boolean => {
    const hab = habilidadeDoAtor(o.ctx, e, e.ataqueBasico, o.estado().tick);
    if (!hab) return false;
    const p = celulaOcupada(e);
    return Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) <= alcanceDe(o.ctx, e, hab, o.estado().tick);
  };
  const golpear = (c: Celula) => {
    o.emitir({ t: 'ataqueBasico', alvo: { x: c.x, y: c.y } });
  };
  // 20/12/2026. A mesma intenção de cortar uma árvore, sem selecionar nem revelar o disfarce.
  const arvoreEm = (c: Celula) => o.estado().entidades.some(e =>
    e.arvore && e.arvore.modo !== 'perseguindo' && e.x === c.x && e.y === c.y && !e.morto);
  return {
    escudoSelecionado: () => {
      const e = o.jogador();
      return escudo && e && quebravelEm(o.estado(), escudo.x, escudo.y, o.ctx, e)?.objetoId === escudo.id ? { x: escudo.x, y: escudo.y } : null;
    },
    tocar: (c, agoraMs) => {
      escudo = null;
      const local = o.jogador();
      if (!local) return false;
      const alvo = quebravelEm(o.estado(), c.x, c.y, o.ctx, local);
      if (!alvo && !arvoreEm(c)) return false;
      if (alvo?.protecao) {
        const dx = local.px - alvo.x, dy = local.py - alvo.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        c = { x: alvo.x + Math.round(2.4 * dx / d), y: alvo.y + Math.round(2.4 * dy / d) };
        escudo = { ...c, id: alvo.objetoId };
      }
      if (noAlcance(local, c)) {
        pendente = null;
        golpear(c);
        return true;
      }
      pendente = { x: c.x, y: c.y, ateMs: agoraMs + ESPERA_MS, tentarEm: 0 };
      o.emitir({ t: 'irPara', x: c.x, y: c.y });
      return true;
    },
    atualizar: (agoraMs) => {
      if (!pendente) return;
      const local = o.jogador();
      if (!local || agoraMs > pendente.ateMs || (!quebravelEm(o.estado(), pendente.x, pendente.y, o.ctx, local) && !arvoreEm(pendente))) {
        pendente = null;
        return;
      }
      if (agoraMs < pendente.tentarEm || !noAlcance(local, pendente)) return;
      // O golpe pode ser recusado (recarga, ocupado): tenta de novo até o objeto quebrar ou o tempo acabar.
      golpear(pendente);
      pendente.tentarEm = agoraMs + RETENTAR_MS;
    },
    esquecer: () => {
      pendente = null;
      escudo = null;
    },
  };
}
