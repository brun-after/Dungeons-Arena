// A visão no escuro (marco 44, 15/11/2026, D-178). No exterior do Mundo, o inimigo escondido só é visto de perto: a
// `visaoSemTocha` células sem luz, a `visaoComTocha` com a tocha acesa ou perto de um poste ou fogueira. Escondido é quem
// está no escuro da noite ou na sombra de uma árvore (a zona de fácil camuflagem, world/camuflagem.ts): conta o lugar do
// inimigo, não o do jogador. O inimigo parado na luz de um fogo aparece. Some no desenho, no minimapa e no mapa do
// lugar (os aliados e os do grupo continuam à vista). 24/12/2026 (D-242): a visão encolhe junto com a luz do entardecer
// e volta com a do amanhecer (antes caía inteira de uma vez no meio dele, e todo inimigo ao longe sumia no mesmo quadro).

import { ticksDe } from '../core/tempo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { iluminado } from '../entities/ia-mundo';
import { escuroDoLugar, horaDoMundo } from '../mundo/ciclo';
import { relacao } from '../modos/relacao';
import { naSombra } from '../world/camuflagem';
import { agoraDoMundo } from './hora-do-mundo';

let ultimo: { instante: number; ciclo: unknown; escuro: number } = { instante: Number.NaN, ciclo: null, escuro: 0 };

/** O escuro (0 a 1) da hora, pela hora deste aparelho (o mesmo na região inteira). */
export function escuroAqui(ctx: ContextoSimulacao): number {
  if (!ctx.fase.exterior) return 0;
  // 27/12/2026 (D-257): perguntado por inimigo, várias vezes por quadro. A resposta vale por 50 ms, um passo que não se vê
  // num dia de muitos minutos.
  const agora = agoraDoMundo(), instante = Math.floor(agora / 50), { ciclo } = ctx.balance.mundo;
  if (instante !== ultimo.instante || ciclo !== ultimo.ciclo) ultimo = { instante, ciclo, escuro: escuroDoLugar(horaDoMundo(agora, ciclo), 0, false) };
  return ultimo.escuro;
}

// A cena mantém os prazos por id, pois a rede substitui as entidades a cada atualização.
const agressores = new WeakMap<ContextoSimulacao, { jogador: string; ate: Map<string, number> }>();

export function revelarAgressor(ctx: ContextoSimulacao, eu: Entidade | undefined, alvo: string, fonte: string, tick: number, escuro = escuroAqui(ctx)) {
  if (!eu || (alvo !== eu.id && alvo !== eu.posseId) || fonte === alvo || escuro <= 0) return;
  let visao = agressores.get(ctx);
  if (!visao || visao.jogador !== eu.id) {
    visao = { jogador: eu.id, ate: new Map() };
    agressores.set(ctx, visao);
  }
  for (const [id, fim] of visao.ate) if (fim <= tick) visao.ate.delete(id);
  visao.ate.set(fonte, Math.max(visao.ate.get(fonte) ?? 0, tick + ticksDe(3000)));
}

type RegrasDaVisao = ContextoSimulacao['balance']['mundo']['tocha'];

/**
 * D-242: até onde se vê o inimigo exposto a este escuro (0 a 1) e em quantas células ele se apaga dali para fora. O
 * raio encolhe na mesma proporção a cada passo do escuro (de 34 para 17 leva o mesmo que de 6 para 3), sem despencar no
 * fim da tarde.
 */
export function visaoNoEscuro(r: RegrasDaVisao, escuro: number, comLuz: boolean): { raio: number; borda: number } {
  const n = Math.max(0, Math.min(1, escuro));
  const naNoite = comLuz ? r.visaoComTocha : r.visaoSemTocha;
  return { raio: r.visaoDeDia * (naNoite / r.visaoDeDia) ** n, borda: r.bordaDeDia ** (1 - n) };
}

/**
 * Quanto do inimigo se vê (0 a 1): 1 fora do Mundo, para o próprio e para quem não é hostil, e para quem não está
 * escondido; o escondido some além do raio de visão, com uma borda macia. Na sombra de uma árvore, vale o escuro da noite.
 */
export function alfaNoEscuro(ctx: ContextoSimulacao, estado: EstadoJogo, eu: Entidade | undefined, e: Entidade, escuro?: number): number {
  if (!eu || e.id === eu.id || !ctx.fase.exterior) return 1;
  const r = ctx.balance.mundo.tocha;
  // Pela posição do corpo, não pela célula: quem anda aparece e some aos poucos.
  const d = Math.hypot(e.px - eu.px, e.py - eu.py);
  if (d <= r.visaoSemTocha || relacao(eu, e, ctx.modo) !== 'hostil') return 1;
  const daHora = escuro ?? escuroAqui(ctx);
  if (daHora > 0) {
    const visao = agressores.get(ctx);
    if (visao?.jogador === eu.id && (visao.ate.get(e.id) ?? 0) > estado.tick) return 1;
  }
  const n = daHora < 1 && naSombra(ctx.fase, e.x, e.y, ctx.balance.mundo.noite.camuflagem) ? 1 : daHora;
  if (n <= 0) return 1;
  const visto = (comLuz: boolean) => {
    const { raio, borda } = visaoNoEscuro(r, n, comLuz);
    return Math.max(0, Math.min(1, (raio + borda - d) / borda));
  };
  // As luzes por perto custam uma volta nos objetos: só se pergunta por elas a quem o escuro esconderia.
  const semLuz = visto(false);
  if (semLuz >= 1 || iluminado(estado, ctx, e)) return 1;
  return iluminado(estado, ctx, eu) ? visto(true) : semLuz;
}
