import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { criarRng, hashTexto } from '../core/rng';
import type { Bolsa, Entidade } from '../entities/entidade';
import { clonarBolsa } from '../entities/clonar-bolsa';
import { FAMILIAS_DE_ARMA } from './armas';
import { equipamentoDe, escolaDe } from './origens-loot';
import { lojaAberta } from './loja';
import { guardarItem, recusarItem } from './inventario';
import { nivelDaFase } from './sorteio-pecas';
import { referencia } from './precos';
import type { Item } from './itens';

export type Servico = 'encomenda'|'desmontar'|'escriba'|'trofeu';
export function nivelBanca(ctx:ContextoSimulacao,loja:ObjetoNoMundo) {
  return Math.max(1,(loja.nivelVitrine ?? nivelDaFase(ctx))-1);
}

export function recuperacao(item:Item,b:Bolsa) {
  if(!/^(ib|gi)_/.test(item.id) || item.tipo!=='equipamento' || item.raridade==='ultima') return null;
  const pct = { comum:15,incomum:20,raro:25,epico:30,lendario:35 }[item.raridade];
  const centesimos = (b.sucata ?? 0)+pct*(7+Math.floor(item.nivelMinimo/10));
  return { qtd:Math.floor(centesimos/100), resto:centesimos%100 };
}

export function livrosParaEstudo(ctx:ContextoSimulacao,b:Bolsa,alvo:Item) {
  const escola = escolaDe(alvo);
  const livros = new Set<string>();
  for(const m of b.mochila){
    const i = ctx.conteudo.itens.get(m.itemId);
    if(i?.dropavel && i.ensina && i.id!==alvo.id && !m.ref && escolaDe(i)===escola) livros.add(i.id);
    if(livros.size===3) break;
  }
  return [...livros];
}

export function tirarMaterial(b:Bolsa,id:string) {
  const k = b.mochila.findIndex(m=>m.itemId===id && !m.ref && m.qtd>=1);
  const m = b.mochila[k];
  if(!m) return false;
  if(--m.qtd===0) b.mochila.splice(k,1);
  return true;
}

// O servidor refaz todos os custos e só efetiva a transação completa.
export function atenderServico(estado:EstadoJogo,ctx:ContextoSimulacao,e:Entidade,servico:Servico,alvo:string,saida:EventoSimulacao[],insumos?:string[]) {
  const falhar = (m:MotivoItem)=>{ recusarItem(e,m,estado.tick,saida); };
  const loja = lojaAberta(estado,e);
  if(!loja || !ctx.modo.sobrevivencia.estudoAvanca) { falhar('loja_fechada'); return; }
  if(!e.bolsa) { falhar('sem_mochila'); return; }
  if(loja.ref!==null && loja.ref!=='ferreiro' && !(loja.ref==='mercado' && servico==='escriba')) { falhar('loja_fechada'); return; }
  const b = clonarBolsa(e.bolsa);
  const nivel = nivelBanca(ctx,loja);
  let preco = 0;
  let qtd = 1;
  let resultado: string;
  if(servico==='encomenda'){
    const familia = FAMILIAS_DE_ARMA.find(f=>f===alvo);
    if(!familia || (b.abatesLoot ?? 0)<60) { falhar('fora_do_estoque'); return; }
    const rng = criarRng(hashTexto([b.personagemId,b.encomendas ?? 0,alvo,nivel].join('/')));
    const id = equipamentoDe(ctx,rng,nivel,'comum',familia);
    if(!id) { falhar('nao_encontrado'); return; }
    preco = referencia(nivel);
    if(!tirarMaterial(b,'minerio_ferro')) { falhar('sem_material'); return; }
    resultado = (b.encomendas ? '' : 'vinc_') + id;
    b.encomendas = (b.encomendas ?? 0)+1;
  } else if(servico==='desmontar'){
    const k = b.mochila.findIndex(m=>m.invId===alvo);
    const m = b.mochila[k];
    const item = m && ctx.conteudo.itens.get(m.itemId);
    const r = item && recuperacao(item,b);
    if(!r || m.ref || m.qtd!==1 || insumos?.[0]!==m.itemId) { falhar('nao_encontrado'); return; }
    b.mochila.splice(k,1);
    b.sucata = r.resto;
    qtd = r.qtd;
    resultado = 'minerio_ferro';
  } else if(servico==='escriba'){
    const livro = ctx.conteudo.itens.get(alvo);
    if(!livro?.dropavel || !livro.ensina || !['incomum','raro'].includes(livro.raridade)) { falhar('nao_encontrado'); return; }
    const livros = livrosParaEstudo(ctx,b,livro);
    if(livros.length!==3 || livros.some((id,k)=>id!==insumos?.[k] || !tirarMaterial(b,id)) || !tirarMaterial(b,'cristal_arcano')) { falhar('sem_material'); return; }
    preco = Math.round(referencia(livro.nivelMinimo)*1.2);
    resultado = 'vinc_'+alvo;
  } else {
    if(!Object.hasOwn(b.trofeus ?? {},alvo) || (b.trofeus?.[alvo] ?? 0)<6) { falhar('sem_material'); return; }
    if(b.trofeus) Reflect.deleteProperty(b.trofeus,alvo);
    preco = referencia(nivel);
    resultado = 'vinc_'+alvo;
  }
  const item = ctx.conteudo.itens.get(resultado);
  if (!item) { falhar('nao_encontrado'); return; }
  if (b.ouro<preco) { falhar('sem_ouro'); return; }
  if (!guardarItem(b,item,qtd,ctx.balance.inventario)) { falhar('mochila_cheia'); return; }
  b.ouro-=preco;
  Object.assign(e.bolsa,b);
  saida.push({t:'comprou',tick:estado.tick,id:e.id,itemId:resultado,preco});
}
