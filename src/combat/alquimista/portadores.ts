import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { contem, type Preparo } from './tipos';

/** O Servo do ossuário herda a equipe, mas o grupo de PvP está no Necromante. */
export function podeTransportar(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, alvo: Entidade): boolean {
  if (dono.id === alvo.id || !vivo(alvo) || !podeAjudar(dono, alvo, ctx.modo)) return false;
  const aliado = alvo.invocacao?.necromancia === 'servo' || alvo.invocacao?.copiaPostoDe ? buscarEntidade(s, alvo.invocacao.donoId) : alvo;
  return !!aliado && vivo(aliado) && podeAjudar(dono, aliado, ctx.modo) && !podeFerir(dono, aliado, ctx.modo);
}

/** Sem seleção explícita, só recolhe quem pisa na carga ou ocupa a célula mirada.
 * Um aliado no meio da trajetória não intercepta o arremesso. */
export function portadorEm(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, preparo: Preparo, c: Celula) {
  const x = Math.round(c.x), y = Math.round(c.y);
  const resina = contem(preparo, 'resina');
  let servo: Entidade | undefined;
  for (const o of vizinhosDe(s, x, y, 0)) {
    if (o.x !== x || o.y !== y || !podeTransportar(s, ctx, dono, o)) continue;
    if (resina && o.arquetipo === 'jogador' && !o.invocacao) return o;
    if (o.invocacao?.necromancia === 'servo') servo ??= o;
  }
  return servo;
}
