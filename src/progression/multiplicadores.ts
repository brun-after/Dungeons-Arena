import type { ContextoSimulacao } from '../core/contexto';
import type { Item } from './itens';

export const referenciaDano = (invId: string) => 'equip:' + invId;

export function multiplicadoresDoItem(item: Pick<Item, 'tipo' | 'slotPadrao' | 'nivelMinimo' | 'raridade'>, balance: ContextoSimulacao['balance']): { danoPct: number; defesaPct: number } {
  const r = balance.itensGerados;
  if (item.tipo !== 'equipamento' || !item.slotPadrao) return { danoPct: 0, defesaPct: 0 };
  const nivel = Math.max(1, item.nivelMinimo);
  const poder = r.multiplicador[item.raridade];
  // Só a parcela ofensiva desacelera. A defesa conserva a curva anterior.
  const niveis = Math.min(nivel, r.nivelDanoLinear) + Math.max(0, nivel - r.nivelDanoLinear) * r.danoAposLinear;
  const dano = niveis * poder * r.danoPorNivelPct * (r.pesoPorSlot[item.slotPadrao] ?? 0) / 100;
  const arred = (v: number) => Math.round(v * 10) / 10;
  return {
    danoPct: Math.min(r.tetoDanoPct, arred(dano)),
    defesaPct: arred((nivel * poder * r.defesaPorNivelPct * (r.defesaPorSlot[item.slotPadrao] ?? 0)) / 100),
  };
}
