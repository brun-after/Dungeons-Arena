import { hashTexto } from '../core/rng';
import type { Item } from './itens';
import { vinculado } from './viagem';

export const poderesEquipamento = {
  geada: { familia: 501, texto: 'Arco glacial · A cada 3 acertos básicos desta arma, congela até 3 inimigos por 0,8 s. Cada salto alcança 3 células.' },
  onda: { familia: 502, texto: 'Onda de impacto · A cada 3 acertos básicos desta arma, fere até 3 outros inimigos a até 2 células do alvo.' },
  amparo: { familia: 503, texto: 'Amparo · A cada 3 acertos básicos, protege por 3 s quem tem menos vida proporcional em até 4 células, incluindo você.' },
  fonte: { familia: 504, texto: 'Fonte viva · A cada 3 acertos básicos, cura quem tem menos vida proporcional em até 4 células, incluindo você.' },
} as const;
export type PoderEquipamento = keyof typeof poderesEquipamento;

export function poderDoEquipamento(item: Item): PoderEquipamento | null {
  if (item.tipo !== 'equipamento' || vinculado(item.id) || item.raridade === 'comum' || item.raridade === 'incomum') return null;
  if (item.arma || item.slotPadrao === 'arma_principal') {
    if (item.elemento === 'gelo') return 'geada';
    return !item.elemento && hashTexto(item.arma ?? item.base ?? item.id) % 3 === 0 ? 'geada' : 'onda';
  }
  if (item.slotPadrao === 'corpo') return 'amparo';
  if (item.slotPadrao === 'amuleto') return 'fonte';
  return null;
}
