// Marco 57 (28/11/2026, D-210): a entrada das estruturas do Mundo no exterior. Da frente (onde a estrada chega, a oeste
// da porta) uma escadaria desce rente à fachada, de oeste para leste, até o arco no pé dela (a torre sobe até a porta
// no alto); a caverna e a mina descem por uma rampa. Rente à fachada e para leste porque, no isométrico, quem desce
// para o norte anda para cima na tela e a descida some; para leste, ela se vê inteira. Quem chega ao fim (o arco) entra: é a metade de cima da mesma escada, e a de
// baixo fica do lado de dentro (a chegada do primeiro andar). A forma vem de `balance.mundo.andares.tipos`. Puro.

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
    papel: 'entrada', forma: formaDaEntrada(r, e.tipo), ref: e.id,
    x: porta.x - comprimento + 1, y: porta.y + 1 + (largura >> 1), dx: 1, dy: 0, comprimento, largura,
    chao, fim: Math.max(0, chao + (sobe ? 1 : -1) * r.entrada.desnivel),
  };
}
