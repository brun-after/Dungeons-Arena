import type { Celula } from '../../core/comandos';
import type { EventoExtraordinario, EventoSimulacao } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import type { Elemento } from '../elementos';
import { materiaisDaReceita, type Receita } from './receita';
import type { RegrasAlquimia } from './regras';

export type Extraordinaria = keyof RegrasAlquimia['extraordinarias'];
interface FormulaExtraordinaria {
  nome: string;
  partes: readonly string[];
  runa: Elemento;
  material?: string;
}

export const EXTRAORDINARIAS: Record<Extraordinaria, FormulaExtraordinaria> = {
  floresta: { nome: 'Floresta Faminta', partes: ['prisao_terra', 'dreno_trevas'], runa: 'trevas' },
  supernova: { nome: 'Coração de Supernova', partes: ['projetil_fogo'], material: 'filacterio_rachado', runa: 'fogo' },
  retorno: { nome: 'Retorno Celestial', partes: ['investida_fisico', 'explosao_sagrado'], runa: 'sagrado' },
  pacto: { nome: 'Pacto de Sangue', partes: ['projetil_fisico', 'cura_sagrado'], runa: 'trevas' },
  fortaleza: { nome: 'Fortaleza Viva', partes: ['invocar_terra', 'muro_terra'], runa: 'terra' },
  coroa: { nome: 'Coroa do Inverno', partes: ['chuva_gelo', 'nova_fisico'], runa: 'gelo' },
};

const chaves = Object.keys(EXTRAORDINARIAS) as Extraordinaria[];

/** A propriedade pertence ao par que conduz a magia. O eco pode acompanhar,
 * mas não substitui nenhuma parte. A infusão de fogo exige uma única skill. */
export function candidataExtraordinaria(receita: Receita): Extraordinaria | undefined {
  const partes = receita.partes.slice(0, 2);
  return chaves.find(chave => {
    const regra = EXTRAORDINARIAS[chave];
    return partes.length === regra.partes.length && regra.partes.every(p => partes.includes(p))
      && (!regra.material || materiaisDaReceita(receita).includes(regra.material));
  });
}

export function sinalExtraordinario(saida: EventoSimulacao[], tick: number, ator: Pick<Entidade, 'id'>,
  tipo: Extraordinaria, fase: EventoExtraordinario['fase'], de: Celula, ate: Celula, duracaoMs: number, raio = 0): void {
  saida.push({
    t: 'extraordinaria', tick, fonteId: ator.id, tipo, fase, x: de.x, y: de.y, destinoX: ate.x, destinoY: ate.y, duracaoMs, raio,
    ...('id' in de && typeof de.id === 'string' && { origemId: de.id }),
    ...('id' in ate && typeof ate.id === 'string' && { destinoId: ate.id }),
  });
}
