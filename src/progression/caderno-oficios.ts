import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ehObjeto } from '../core/validar';
import { vivo, type Bolsa, type Entidade, type ItemNaMochila } from '../entities/entidade';
import { conheceReceita, receitasPocoes } from './receitas-pocao';
import { ferreiroAberto, PREFIXO_RECEITA } from './moldes';
import { obras, chaveObra, suporte } from './obras-forja';
import { custoObra } from './bigorna';
import { nomeDaBase, raridadeDaBase } from './estacoes';
import { segredos, lembrada } from './ligas';
import { guardarItem, recusarItem } from './inventario';
import { emCombate } from './buffs';
import dados from '../data/obras-forja.json';

type Ctx=Pick<ContextoSimulacao,'conteudo'|'balance'>;
type Meta={nome:string;local:string;ouro:number;materiais:{item:string;qtd:number}[]};
export type Caderno={moldes?:string[];favoritas?:string[];meta?:string;deposito?:Record<string,number>};
export type Anotacao={t:'caderno';op:'registrar'|'desmontar'|'seguir'|'favorita';id:string;antes?:string};
export function projetos(ctx:Ctx,b:Bolsa) {
  return [
    ...[...obras.keys()].filter(id=>!segredos.includes(id) || lembrada(b,id)),
    ...[...ctx.conteudo.forja.keys()].map(id=>'loja_'+id),
    ...[...receitasPocoes.keys()].filter(id=>conheceReceita(b,id)).map(id=>'ervas_'+id),
    ...[...ctx.conteudo.moldes.keys()].filter(id=>b.projetosOficio?.moldes?.includes(id) || b.mochila.some(i=>i.itemId===PREFIXO_RECEITA+id)).map(id=>'molde_'+id),
  ];
}
export function objetivo(ctx:Ctx,b:Bolsa,id:string):Meta|undefined {
  const p=obras.get(id);
  if (p && (!segredos.includes(id) || lembrada(b,id))) {
    const r=custoObra(p);
    const base=raridadeDaBase(p.grau)?' · base '+nomeDaBase(p.grau):'';
    return {nome:p.nome,local:(dados.estacoes[p.estacao-1]?.nome??'Ferreiro')+base,ouro:r.ouro,materiais:Array.from(r.materiais,([item,qtd])=>({item,qtd}))};
  }
  if (id.startsWith('loja_')) {
    const r=ctx.conteudo.forja.get(id.slice(5));
    if (r) return {nome:r.nome,local:r.oficio??'Loja',ouro:r.ouro,materiais:r.entrada};
  } else if (id.startsWith('ervas_')) {
    const r=receitasPocoes.get(id.slice(6));
    if (r && conheceReceita(b,r.itemId)) return {nome:ctx.conteudo.itens.get(r.itemId)?.nome??r.itemId,local:'Preparo de poções',ouro:0,materiais:r.ingredientes.map(i=>({item:i.id,qtd:i.qtd}))};
  } else if (id.startsWith('molde_')) {
    const r=ctx.conteudo.moldes.get(id.slice(6));
    if (r) {
      const materiais=[...r.materiais];
      if (r.runa) materiais.push({item:'runa_'+r.runa,qtd:1});
      if (!b.projetosOficio?.moldes?.includes(r.id)) materiais.push({item:PREFIXO_RECEITA+r.id,qtd:1});
      return {nome:r.nome,local:'Ferreiro · '+(r.segunda?'duas peças':'uma peça'),ouro:r.ouro,materiais};
    }
  }
  return undefined;
}

export function lerCaderno(ctx:Ctx,b:Bolsa,v:unknown) {
  if (!ehObjeto(v)) return;
  const c:Caderno={};
  if (Array.isArray(v.moldes)) c.moldes=[...new Set(v.moldes.filter((i):i is string=>typeof i==='string' && ctx.conteudo.moldes.has(i)))];
  if (typeof v.meta==='string' && objetivo(ctx,b,v.meta)) c.meta=v.meta;
  if (Array.isArray(v.favoritas)) c.favoritas=[...new Set(v.favoritas.slice(0,256).filter((i):i is string=>typeof i==='string' && !!objetivo(ctx,b,i)))];
  b.projetosOficio=c;
}

function qtd(itens:ItemNaMochila[],item:string) {
  return itens.reduce((n,i)=>n+(i.itemId===item && i.ref===null?i.qtd:0),0);
}
export function consultarDeposito(ctx:Ctx,b:Bolsa,itens:ItemNaMochila[]) {
  const c=b.projetosOficio;
  if (!c?.meta) return;
  const meta=objetivo(ctx,b,c.meta);
  if (!meta) return;
  c.deposito=Object.fromEntries(meta.materiais.map(({item})=>[item,qtd(itens,item)]));
}
export function faltam(b:Bolsa,m:Meta) {
  return m.materiais.map(({item,qtd:n})=>{
    const mochila=qtd(b.mochila,item);
    const retirar=Math.min(Math.max(0,n-mochila),b.projetosOficio?.deposito?.[item]??0);
    return {item,mochila,retirar,total:n,obter:Math.max(0,n-mochila-retirar)};
  });
}
export function recuperar(ctx:Ctx,i:ItemNaMochila) {
  if (i.ref!==null || i.qtd!==1) return;
  const id=ctx.conteudo.itens.get(i.itemId)?.obra;
  const p=id && obras.get(id);
  if (!p || i.itemId!==chaveObra(p.id)) return;
  const item=suporte[p.grau-1];
  if (item) return {item,qtd:Math.floor((p.grau+1)/2)};
  return undefined;
}

export function anotar(s:EstadoJogo,ctx:ContextoSimulacao,j:Entidade,cmd:Anotacao,out:EventoSimulacao[]) {
  const b=j.bolsa;
  if (!b || !vivo(j)) return false;
  const c=b.projetosOficio??{};
  const {op,id}=cmd;
  if (op==='seguir' || op==='favorita') {
    if (!objetivo(ctx,b,id)) return false;
    if (op==='seguir') {
      if (c.meta===id) delete c.meta;
      else c.meta=id;
      delete c.deposito;
    } else c.favoritas=c.favoritas?.includes(id)?c.favoritas.filter(k=>k!==id):[id,...(c.favoritas??[])];
  } else {
    if (!ferreiroAberto(s,j) || emCombate(s,ctx,j)) return false;
    const i=b.mochila.find(i=>i.invId===id);
    if (!i || i.itemId!==cmd.antes || i.ref!==null || i.qtd<1) return false;
    if (op==='registrar') {
      const chave=i.itemId.slice(PREFIXO_RECEITA.length);
      if (!i.itemId.startsWith(PREFIXO_RECEITA) || !ctx.conteudo.moldes.has(chave) || c.moldes?.includes(chave)) return false;
      c.moldes=[...(c.moldes??[]),chave];
      if (--i.qtd===0) b.mochila=b.mochila.filter(e=>e!==i);
    } else {
      const r=recuperar(ctx,i);
      const mat=r && ctx.conteudo.itens.get(r.item);
      if (!r || !mat) return false;
      const copia={...b,mochila:b.mochila.filter(e=>e!==i).map(e=>({...e}))};
      if (!guardarItem(copia,mat,r.qtd,ctx.balance.inventario)) {
        recusarItem(j,'mochila_cheia',s.tick,out);
        return false;
      }
      b.mochila=copia.mochila;
      b.proximoInv=copia.proximoInv;
    }
  }
  b.projetosOficio=c;
  return true;
}
