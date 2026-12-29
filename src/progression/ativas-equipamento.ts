import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { Item } from './itens';
import { SLOTS_DE_EQUIPAMENTO } from '../modos/modo';
import dados from '../data/obras-forja.json';
import { linhaDaPeca, obras } from './obras-forja';

const poderesDasObras: Record<string, string> = { F03: 'Lascas', F10: 'Corrente', F19: 'Arpéu', F45: 'Titã', F48: 'Travessia', F51: 'Salto celeste', F57: 'Marcar instante', F59: 'Pacto', F38: 'Varredura',
  F07: 'Crescente', F14: 'Farol', F20: 'Discos', F23: 'Muda', F27: 'Réplica', F31: 'Satélite', F35: 'Viúva', F36: 'Catedral', F53: 'Vulto' };
export interface PoderDeItem { id: string; nome: string; item: Item; familia: number; recarga: number }
export function poderesDisponiveis(j: Entidade, ctx: ContextoSimulacao): PoderDeItem[] {
  const poderes: PoderDeItem[] = [];
  const eq = j.bolsa?.equipamento;
  if (!eq) return poderes;
  for (const slot of SLOTS_DE_EQUIPAMENTO) {
    const inv = eq[slot];
    if (!inv || (!inv.itemId.includes('sig_') && !inv.itemId.includes('obra_'))) continue;
    const item = ctx.conteudo.itens.get(inv.itemId);
    if (!item) continue;
    const obra = item.obra && obras.get(item.obra);
    if (obra && poderesDasObras[obra.id]) {
      const n = Number(obra.id.slice(1));
      const familia = n < 16 ? n + 100 : n;
      const id = 'poder_' + String(familia);
      if (!poderes.some(p => p.id === id)) poderes.push({ id, nome: poderesDasObras[obra.id] ?? obra.nome, familia, recarga: obra.recarga * 1000, item });

    }
    const selo = item.inscricoes?.[0];
    const linha = linhaDaPeca(item);
    if (!selo || selo.grau !== 5 || linha<0 || linha>9) continue;
    const nome = dados.familias[selo.familia]?.encantos[linha]?.efeitos[4]?.split(':')[0];
    const familia = linha===0 ? selo.familia : 200+linha*16+selo.familia;
    const id = 'poder_' + String(familia);
    if (!nome || poderes.some(p => p.id === id)) continue;
    poderes.push({ id, nome, item, familia, recarga: 18000 });

  }
  const preferencias = j.bolsa?.prioridadeItens;
  if (preferencias) {
    const indice = (p: PoderDeItem) => {
      const i = preferencias.indexOf(p.id);
      return i<0 ? 3 : i;
    };
    poderes.sort((a,b) => indice(a)-indice(b));
  }
  return poderes;
}
export function ativasEquipadas(j: Entidade,ctx: ContextoSimulacao) {
  return poderesDisponiveis(j,ctx).slice(0,3);
}
export function priorizarItem(j: Entidade,ctx: ContextoSimulacao,id:string) {
  if (!j.bolsa) return;
  const ids = poderesDisponiveis(j,ctx).map(p => p.id);
  if (!ids.includes(id)) return;
  j.bolsa.prioridadeItens = [id,...ids.filter(p => p!==id).slice(0,2)];
}
