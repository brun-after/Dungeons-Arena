import { acao, elemento as el } from './menu-acessivel';

export function buscaItens(bolsaPainel: HTMLElement,lista: HTMLElement,opcoes: {
  equipamento:boolean; soltar:boolean; busca:string; organizar:boolean; filtrar:(texto:string)=>void; alternar:()=>void;
}) {
  const barra = el('div','opcoes-ficha');
  const filtro = el('input','busca-item');
  filtro.type = 'search';
  filtro.dataset.chave = 'busca-item';
  filtro.placeholder = opcoes.equipamento ? 'Buscar peça' : 'Buscar na mochila';
  filtro.setAttribute('aria-label',filtro.placeholder);
  filtro.value = opcoes.busca;
  const vazio = el('p','detalhe-item','Nenhum item encontrado. Tente outro nome.');
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const filtrar = () => {
    opcoes.filtrar(filtro.value);
    for (const item of lista.querySelectorAll<HTMLElement>('.linha-item')) item.hidden = !normalizar(item.querySelector('.nome-item')?.textContent ?? '').includes(normalizar(filtro.value));
    vazio.hidden = !filtro.value || !!lista.querySelector('li:not([hidden])');
  };
  filtro.oninput = filtrar;
  filtrar();
  barra.append(filtro,acao(opcoes.organizar ? 'Concluir' : opcoes.soltar ? 'Organizar e soltar' : 'Organizar','organizar-itens', opcoes.alternar,opcoes.organizar));
  bolsaPainel.append(barra, vazio);
}
