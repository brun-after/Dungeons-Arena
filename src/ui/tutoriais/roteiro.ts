import { maestrias } from '../../progression/maestria-classe';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Licao, Tema } from './licoes';
import { bancadaDeTreino } from './bancada';

export interface Pedido {
  seletor: string;
  nome: string;
  mensagem: string;
  concluir?: boolean;
}

export function roteiroMenu(ctx: ContextoSimulacao, tema: Tema, aula: Licao, atualizar: () => void) {
  const { alvo } = aula;
  if (alvo !== 'habilidades' && alvo !== 'itens' && alvo !== 'ficha' && alvo !== 'alquimia' && alvo !== 'pausa') return;
  const aba = alvo;
  const nomes = { habilidades:'Habilidades', itens:'Itens', ficha:'Ficha', alquimia:'Criar', pausa:'Pausa' };
  let feito = false;
  let abriuCarta = false;
  let exemplo: ReturnType<typeof bancadaDeTreino> | undefined;
  function pedido(mochila: HTMLDialogElement | null): Pedido | null {
    if (feito) return null;
    if (aba === 'pausa') {
      return mochila ? { seletor:'.modal-fechar', nome:'Fechar a mochila', mensagem:'Feche o menu do personagem' }
        : { seletor:'.botao-pausa', nome:'Pausa', mensagem:'Abra a pausa e volte com Continuar', concluir:true };
    }
    if (!mochila) return { seletor:'.botao-mochila', nome:'Menu', mensagem:'Abra o menu do personagem' };
    const pagina = mochila.dataset.pagina;
    const chave = (id: string, nome: string, mensagem: string, concluir = false): Pedido =>
      ({ seletor:'[data-chave="' + id + '"]', nome, mensagem, concluir });
    if (pagina !== aba && !(aba === 'itens' && pagina === 'equipamentos')) {
      return chave('aba-' + aba,nomes[aba],'Abra ' + nomes[aba]);
    }
    if (aba === 'itens') return chave('secao-equipamentos','Equipamentos','Veja as peças em uso',true);
    if (aba === 'ficha') {
      const estilo = ctx.conteudo.estilos.get(tema)?.find(e => e.id === aula.id);
      const atributo = estilo && Object.keys(estilo.pesos)[0];
      const seletor = atributo ? '[data-chave="dica-' + atributo + '"]' : '.botao-dica';
      return { seletor, nome:'?', mensagem:'Toque em ? para ver o atributo', concluir:true };
    }
    if (aba === 'habilidades') {
      if (aula.id === 'maestria') {
        if (mochila.querySelector('.maestria-classe')) return null;
        const cartas = mochila.querySelectorAll<HTMLElement>('.cartas-em-uso .cartao-habilidade[data-habilidade], .grimorio-conhecidas .cartao-habilidade[data-habilidade]');
        const carta = Array.from(cartas).find(c => maestrias.has(c.dataset.habilidade ?? '') && c.getClientRects().length);
        if (carta?.dataset.habilidade) return chave('abrir-' + carta.dataset.habilidade, 'Carta de classe', 'Abra a carta com +', true);
        return null;
      }
      if (abriuCarta && mochila.querySelector('.ver-golpe')) {
        return { seletor:'.ver-golpe', nome:'Ver em ação', mensagem:'Assista e feche o treino', concluir:true };
      }
      return { seletor:'.cartas-em-uso .abrir-carta[aria-expanded="false"], .cartao-habilidade:not(.aberta) .abrir-carta',
        nome:'Abrir carta (+)', mensagem:'Expanda a carta com +' };
    }
    const objetivo = aula.id === 'pocoes' ? 'Poções' : aula.somenteMundo ? 'Portais' : 'Magias';
    const nome = objetivo === 'Magias' ? 'Habilidade' : objetivo === 'Poções' ? 'Poção' : 'Portal';
    const selecionado = mochila.querySelector('.escolha-alquimia [aria-pressed="true"]');
    if (!selecionado) return chave('criar-' + objetivo,nome,'Escolha ' + nome, !aula.exemplo && objetivo !== 'Poções');
    if (selecionado.getAttribute('data-chave') !== 'criar-' + objetivo || (!aula.exemplo && objetivo !== 'Poções')) {
      return chave('trocar-objetivo','Trocar objetivo','Volte às opções de Criar');
    }
    if (objetivo === 'Poções') return chave('filtro-preparo','Só com ingredientes','Filtre as receitas possíveis',true);
    const conteudo = mochila.querySelector('.conteudo-alquimia');
    if (!aula.exemplo || !conteudo) return chave('aba-alquimia','Criar','Reabra Criar');
    exemplo ??= bancadaDeTreino(ctx,aula.exemplo,aula.id === 'feridas',atualizar);
    if (exemplo.caixa.parentElement !== conteudo) conteudo.append(exemplo.caixa);
    const passo = exemplo.proximo();
    if (!passo) return null;
    const seletor = '.guia-bancada [data-chave="' + passo + '"]';
    const nomePeca = mochila.querySelector(seletor)?.textContent.trim() || 'ingrediente';
    return { seletor, nome:nomePeca, mensagem:passo === 'conferir-risco' ? 'Confira os dois resultados' :
      passo.startsWith('orbe-') ? 'Toque em ' + nomePeca : 'Encaixe ' + nomePeca };
  }
  return {
    pedido,
    ativar(p: Pedido) {
      if (p.concluir) feito = true;
      if (p.seletor.includes('.abrir-carta')) abriuCarta = true;
    },
    destruir() { exemplo?.caixa.remove(); },
  };
}
