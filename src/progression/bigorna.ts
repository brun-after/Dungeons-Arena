import { ajustarSobrevida, seloDeSobrevida } from './sobrevida';
import { vinculado } from '../progression/viagem';
import { lembrada, procedimento, segredos } from './ligas';
import { forjaPortatil } from './bancadas';
import { emCombate } from './buffs';
import { alcanceDaBigorna, bancadaMaisProxima, raridadeDaBase } from './estacoes';
import { idEngastado, semEngastes } from './engaste';
import { tiroLivre } from '../combat/linha-de-tiro';
import { aleatorio } from '../core/rng';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { vivo, type Bolsa, type Entidade } from '../entities/entidade';
import dados from '../data/obras-forja.json';
import { guardarItem, recusarItem } from './inventario';
import { ferreiroAberto } from './moldes';
import { chaveObra, custoDaObra, idInscrito, linhaDaPeca, obras, suporte } from './obras-forja';
import { chanceProfissional, concluirTrabalho, maestria } from './profissoes';

export const obrasAtivas = dados.pecas.map(p => p.id);
export const selosDeArma = dados.familias.map((_, i) => i);
export const limites: Record<number, number>[] = [
  ...Array.from({length:10},()=>Object.fromEntries(selosDeArma.map(n=>[n,5]))),
];
export const familiasDaPeca = (linha: number) => Object.keys(limites[linha] ?? {}).map(Number);
export type Projeto = { obra: string; base: string | null; manual?: true; tecnica?: string; troca?: { sai: number; antes: string } };
type Plano = { item: string; ouro: number; grau: number; materiais: Map<string, number> };
export function plano(b: Bolsa, ctx: ContextoSimulacao, pedido: Projeto): Plano | null {
  const materiais = new Map<string, number>();
  const somar = (id: string, n: number) => { materiais.set(id, (materiais.get(id) ?? 0) + n); };
  if (pedido.tecnica !== undefined && (!pedido.manual || pedido.tecnica !== procedimento(pedido.obra))) return null;
  if (segredos.includes(pedido.obra) && !pedido.tecnica && !lembrada(b, pedido.obra)) return null;
  if (obrasAtivas.includes(pedido.obra)) {
    if (pedido.troca) return null;
    const p = obras.get(pedido.obra);
    if (!p) return null;
    const raridade = raridadeDaBase(p.grau);
    if (raridade) {
      const inv = b.mochila.find(i => i.invId === pedido.base && i.ref === null && i.qtd === 1);
      const base = inv && ctx.conteudo.itens.get(inv.itemId);
      if (!base || vinculado(base.id) || base.tipo !== 'equipamento' || base.raridade !== raridade || base.obra || base.inscricoes || semEngastes(base.id).materiais.length) return null;
    } else if (pedido.base !== null) return null;
    return custoObra(p);
  }
  const inv = b.mochila.find(i => i.invId === pedido.base);
  const p = inv && ctx.conteudo.itens.get(inv.itemId);
  if (!p || vinculado(p.id) || p.tipo !== 'equipamento') return null;
  if (pedido.obra === seloDeSobrevida(p.raridade)) {
    if (inv.ref !== null || inv.qtd !== 1 || pedido.manual || pedido.troca || !p.slotPadrao) return null;
    somar(pedido.obra, 1);
    return { item: p.id, grau: 1, ouro: 0, materiais };
  }
  const linha = linhaDaPeca(p);
  const familia = familiasDaPeca(linha).find(i => 'selo_' + String(i) === pedido.obra);
  if (familia === undefined) return null;
  const f = dados.familias[familia];
  if (!f) return null;
  const marcas = p.inscricoes?.slice() ?? [];
  const pos = marcas.findIndex(i => i.familia === familia);
  const troca = pedido.troca;
  const remover = troca ? marcas.findIndex(i => i.familia === troca.sai) : -1;
  if (troca && (p.id !== troca.antes || pos !== -1 || remover === -1 || pedido.manual)) return null;
  const grau = (marcas[pos]?.grau ?? 0) + 1;
  if (grau > (limites[linha]?.[familia] ?? 0) || grau > (pos === 0 ? 5 : 2)) return null;
  marcas[troca ? remover : pos === -1 ? marcas.length : pos] = { familia, grau };
  const livres = semEngastes(p.id);
  const inscrita = idInscrito(p.baseInscrita ?? livres.base, marcas);
  const item = livres.materiais.length ? idEngastado(livres.materiais, inscrita) : inscrita;
  if (!ctx.conteudo.itens.has(item)) return null;
  somar(f.material, grau);
  somar('pedra_runica', grau);
  return { item, grau, ouro: custoDaObra[grau - 1] ?? 0, materiais };
}

export function impedimento(b: Bolsa, p: Plano): MotivoItem | null {
  if (maestria(b, 'ferraria').grau < p.grau && p.grau > 1) return 'nivel_insuficiente';
  if (b.ouro < p.ouro) return 'sem_ouro';
  for (const [id, n] of p.materiais) {
    if (b.mochila.reduce((s, i) => s + (i.itemId === id && i.ref === null ? i.qtd : 0), 0) < n) return 'sem_material';
  }
  return null;
}

export function trabalharMetal(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, pedido: Projeto, saida: EventoSimulacao[]): boolean {
  const b = j.bolsa;
  const erro = (m: MotivoItem) => { recusarItem(j, m, estado.tick, saida); return false; };
  if (!b || !vivo(j)) return erro('loja_fechada');
  const exigida = obras.get(pedido.obra)?.estacao;
  if (forjaPortatil(j)) {
    if (j.acao || emCombate(estado, ctx, j)) return erro('preparo_em_combate');
  } else if (exigida || !ferreiroAberto(estado, j)) {
    if (ctx.modo.id !== 'mundo' || j.interacao || j.acao) return erro('loja_fechada');
    const bancada = bancadaMaisProxima(estado, j);
    if (!bancada || bancada.distancia > alcanceDaBigorna || (exigida && exigida !== bancada.numero) || !tiroLivre(estado, ctx, j, bancada)) return erro('nada_perto');
    if (emCombate(estado, ctx, j)) return erro('em_perigo');
  }
  const p = plano(b, ctx, pedido);
  const item = p && ctx.conteudo.itens.get(p.item);
  if (!p || !item) return erro('nao_encontrado');
  const motivo = impedimento(b, p);
  if (motivo) return erro(motivo);
  const copia = { ...b, mochila: b.mochila.map(i => ({ ...i })) };
  for (const i of copia.mochila) {
    if (i.ref !== null) continue;
    const n = p.materiais.get(i.itemId);
    if (!n) continue;
    const q = Math.min(i.qtd, n);
    i.qtd -= q;
    p.materiais.set(i.itemId, n - q);
  }
  copia.mochila = copia.mochila.filter(i => i.qtd > 0);
  const alvo = copia.mochila.find(i => i.invId === pedido.base);
  if (alvo) {
    alvo.itemId = item.id;
    if (pedido.obra === seloDeSobrevida(item.raridade)) alvo.ref = pedido.obra;
    else ajustarSobrevida(alvo, item);
  }
  else if (!guardarItem(copia, item, 1, ctx.balance.inventario)) return erro('mochila_cheia');
  const chave = p.item + ':' + (pedido.base ?? '');
  if (pedido.manual && b.ajusteMetal !== chave && aleatorio(estado.rng) * 100 >= chanceProfissional(b, 'ferraria', p.grau)) {
    b.ajusteMetal = chave;
    return erro('ajuste_metal');
  }
  delete b.ajusteMetal;
  b.mochila = copia.mochila;
  b.proximoInv = copia.proximoInv;
  b.ouro -= p.ouro;
  concluirTrabalho(b, 'ferraria', pedido.obra.toLowerCase() + (linhaDaPeca(item) > 0 ? '_' + String(linhaDaPeca(item)) : '') + '_' + String(p.grau), p.grau, true);
  saida.push({ t: 'forjou', tick: estado.tick, id: j.id, receita: pedido.obra, itemId: p.item });
  return true;
}

export function custoObra(p:(typeof dados.pecas)[number]):Plano {
  const materiais=new Map<string,number>();
  const somar=(id:string,n:number)=>{ materiais.set(id,(materiais.get(id)??0)+n); };
  if (p.id === 'F04') {
    somar('minerio_obsidiana',12);
    somar('nucleo_igneo',2);
    somar(p.ingrediente,1);
    somar('sal_de_fenda',3);
    somar('pocao_eclipse',1);
    return { item: chaveObra(p.id), grau:p.grau, ouro:5000, materiais };
  }
  somar(p.ingrediente, p.grau >= 4 ? 2 : 1);
  somar(suporte[p.grau - 1] ?? '', p.grau + 1);
  return { item: chaveObra(p.id), grau: p.grau, ouro: custoDaObra[p.grau - 1] ?? 0, materiais };
}
