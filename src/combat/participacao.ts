// Participação em dano (§2.7, morte): quem feriu e quando, para dividir XP. Usada pelo impacto
// direto (golpe.ts) e pelo dano periódico (efeitos.ts, marco 8A). Marco 10A-3: é também o ponto único
// por onde todo dano maior que zero passa, então o golpe do avatar é contado aqui.

import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { contarGolpe } from './invocacoes';
import { perderMiraPorDano } from './mira';
import { miraProtegida } from './sintonia-arqueiro';

export function registrarParticipacao(alvo: Entidade, fonteId: string, tick: number, ctx: ContextoSimulacao): void {
  const janela = ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  alvo.participacao = alvo.participacao.filter((p) => p.id !== fonteId && tick - p.tick <= janela);
  alvo.participacao.push({ id: fonteId, tick });
  // 20/12/2026. Só o dano desperta a árvore. A próxima decisão lê o agressor uma vez.
  if (alvo.arvore && alvo.id !== fonteId) {
    alvo.arvore.agressorId = fonteId;
    if (alvo.arvore.modo === 'dormindo') alvo.arvore.proximoTick = tick;
  }
  contarGolpe(alvo);
  // Marco 22 (D-089): levar dano zera a Mira firme do Arqueiro.
  // Marco 24 (D-095): com a sintonia do suporte, o escudo ativo protege a Mira.
  // 14/11/2026 (D-171): no Inabalável, parte do que já encheu fica.
  if (!miraProtegida(ctx, alvo, tick)) perderMiraPorDano(ctx, alvo, tick);
}
