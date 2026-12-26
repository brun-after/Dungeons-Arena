import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { linhaLivre } from '../world/corpo';
import { pararMovimento, velocidadeAgora } from '../world/movimento';
import { aplicarEfeito, movimentoBloqueado } from './efeitos';
import { semVisao } from './mente';
import { movimentoAtivo } from './movimento-classe';
import { aliadoDaViagem, aliadoEmTravessia, usarPostoAliado } from './posto-dos-mortos';
import { construirEfeito } from './registro-efeitos';
import { muralhaEm } from './tatica';

export const NEVOA_PULSO_MS = 500;
const NEVOA = 'forma_de_nevoa';

function podeAcompanhar(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, dono: Entidade): boolean {
  const modo = dono.movimentoClasse?.modo;
  return modo?.tipo === 'nevoa' && (modo.ateTick ?? 0) > estado.tick && aliadoDaViagem(ctx, aliado, dono)
    && !dono.quedaPortal && !dono.sono && !dono.bonecoAte && !aliado.movimentoClasse?.modo
    && !aliado.escalada && !aliado.quedaPortal && !aliado.sono && !aliado.bonecoAte
    && !aliado.canal && !aliado.miraChuva && !aliado.miraPrecisao && !aliado.paralelo && !aliado.acao
    && !movimentoBloqueado(aliado, estado.tick);
}

/** Só entra quem escolhe a nuvem por perto. Um servo distante não estende o alcance. */
export function podeEntrarNaNevoa(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, dono: Entidade): boolean {
  return !aliado.movimentoClasse?.passageiroDe && !aliadoEmTravessia(estado, aliado) && podeAcompanhar(estado, ctx, aliado, dono)
    && Math.hypot(dono.px - aliado.px, dono.py - aliado.py) <= ctx.balance.movimentoClasse.nevoa.raioEmbarque
    && !semVisao(aliado, estado.tick)
    && linhaLivre(ctx.fase, { x: aliado.px, y: aliado.py }, { x: dono.px, y: dono.py },
      ctx.balance.movimento.raioCorpo, (x, y) => !!muralhaEm(estado, x, y));
}

/** O cliente só indica em quem tocou. Tanto a reserva quanto a viagem são decididas na sala. */
export function viajarNasTrevas(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, alvo: string, saida: EventoSimulacao[]): void {
  const dono = buscarEntidade(estado, alvo);
  if (!dono) return;
  if (dono.invocacao?.posto) {
    usarPostoAliado(estado, ctx, aliado, alvo);
    return;
  }
  if (!podeEntrarNaNevoa(estado, ctx, aliado, dono)) return;
  const mc = aliado.movimentoClasse ??= { ativo: movimentoAtivo(ctx, aliado)?.id ?? '', cargas: {} };
  mc.passageiroDe = dono.id;
  pararMovimento(aliado);
  delete aliado.seguindo;
  if (!dono.movimentoClasse?.modo?.semBuff) protegerPassageiro(estado, ctx, aliado, dono, saida);
}

export function protegerPassageiro(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, dono: Entidade, saida: EventoSimulacao[]): void {
  // Não substituir uma proteção concedida por outra habilidade, nem removê-la ao desembarcar.
  if (aliado.efeitos.some(f => f.tipo === 'imune_dano' && f.ateTick > estado.tick && f.habilidadeId !== NEVOA)) return;
  aplicarEfeito(estado, ctx, aliado, construirEfeito('imune_dano', { duracaoMs: NEVOA_PULSO_MS + 200 }),
    { id: dono.id, x: dono.x, y: dono.y, habilidadeId: NEVOA }, null, saida, false);
}

export function desembarcar(aliado: Entidade): void {
  const mc = aliado.movimentoClasse;
  if (!mc?.passageiroDe) return;
  aliado.efeitos = aliado.efeitos.filter(f => !(f.origemId === mc.passageiroDe && f.tipo === 'imune_dano' && f.habilidadeId === NEVOA));
  delete mc.passageiroDe;
}

export function saiDaNuvem(cmd: Comando): boolean {
  return (cmd.t === 'mover' && cmd.dir !== 'parado') || cmd.t === 'irPara' || cmd.t === 'movimentoClasse'
    || cmd.t === 'ataqueBasico' || cmd.t === 'usarHabilidade' || cmd.t === 'usarUltimate';
}

/** O passageiro alcança o núcleo andando com a névoa. Nunca salta para um dono que sumiu ou se teleportou. */
export function passoNaNevoa(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, donoId: string, dtMs: number): { dx: number; dy: number } | null {
  const dono = buscarEntidade(estado, donoId);
  if (!dono || !podeAcompanhar(estado, ctx, aliado, dono)) return null;
  const dx = dono.px - aliado.px, dy = dono.py - aliado.py;
  const distancia = Math.hypot(dx, dy);
  const b = ctx.balance.movimentoClasse.nevoa;
  const passo = Math.max(b.velocidadeMin, velocidadeAgora(dono, estado, ctx) * 1.6) * dtMs / 1000;
  if (distancia > b.raioEmbarque + passo) return null;
  const k = distancia > 0 ? Math.min(passo, Math.max(0, distancia - ctx.balance.movimento.raioCorpo * 2)) / distancia : 0;
  return { dx: dx * k, dy: dy * k };
}
