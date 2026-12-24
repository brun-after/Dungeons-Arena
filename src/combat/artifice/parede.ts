// Marco 63 (23/12/2026, D-239): a parede da Barreira Dobrável plantada (e a da Muralha Viva). É uma muralha tática como
// as outras, mas quem é do lado do Artífice anda e atira através dela. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import type { CampoTatico } from '../estado-tatico';
import { muralhaEm } from '../tatica';

/** A muralha que barra `quem` em (x, y): a do construto não conta para os aliados do dono. */
export function muralhaPara(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'modo'>, x: number, y: number, quem: Entidade | undefined): CampoTatico | undefined {
  const c = estado.camposTaticos ? muralhaEm(estado, x, y) : undefined;
  if (!c?.construto || !quem) return c;
  const dono = buscarEntidade(estado, c.donoId);
  return dono && (dono === quem || !podeFerir(quem, dono, ctx.modo)) ? undefined : c;
}
