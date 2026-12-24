import { hashTexto } from '../core/rng';
import catalogo from './itens.json';
import type { Item } from '../progression/itens';
import { lerIdEngastado } from '../progression/engaste';
import { lerIdFundido } from '../progression/fusao-elemental';
const iniciais = new Set(['espada_curta', 'cajado_aprendiz', 'arco_simples', 'tomo_aprendiz', 'bumerangue_madeira', 'ombreira_couro', 'nucleo_de_cobre']);
const proprios = new Set(catalogo.itens.filter(i => i.tipo === 'equipamento' && !iniciais.has(i.id)).map(i => i.id));
// A Retorta usa a arte dos porta-frascos sem trocar a arma nem o ataque básico.
const retortas = new Map([
  ['retorta_compressao', 'arma-cinturao~comum'],
  ['retorta_destilacao', 'arma-bandoleira~epica'],
  ['retorta_contencao', 'arma-alforje~comum'],
  ['retorta_fermentacao', 'arma-bandoleira~comum'],
  ['retorta_multiplicacao', 'arma-alforje~epica'],
]);
function original(id: string) {
  const semEngastes=lerIdEngastado(id)?.base ?? id;
  return lerIdFundido(semEngastes)?.base ?? semEngastes;
}
export function estiloDoEquipamento(item: Item): string {
  const estilo=item.peca?.estilo ?? item.estilo;
  if (estilo==='meme') return 'colorida';
  if (estilo==='simples') return 'medieval';
  return estilo ?? ['colorida','medieval','arcana'][hashTexto(original(item.id))%3] ?? 'medieval';
}
/** Identificador compartilhado entre mochila, aparência pública e modelo equipado. */
export function desenhoEquipado(item: Item): string {
  const id = desenhoBase(item);
  return item.base && item.forma && item.forma !== 'comum' && !id.startsWith('fixo-') ? id + '~' + item.forma : id;
}
function desenhoBase(item: Item): string {
  const fonte=original(item.id);
  const retorta = retortas.get(fonte);
  if (retorta) return retorta;
  if (proprios.has(fonte))
    return 'fixo-' + fonte;
  const icone = item.icone;
  const modelo = item.arma ?? item.base ?? (icone === 'livro' ? 'tomo' : icone);
  if (item.arma || item.slotPadrao === 'arma_principal' || modelo === 'tomo')
    return 'arma-' + modelo;
  const familia = estiloDoEquipamento(item);
  const tipo = item.slotPadrao === 'capa' ? 'capa' : icone === 'manopla' ? 'luvas' : icone === 'grevas' ? 'calca' : icone;
  return tipo + '-' + (tipo === 'coroa' && familia === 'arcana' ? 'medieval' : familia);
}
