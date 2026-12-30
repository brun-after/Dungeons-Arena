import type { Bolsa } from '../entities/entidade';
import type { ObjetoNoMundo } from '../core/estado';
import type { OpcoesLoja } from './loja';
import { catalogoLoot, familiasEmPortugues, escolaDe } from '../progression/origens-loot';
import { FAMILIAS_DE_ARMA } from '../progression/armas';
import { nivelBanca, livrosParaEstudo } from '../progression/servicos-loja';
import { referencia } from '../progression/precos';

export function confirmarServico(texto:string, confirmar:()=>void) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-cabecalho';
  botao.textContent = texto;
  botao.onclick = ()=>{
    if(botao.dataset.confirmar==='sim'){
      delete botao.dataset.confirmar;
      botao.textContent=texto;
      confirmar();
    } else {
      botao.dataset.confirmar='sim';
      botao.textContent='Confirmar · '+texto;
      botao.onblur=()=>{delete botao.dataset.confirmar;botao.textContent=texto;};
    }
  };
  return botao;
}

export function servicosDaLoja(o:OpcoesLoja,b:Bolsa,loja:ObjetoNoMundo,painel:HTMLElement,protegidos:string[]) {
  if(!o.ctx.modo.sobrevivencia.estudoAvanca) return;
  const ferreiro = loja.ref===null || loja.ref==='ferreiro';
  if(!ferreiro && loja.ref!=='mercado') return;
  const { ctx,emitir }=o;
  const nivel = nivelBanca(ctx,loja);
  const preco = referencia(nivel);
  const nome = (id:string)=>ctx.conteudo.itens.get(id)?.nome ?? id;
  const caixa = document.createElement('details');
  caixa.className = 'servicos-banca';
  const titulo = document.createElement('summary');
  titulo.textContent = ferreiro?'Encomendas e troféus':'Escriba · encomendar livro';
  caixa.append(titulo);
  if(ferreiro){
    const abates = Math.floor(b.abatesLoot ?? 0);
    const ajuda = document.createElement('p');
    ajuda.textContent=abates<60 ? 'Escolha a família após 60 abates equivalentes · '+String(abates)+'/60' :
      'Arma comum de nível '+String(nivel)+' · Modelo aleatório · 1 minério de ferro e '+String(preco)+' de ouro'+(b.encomendas?'':' · Primeira arma vinculada');
    caixa.append(ajuda);
    if(abates>=60){
      const escolha = document.createElement('select');
      escolha.setAttribute('aria-label','Família da encomenda');
      for (const f of FAMILIAS_DE_ARMA) escolha.add(new Option(familiasEmPortugues[f],f));
      const pedir=confirmarServico('Encomendar arma',()=>{emitir({t:'servicoLoja',servico:'encomenda',alvo:escolha.value});});
      pedir.disabled=b.ouro<preco || !b.mochila.some(m=>m.itemId==='minerio_ferro' && !m.ref) || protegidos.includes('minerio_ferro');
      caixa.append(escolha,pedir);
    }
    for(const [alvo,n] of Object.entries(b.trofeus ?? {})){
      const pedir=confirmarServico(nome(alvo)+' · Vinculado · '+String(n)+'/6 · '+String(preco)+' ouro',()=>{emitir({t:'servicoLoja',servico:'trofeu',alvo});});
      pedir.disabled=n<6 || b.ouro<preco;
      caixa.append(pedir);
    }
  }
  const livros = document.createElement('select');
  livros.setAttribute('aria-label','Livro de estudo');
  const previa = document.createElement('div');
  const montar=()=>{
    const alvo=ctx.conteudo.itens.get(livros.value);
    if(!alvo) return;
    const insumos=livrosParaEstudo(ctx,b,alvo);
    const custo=Math.round(1.2*referencia(alvo.nivelMinimo));
    previa.textContent='Cópia vinculada · '+String(custo)+' ouro + 1 cristal arcano + 3 livros diferentes da mesma escola. Serão consumidos '+(insumos.map(nome).join(', ') || '0 livros disponíveis')+'. ';
    const pedir=confirmarServico('Encomendar '+alvo.nome,()=>{emitir({t:'servicoLoja',servico:'escriba',alvo:alvo.id,insumos});});
    pedir.disabled=insumos.length!==3 || [...insumos,'cristal_arcano'].some(id=>protegidos.includes(id)) || b.ouro<custo || !b.mochila.some(m=>m.itemId==='cristal_arcano'&&!m.ref);
    previa.append(pedir);
  };
  const livrosOrdenados = [...catalogoLoot(ctx).livros].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  for(const livro of livrosOrdenados) livros.add(new Option(escolaDe(livro)+' · '+livro.nome,livro.id));
  livros.onchange=montar;
  montar();
  const sub = document.createElement('p');
  sub.textContent='Escriba · livros de estudo';
  caixa.append(sub,livros,previa);
  painel.append(caixa);
}
