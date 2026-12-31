import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { fonteDaHabilidade } from '../acao';
import { aplicarImpacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { alvoOfensivoValido } from '../selecao-de-alvos';
import type { Animal } from './dados';
import { aplicarForma } from './formas';

export function marcarApoio(e: Entidade, alvo: Entidade, tick: number): void {
  const mc = e.movimentoClasse;
  if (!mc) return;
  mc.marcasTravessia = (mc.marcasTravessia ?? []).filter(a => a.ateTick > tick && a.alvoId !== alvo.id);
  mc.marcasTravessia.push({ alvoId: alvo.id, ateTick: tick + ticksDe(6000) });
}

/** Entrar ou montar a quimera já consome as marcas, mesmo sem alvo para o golpe normal. */
export function entrarNaForma(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, animal: Animal, hab: Habilidade, saida: EventoSimulacao[]): void {
  aplicarForma(estado, ctx, ator, animal, saida);
  const mc = ator.movimentoClasse;
  if (!mc?.marcasTravessia) return;
  const marcas = mc.marcasTravessia;
  delete mc.marcasTravessia;
  const base = fonteDaHabilidade(ator, ctx, estado.tick, hab);
  // A pisada já confirmou o contato. Mantém as defesas e os críticos, sem segunda falha no d20.
  const fonte = { ...base, preparoDefesa:'completo' as const, multDano: base.multDano * 0.3, d20Minimo: Math.max(4, base.d20Minimo ?? 0) };
  const eco = { ...hab, efeitos: [], formulaCura: null };
  for (const marca of marcas) {
    if (marca.ateTick <= estado.tick) continue;
    const alvo = buscarEntidade(estado, marca.alvoId);
    if (!alvo || !alvoOfensivoValido(estado, ctx, ator, alvo)) continue;
    aplicarImpacto(estado, ctx, alvo, { acaoId: novoId(estado), fonte: { ...fonte, perfuraPlaca: marca.golpePlaca === undefined }, hab: eco, indice: 0, secundario: true }, saida);
  }
}
