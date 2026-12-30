import { armaNaMao, temFamiliaridade } from '../progression/armas';
import { familiasEmPortugues } from '../progression/origens-loot';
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
  if (item?.arma && j.bolsa && item.slotPadrao==='arma_principal') {
    const familia = ctx.conteudo.armas.familias.get(item.arma);
    const natural = ctx.conteudo.armas.naturalDaClasse.get(j.bolsa.classeId);
    if (familia && natural) {
      const atual = temFamiliaridade(ctx,j);
      const secundaria = armaNaMao(ctx,j,'arma_secundaria')?.familia;
      const principal = armaNaMao(ctx,j,'arma_principal')?.familia;
      const aceita = ctx.conteudo.armas.porFamilia[natural].maos==='qualquer';
      const efeito = (nova:boolean) => nova===atual ? nova?'mantém afinidade':'sem afinidade' :
        nova?'recupera afinidade':'perde afinidade';
      indicador.title+=' · '+familiasEmPortugues[familia]+' · Principal '+efeito(familia===natural || (aceita && secundaria===natural));
      if (!item.id.startsWith('viagem_')) indicador.title+=' · Secundária '+efeito(principal===natural || (aceita && familia===natural));
      if (j.bolsa.classeId==='necromante') indicador.title+=' · Vida e dano dos servos preservados';
    }
  }
  indicador.setAttribute('role', 'img');
  indicador.setAttribute('aria-label', indicador.title);
  if (comparacao) indicador.append(icone(comparacao > 0 ? 'seta_cima' : 'seta_baixo'));
  else indicador.textContent = '=';
  return indicador;
}
