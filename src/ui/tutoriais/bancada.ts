import type { ContextoSimulacao } from '../../core/contexto';
import type { Receita } from '../../combat/fusao/receita';
import { criarJogador } from '../../entities/fabrica';
import { desenharAlquimia } from '../alquimia/bancada';
import { bancadaVazia } from '../alquimia/bancada-estado';
import { elemento as el } from '../menu-acessivel';

// Mesmo círculo e mesma prévia da mochila, com inventário descartável e sem conexão com a partida.
export function bancadaDeTreino(ctx: ContextoSimulacao, receita: Receita, risco: boolean, atualizar: () => void) {
  const classe = ctx.conteudo.classes.get('mago');
  if (!classe) throw new Error('Modelo do treino indisponível');
  const jogador = criarJogador(classe,'exemplo',3,6,ctx.balance);
  const bolsa = jogador.bolsa;
  if (!bolsa) throw new Error('Treino sem inventário');
  bolsa.conhecidas = receita.partes.map(id => ({ id,rank:1,caminhos:[] }));
  bolsa.compreensao = Object.fromEntries(receita.partes.map(id => [id,60]));
  const material = receita.material;
  const runa = receita.runas[0] && 'runa_' + receita.runas[0];
  bolsa.mochila = [material,runa].filter((id): id is string => !!id)
    .map(itemId => ({ itemId, invId:itemId, qtd:1, ref:null }));
  const b = bancadaVazia();
  // Reconstitua as etapas anteriores inclusive ao entrar por uma nota de atualização.
  const prontas = risco || runa ? receita.partes.length : receita.partes.length - 1;
  for (const [i,id] of receita.partes.slice(0,prontas).entries()) b.vertices[i] = id;
  if (risco) {
    if (material) b.materiais.push(material);
    if (runa) b.runas.push(runa);
  }
  const caixa = el('section','guia-bancada');
  let conferiu = false;
  function proximo() {
    if (risco) return conferiu ? null : 'conferir-risco';
    for (const id of receita.partes) if (!b.vertices.includes(id)) return 'orbe-' + id;
    if (material && !b.materiais.includes(material)) return 'peca-' + material;
    if (runa && !b.runas.length) return 'peca-' + runa;
    return null;
  }
  function desenhar() {
    const aux = el('div','');
    desenharAlquimia(aux,jogador,ctx,() => {},b,() => { desenhar(); atualizar(); });
    const mesa = aux.querySelector<HTMLElement>('.bancada-alquimia');
    const bandeja = aux.querySelector<HTMLElement>('.bandeja-alquimia');
    if (!mesa || !bandeja) throw new Error('Bancada de exemplo indisponível');
    caixa.replaceChildren(mesa);
    if (material || runa) caixa.append(bandeja);
    // Nunca apresente a confirmação nem a ação de esvaziar uma bancada real durante o treino.
    const acoes = mesa.querySelector('.acoes-alquimia');
    const chance = acoes?.querySelector('.detalhe-item');
    acoes?.replaceChildren();
    const chave = proximo();
    if (risco) {
      if (chance) acoes?.append(chance);
      const comparar = el('button','botao-cabecalho','Comparar sucesso e falha');
      comparar.type = 'button';
      comparar.dataset.chave = 'conferir-risco';
      comparar.onclick = () => {
        conferiu = true;
        const resumo = el('div','guia-comparar');
        resumo.append(el('strong','','Sucesso'),el('p','','Você mantém as habilidades intactas e gasta as runas e os materiais. Depois do estudo, equipe a nova magia em Habilidades.'),
          el('strong','','Falha'), el('p','','As habilidades ficam feridas e perdem a compreensão. Você gasta as runas e mantém os materiais na mochila.'));
        comparar.replaceWith(resumo);
        atualizar();
        resumo.scrollIntoView({ block:'center' });
      };
      acoes?.append(comparar);
    } else if (!chave) {
      mesa.querySelector('.previa-alquimia')?.scrollIntoView({ block:'start' });
    }
    for (const btn of caixa.querySelectorAll<HTMLButtonElement>('button')) btn.disabled = btn.dataset.chave !== chave;
  }
  desenhar();
  return { caixa, proximo };
}
