import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { Item } from './itens';
import { SLOTS_DE_EQUIPAMENTO } from '../modos/modo';
import dados from '../data/obras-forja.json';
import { linhaDaPeca } from './obras-forja';

export interface PoderDeItem { id: string; nome: string; item: Item; familia: number; recarga: number }
export function ativasEquipadas(j: Entidade, ctx: ContextoSimulacao): PoderDeItem[] {
  const poderes: PoderDeItem[] = [];
  const eq = j.bolsa?.equipamento;
  if (!eq) return poderes;
  for (const slot of SLOTS_DE_EQUIPAMENTO) {
    const inv = eq[slot];
    if (!inv?.itemId.includes('sig_')) continue;
    const item = ctx.conteudo.itens.get(inv.itemId);
    const selo = item?.inscricoes?.[0];
    if (!item || !selo || selo.grau !== 5 || linhaDaPeca(item) !== 0) continue;
    const nome = dados.familias[selo.familia]?.encantos[0]?.efeitos[4]?.split(':')[0];
    const id = 'poder_' + String(selo.familia);
    if (!nome || ![0, 1, 2, 3, 9].includes(selo.familia) || poderes.some(p => p.id === id)) continue;
    poderes.push({ id, nome, item, familia: selo.familia, recarga: 18000 });
    if (poderes.length >= 3) break;
  }
  return poderes;
}
