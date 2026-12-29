import { acao, elemento as el } from '../menu-acessivel';
import { faltam, objetivo, projetos } from '../../progression/caderno-oficios';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Comando } from '../../core/comandos';
import type { Bolsa } from '../../entities/entidade';

const paineis = new WeakMap<(cmd: Comando) => void, { aberto: boolean; busca: string; id: string }>();

export function painelDeProjetos(pai:HTMLElement,b:Bolsa,ctx:ContextoSimulacao,emitir:(cmd:Comando)=>void) {
  const estado = paineis.get(emitir) ?? { aberto: false, busca: '', id: '' };
  paineis.set(emitir, estado);
  const c=b.projetosOficio;
  const meta=c?.meta;
  const atual=meta && objetivo(ctx,b,meta);
  const caixa=el('details','apoio-menu');
  caixa.append(el('summary','',atual?'Acompanhando · '+atual.nome:'Projetos e favoritos'));
  const ficha=el('div','oficio-filo');
  const campo=el('select','objetivo-obra');
  campo.setAttribute('aria-label','Projeto de profissão');
  const seletor=el('div','filtros-obras');
  const filtro=el('input');
  caixa.open = estado.aberto;
  filtro.value = estado.busca;
  filtro.type='search';
  filtro.placeholder='Buscar receita';
  filtro.setAttribute('aria-label','Filtrar projetos');
  const favorita=(id:string)=>!!c?.favoritas?.includes(id);
  const desenhar=()=>{
    ficha.replaceChildren();
    const id=campo.value;
    estado.id = id;
    const p=objetivo(ctx,b,id);
    if (!p) { ficha.append(el('p','','Nenhum projeto encontrado.')); return; }
    ficha.append(el('strong','',p.nome),el('small','',p.local));
    if (p.ouro) ficha.append(el('p','','Ouro · '+String(Math.min(p.ouro,b.ouro))+' / '+String(p.ouro)));
    for (const r of faltam(b,p)) {
      const nome=ctx.conteudo.itens.get(r.item)?.nome??r.item;
      ficha.append(el('p',r.mochila>=r.total?'linha-ressonante':'',nome+' · '+String(r.mochila)+' / '+String(r.total)+
        (r.retirar?' · retirar '+String(r.retirar):'')+(r.obter?' · obter '+String(r.obter):'')));
    }
    if (ctx.modo.id==='mundo') ficha.append(el('small','',id===meta && c?.deposito?'Banco consultado. Retire os materiais no banqueiro.':'Acompanhe esta receita para incluir o banco na contagem.'));
    const marcar=acao(favorita(id)?'Remover dos favoritos':'Favoritar','favoritar-projeto',()=>{ emitir({t:'caderno',op:'favorita',id}); });
    marcar.setAttribute('aria-pressed',String(favorita(id)));
    ficha.append(marcar,acao(id===meta?'Parar de acompanhar':'Acompanhar projeto','acompanhar-projeto',()=>{ emitir({t:'caderno',op:'seguir',id}); }));
  };
  const carregar=()=>{
    estado.busca = filtro.value;
    const selecao=campo.value || estado.id || meta;
    campo.replaceChildren();
    const lista=projetos(ctx,b).sort((a,b)=>Number(favorita(b))-Number(favorita(a)));
    const chave=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const busca=chave(filtro.value.trim());
    for (const id of lista) {
      const p=objetivo(ctx,b,id);
      if (!p || !chave(p.nome+' '+p.local).includes(busca)) continue;
      const o=el('option','',(favorita(id)?'Favorita · ':'')+p.nome+' · '+p.local);
      o.value=id;
      o.selected=id===selecao;
      campo.append(o);
    }
    desenhar();
  };
  filtro.addEventListener('input',carregar);
  campo.addEventListener('change',desenhar);
  caixa.addEventListener('toggle',()=>{ if (caixa.isConnected) estado.aberto = caixa.open; if (caixa.open) carregar(); });
  seletor.append(filtro,campo);
  caixa.append(seletor,ficha);
  pai.append(caixa);
}
