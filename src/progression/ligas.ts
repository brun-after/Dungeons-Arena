import type { Bolsa } from '../entities/entidade';
import { obras, suporte } from './obras-forja';

// Ordem das operações da bancada. O código compacto também é validado ao receber a tentativa.
export const calores = ['Brasa rubra', 'Laranja vivo', 'Branco intenso'];
export const formas = ['Fio', 'Placa', 'Haste', 'Espiral', 'Malha'];
export const banhos = ['Água', 'Óleo', 'Ar'];
const tecnicas: Record<string, string> = {
  F02: '100', F04: '201', F05: '040', F06: '142', F08: '241', F15: '222', F22: '101', F26: '131',
  F37: '012', F41: '210', F42: '212', F43: '040', F44: '230', F46: '042', F50: '221',
  F54: '242', F55: '030', F56: '132', F57: '232', F58: '031', F59: '131', F60: '231',
  F09: '032', F11: '102', F12: '231', F16: '220', F34: '141', F38: '212', F39: '232', F49: '021',
  F07: '140', F14: '122', F17: '002', F18: '110', F20: '232', F21: '000', F23: '241',
  F24: '202', F25: '011', F27: '231', F28: '131', F30: '132', F31: '230', F32: '030',
  F35: '211', F36: '210', F53: '140',
  F01: '001', F03: '202', F10: '132', F13: '022', F29: '130', F33: '010',
  F40: '042', F47: '111', F52: '041', F19: '120', F45: '211', F48: '242', F51: '240',
};
export const segredos = ['F13', 'F29'];
export function lembrada(b: Bolsa, id: string) {
  const p = obras.get(id);
  if (!p) return false;
  return !!b.profissoes?.ferraria?.trabalhos['obra:' + id.toLowerCase() + (p.slot ? '_' + String(p.slot) : '') + '_' + String(p.grau)];
}
export function procedimento(id: string) {
  const p = obras.get(id);
  const tecnica = tecnicas[id];
  if (!p || !tecnica) return;
  return [suporte[p.grau - 1], p.ingrediente, tecnica].join('.');
}
export function pistas(id: string) {
  const codigo = tecnicas[id];
  if (!codigo) return '';
  return [calores[Number(codigo[0])], formas[Number(codigo[1])], banhos[Number(codigo[2])]].join(' · ');
}
export function investigar(liga: string, componente: string, opcoes: string) {
  const receita = [liga, componente, opcoes].join('.');
  const id = Object.keys(tecnicas).find(i => procedimento(i) === receita);
  if (id) return { id, dica: '' };
  const metal = Object.keys(tecnicas).filter(i => obras.get(i)?.ingrediente === componente && procedimento(i)?.startsWith(liga + '.'));
  if (!metal.length) return { dica: 'Esses materiais não formam uma liga conhecida. Experimente outro componente.' };
  const calor = metal.filter(i => tecnicas[i]?.startsWith(opcoes.slice(0,1)));
  if (!calor.length) return { dica: 'A liga é promissora. Ajuste a temperatura.' };
  return { dica: calor.some(i => tecnicas[i]?.startsWith(opcoes.slice(0,2))) ? 'A forma resistiu. Tente outra têmpera.' : 'A temperatura está certa. Experimente outra forma.' };
}
