// 25/12/2026 (D-247): o básico da quimera pega também quem está encostado no primeiro alvo, com uma parte do dano que ele
// levou. Na Forma Primordial a parte é maior, e a rotação cheia (druida/rotacao.ts) soma a dela em qualquer forma. O
// primeiro alvo leva só o golpe normal. O respingo não acerta de novo: não gera crítico, combo nem gancho de acerto.
// Números em balance.ajustesClasses.aventureiro.druida.respingo. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { absorverEscudo, imuneADano, multiplicadorDanoRecebido } from '../efeitos';
import { chebyshev } from '../geometria';
import { registrarParticipacao } from '../participacao';
import { retirarVida } from '../reserva-necromante';
import { areaDaRotacao } from './rotacao';
import { veterano } from '../../entities/criaturas/postura';

/** O id que a tela reconhece no resultado (render/vfx/resultados-classes.ts). */
export const RESPINGO_DA_FERA = 'respingo_da_fera';

export function respingarDaFera(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, dano: number, saida: EventoSimulacao[], perfura = false): void {
  if (dano <= 0 || !e.formaCorpo || e.invocacao) return;
  const r = ctx.balance.ajustesClasses.aventureiro.druida.respingo;
  const primordial = (e.giganteAteTick ?? 0) > estado.tick;
  const pct = primordial ? r.primordialPct : (e.formaDoador ? r.quimeraPct : 0) + areaDaRotacao(ctx, e);
  if (pct <= 0) return;
  const ajuste = ctx.balance.veteranos.classes.druida;
  for (const o of estado.entidades) {
    if (o === alvo || !vivo(o)) continue;
    const distancia = chebyshev(o, alvo);
    if (distancia > r.raio + ajuste.borda) continue;
    // A borda adicional da quimera só alcança comuns veteranos. Não
    // transfere dano de uma vítima frágil a um chefe nem amplia o PvP.
    const borda = distancia > r.raio;
    if (borda && (!e.bolsa || e.nivel < ajuste.nivelBorda || !e.formaDoador || o.arquetipo === 'boss' || !veterano(ctx,o))) continue;
    if (!podeFerir(e, o, ctx.modo) || imuneADano(o, estado.tick)) continue;
    const pedido = Math.max(1, Math.round((dano * pct) / 100 * multiplicadorDanoRecebido(o, estado.tick) * (borda ? ajuste.fracaoBorda : 1)));
    const tirado = retirarVida(o, absorverEscudo(o, pedido, estado.tick), estado.tick, estado.rng, perfura);
    if (tirado <= 0) continue;
    registrarParticipacao(o, e.id, estado.tick, ctx);
    o.ultimoGolpe = null;
    saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: o.id, origemId: e.id, habilidadeId: RESPINGO_DA_FERA, de: { x: alvo.x, y: alvo.y }, tipo: 'dano_direto', dano: tirado, cura: 0, mana: 0 });
  }
}
