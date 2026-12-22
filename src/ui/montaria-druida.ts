import { podePedirMontaria } from '../combat/druida/montaria';
import type { InteracaoMontaria } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { armadilhaParaDesarmar } from '../world/armadilhas-ocultas';
import { alvoDeInteracao } from '../world/interacao';
import { destinoDaPorta, ehCelulaDePorta } from '../world/portas';

/** O mesmo alvo para a legenda, o botão de toque e a tecla configurada para interagir. */
export function acaoMontaria(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade): InteracaoMontaria | null {
  const m = eu.montariaDruida;
  if (m) {
    if (m.pedidoAteTick !== null && m.pedidoAteTick <= estado.tick) return null;
    return { t: 'interagir', alvo: m.outroId, montaria: m.papel === 'druida' && m.pedidoAteTick !== null ? 'aceitar' : 'sair' };
  }
  let alvo: Entidade | undefined;
  let menor = Infinity;
  for (const e of estado.entidades) {
    if (!e.formaCorpo || !podePedirMontaria(estado, ctx, eu, e)) continue;
    const d = Math.hypot(e.px - eu.px, e.py - eu.py);
    if (d < menor || (d === menor && alvo && e.id < alvo.id)) { alvo = e; menor = d; }
  }
  if (!alvo) return null;
  // O toque direto no Druida continua disponível perto de um objeto ou portal.
  if (alvoDeInteracao(estado, ctx, eu) || armadilhaParaDesarmar(estado, ctx, eu)
    || destinoDaPorta(ctx.fase.portasInternas, eu.x, eu.y) || ehCelulaDePorta(estado, ctx, eu.x, eu.y)) return null;
  return { t: 'interagir', alvo: alvo.id, montaria: 'pedir' };
}

export function textoMontaria(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, tecla: string): string {
  const cmd = acaoMontaria(estado, ctx, eu);
  if (!cmd) return '';
  const outro = buscarEntidade(estado, cmd.alvo);
  if (!outro) return '';
  if (cmd.montaria === 'pedir') return `${tecla} · Pedir para montar em ${outro.nome}`;
  if (cmd.montaria === 'aceitar') return `${tecla} · Aceitar que ${outro.nome} monte em você`;
  if (eu.montariaDruida?.pedidoAteTick !== null) return `${tecla} · Cancelar pedido a ${outro.nome}`;
  return eu.montariaDruida.papel === 'druida' ? `${tecla} · Deixar ${outro.nome} no chão` : `${tecla} · Desmontar de ${outro.nome}`;
}
