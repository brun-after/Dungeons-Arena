import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { vivo, type Entidade } from '../entidade';
import { candelinhasDe } from '../luzes-do-lugar';
import { vizinhosDe } from '../vizinhanca';

export function naTrilha(e: Entidade, ponto: Celula, tick: number): boolean {
  return !!e.criatura?.trilha?.some(c => c.ateTick > tick && ponto.x === c.x && ponto.y === c.y);
}

export function naTrilhaDeLuz(estado: EstadoJogo, ponto: Celula): boolean {
  return candelinhasDe(estado).some(e => vivo(e) && naTrilha(e, ponto, estado.tick));
}

/** Segue as células atravessadas pelo projétil, parando no impacto ou na parede. */
export function marcarTrajeto(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, x: number, y: number): void {
  const id = p.habilidadeId;
  if (id !== 'lanca_radiante' && id !== 'pedra_arremessada' && id !== 'faisca_de_vela') return;
  const de = buscarEntidade(estado, p.donoId);
  if (!de || !vivo(de) || de.controlador !== 'ia') return;
  if (id === 'faisca_de_vela') {
    if (p.acendeu || de.preset !== 'ticaozinho') return;
    const aliado = vizinhosDe(estado, x, y, 0).find(o => o.x === x && o.y === y && o !== de && vivo(o)
      && o.controlador === 'ia' && podeAjudar(de, o, ctx.modo) && !podeFerir(de, o, ctx.modo));
    if (aliado) {
      (aliado.criatura ??= {}).brasaAteTick = estado.tick + ticksDe(4000);
      p.acendeu = true;
    }
    return;
  }
  if (de.preset !== (id === 'lanca_radiante' ? 'candelinha' : 'obelisco_vigia')) return;
  const trilha = ((de.criatura ??= {}).trilha ??= []);
  const ateTick = estado.tick + ticksDe(id === 'lanca_radiante' ? 4000 : 3000);
  const existente = trilha.find(c => c.x === x && c.y === y);
  if (existente) existente.ateTick = ateTick;
  else trilha.push({ x, y, ateTick });
}
