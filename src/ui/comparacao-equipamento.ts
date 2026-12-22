import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { compararEquipamento } from '../progression/equipar-auto';
import type { Item } from '../progression/itens';
import { icone } from './icones';

export function indicadorDeEquipamento(ctx: ContextoSimulacao, j: Entidade | null | undefined, item?: Item): HTMLElement | null {
  if (!j) return null;
  const comparacao = compararEquipamento(ctx, j, item);
  if (comparacao === null) return null;
  const indicador = document.createElement('strong');
  indicador.className = 'comparacao-equipamento';
  indicador.dataset.resultado = comparacao > 0 ? 'melhor' : comparacao < 0 ? 'pior' : 'igual';
  indicador.title = comparacao > 0 ? 'Melhor que o equipado' : comparacao < 0 ? 'Pior que o equipado' : 'Equivalente ao equipado';
  indicador.setAttribute('role', 'img');
  indicador.setAttribute('aria-label', indicador.title);
  if (comparacao) indicador.append(icone(comparacao > 0 ? 'seta_cima' : 'seta_baixo'));
  else indicador.textContent = '=';
  return indicador;
}
