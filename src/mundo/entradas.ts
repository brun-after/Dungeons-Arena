// Marco 57 (28/11/2026, D-210): a entrada das estruturas do Mundo no exterior. Da frente (onde a estrada chega, ao sul)
// uma escadaria desce para o norte até o arco na base da fachada (a torre sobe até a porta no alto); a caverna e a mina
// descem por uma rampa. Descendo para o norte, o arco no fim fica virado para quem olha no isométrico (a peça de arte em
// render/descidas-iso.ts). Quem chega ao fim (o arco) entra: é a metade de cima da mesma escada, e a de baixo fica do
// lado de dentro (a chegada do primeiro andar). A forma vem de `balance.mundo.andares.tipos`. Puro.

import { BALANCE_PADRAO } from '../core/contexto';
import type { Escadaria } from '../world/escadaria';
import { formaDaEntrada, type RegrasDosAndares } from './andares';
import { portaDa, type EstruturaDoMundo } from './reino';

/** A escadaria de entrada da estrutura (no local da região), partindo do chão na altura `chao`. Null na escondida. */
export function escadariaDaEntrada(e: Pick<EstruturaDoMundo, 'id' | 'x' | 'y' | 'largura' | 'altura' | 'tipo' | 'escondida'>, chao: number, r: RegrasDosAndares = BALANCE_PADRAO.mundo.andares): Escadaria | null {
  if (e.escondida) return null;
  const { porta } = portaDa(e);
  const comprimento = r.entrada.comprimento;
  const largura = r.subsolo.larguraDaEscadaria;
  const sobe = e.tipo === 'torre';
  return {
    papel: 'entrada', forma: formaDaEntrada(r, e.tipo), ref: e.id, estrutura: { tipo: e.tipo, ox: e.x - porta.x, oy: e.y - porta.y - comprimento, largura: e.largura, altura: e.altura },
    x: porta.x, y: porta.y + comprimento, dx: 0, dy: -1, comprimento, largura,
    chao, fim: Math.max(0, chao + (sobe ? 1 : -1) * r.entrada.desnivel),
  };
}
