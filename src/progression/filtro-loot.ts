// O filtro de loot (06/12/2026, D-218). Onde o modo pede (`modo.loot.filtro`, o Mundo), pisar num item só o pega se
// ele entra no filtro do personagem; o resto fica no chão e é pego pela lista de loots próximos (o comando
// `pegarLoot`). O filtro vem do jogador (o comando `filtroLoot`, guardado no aparelho e reenviado pela tela) e, sem
// ele, vale o padrão de `balance.coletaLoot`:
// - magias que o personagem ainda não conhece (o livro);
// - equipamentos e armas de até `niveisAbaixo` níveis abaixo a `niveisAcima` acima do nível dele;
// - consumíveis, materiais e o resto, enquanto houver menos de `limite` do mesmo na mochila (o fragmento de portal,
//   até `limiteFragmento`).
// 14/12/2026 (D-228): com o equipar automático ligado (`equiparAuto`, o padrão), a peça que seria vestida sozinha (o
// lugar vazio ou melhor que a vestida, progression/equipar-auto.ts) entra no filtro fora da faixa de níveis, e a coleta
// a veste logo depois de guardar.
// Puro.

import { origemDoSaque } from '../combat/posse';
import type { ContextoSimulacao } from '../core/contexto';
import type { RegrasDaColetaDeLoot } from '../core/regras-loot';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ehObjeto } from '../core/validar';
import { vivo, type Entidade } from '../entities/entidade';
import { equiparAoColetar, lugarDoEquiparAuto, querEquiparAuto } from './equipar-auto';
import { aprenderReceita, conheceReceita } from './receitas-pocao';
import { empilha, guardarItem } from './inventario';
import type { Item } from './itens';
import { assinaturaDoLivro, assinaturasNaBolsa } from './livros-equivalentes';

/** O id do fragmento de portal (o mesmo de mundo/objetos-mundo.ts, sem puxar o Mundo para o núcleo). */
const FRAGMENTO = 'fragmento_portal';
const ID_LIVRO_RARO = 'livro_raro';

export interface FiltroDeLoot {
  /** Livros de magias que o personagem ainda não conhece. */
  magiasNovas: boolean;
  receitasNovas?: boolean;
  receitasConhecidas?: boolean;
  aprenderReceitas?: boolean;
  /** Equipamentos e armas na faixa de níveis. */
  equipamentos: boolean;
  abaixo: number;
  acima: number;
  consumiveis: boolean;
  materiais: boolean;
  /** Chaves e o que não é das outras categorias (o fragmento de portal é material). */
  outros: boolean;
  /** Quantos do mesmo item a coleta junta na mochila (o fragmento de portal tem o próprio). */
  limite: number;
  limiteFragmento: number;
  umaPilha?: boolean;
  /** D-228: veste sozinho a peça pega se o lugar está vazio ou se ela é melhor que a vestida. */
  equiparAuto: boolean;
}

export function filtroPadrao(r: RegrasDaColetaDeLoot): FiltroDeLoot {
  return {
    magiasNovas: true, receitasNovas: true, receitasConhecidas: false, aprenderReceitas: true,
    equipamentos: true, abaixo: r.niveisAbaixo, acima: r.niveisAcima, consumiveis: true, materiais: true, outros: true,
    limite: r.limite, limiteFragmento: r.limiteFragmento, equiparAuto: true, umaPilha: true,
  };
}

const BOOLEANOS = ['magiasNovas', 'equipamentos', 'consumiveis', 'materiais', 'outros'] as const;
const NUMEROS = ['abaixo', 'acima', 'limite', 'limiteFragmento'] as const;

/** Lê o filtro vindo da rede ou do aparelho; null se a forma não serve. Sem `equiparAuto` (o filtro de antes do D-228), ligado. */
export function lerFiltroDeLoot(v: unknown): FiltroDeLoot | null {
  if (!ehObjeto(v)) return null;
  for (const k of BOOLEANOS) if (typeof v[k] !== 'boolean') return null;
  for (const k of NUMEROS) {
    const n = v[k];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 999) return null;
  }
  for (const k of ['equiparAuto', 'umaPilha', 'receitasNovas', 'receitasConhecidas', 'aprenderReceitas']) {
    if (v[k] !== undefined && typeof v[k] !== 'boolean') return null;
  }
  const f = v as unknown as FiltroDeLoot;
  return {
    receitasNovas: f.receitasNovas !== false, receitasConhecidas: f.receitasConhecidas === true, aprenderReceitas: f.aprenderReceitas !== false,
    magiasNovas: f.magiasNovas, equipamentos: f.equipamentos, abaixo: f.abaixo, acima: f.acima, consumiveis: f.consumiveis, materiais: f.materiais, outros: f.outros,
    limite: f.limite, limiteFragmento: f.limiteFragmento, equiparAuto: v.equiparAuto !== false,
    ...(f.umaPilha !== undefined && { umaPilha: f.umaPilha }),
  };
}

/** O comando `filtroLoot`: guarda na entidade (o modo sem filtro ignora). */
export function definirFiltroDeLoot(ctx: ContextoSimulacao, e: Entidade, filtro: FiltroDeLoot): void {
  if (ctx.modo.loot.filtro && e.bolsa) e.filtroLoot = { ...filtro };
}

/** A magia do livro já é do personagem (conhecida, liberada, em estudo ou o mesmo livro na mochila)? */
function conheceMagia(ctx: ContextoSimulacao, e: Entidade, item: Item, ref: string | null): boolean {
  const bolsa = e.bolsa;
  const id = item.id === ID_LIVRO_RARO ? ref : item.ensina;
  if (!bolsa || !id) return false;
  if (bolsa.conhecidas.some((c) => c.id === id) || bolsa.liberadas?.includes(id) || bolsa.estudo?.id === id) return true;
  if (bolsa.mochila.some((m) => m.itemId === item.id && m.ref === ref)) return true;
  const assinatura = assinaturaDoLivro(ctx, id);
  return !!assinatura && assinaturasNaBolsa(ctx, bolsa, true).has(assinatura);
}

/** Quantos do item (com a mesma ref) já estão na mochila. */
function naMochila(e: Entidade, itemId: string, ref: string | null): number {
  return (e.bolsa?.mochila ?? []).reduce((soma, m) => soma + (m.itemId === itemId && m.ref === ref ? m.qtd : 0), 0);
}

export function quantidadeAutomatica(ctx: ContextoSimulacao, e: Entidade, item: Item, ref: string | null, qtd: number): number {
  if (vaiLerReceita(e, item)) return Math.min(1, qtd);
  if (!ctx.modo.loot.filtro) return qtd;
  const f = e.filtroLoot ?? filtroPadrao(ctx.balance.coletaLoot);
  if (!f.umaPilha && item.tipo === 'equipamento') return qtd;
  const teto = f.umaPilha ? (empilha(item) ? ctx.balance.inventario.pilhaMax : 1)
    : item.id === FRAGMENTO ? f.limiteFragmento : f.limite;
  return Math.max(0, Math.min(qtd, teto - naMochila(e, item.id, ref)));
}

/** Receitas seguem os padrões de aprendizado mesmo nos modos em que não há menu de loot. */
export function entraNoFiltro(ctx: ContextoSimulacao, e: Entidade, item: Item, ref: string | null): boolean {
  if (item.tipo === 'receita') {
    if (!e.bolsa || !item.pocaoEnsinada) return false;
    const conhecida = conheceReceita(e.bolsa, item.pocaoEnsinada);
    if (conhecida ? !e.filtroLoot?.receitasConhecidas : e.filtroLoot?.receitasNovas === false) return false;
    if (!conhecida && e.filtroLoot?.aprenderReceitas !== false) return true;
    return quantidadeAutomatica(ctx, e, item, ref, 1) > 0;
  }
  if (!ctx.modo.loot.filtro) return true;
  const f = e.filtroLoot ?? filtroPadrao(ctx.balance.coletaLoot);
  if (!quantidadeAutomatica(ctx, e, item, ref, 1)) return false;
  switch (item.tipo) {
    case 'livro':
      return f.magiasNovas && !conheceMagia(ctx, e, item, ref);
    case 'equipamento':
      // Se já passa pelo filtro, só é preciso simular a troca quando a coleta acontecer.
      if (f.equipamentos && item.nivelMinimo >= e.nivel - f.abaixo && item.nivelMinimo <= e.nivel + f.acima) return true;
      return querEquiparAuto(ctx, e) && lugarDoEquiparAuto(ctx, e, item) !== null;
    default: {
      const marcado = item.tipo === 'consumivel' ? f.consumiveis : item.tipo === 'material' ? f.materiais : f.outros;
      return marcado;
    }
  }
}

const chebyshev = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Uma descoberta não exige vaga. Cópias que não forem lidas continuam como itens normais. */
function vaiLerReceita(e: Entidade, item: Item): boolean {
  return !!(item.pocaoEnsinada && e.bolsa && e.filtroLoot?.aprenderReceitas !== false && !conheceReceita(e.bolsa, item.pocaoEnsinada));
}

export function receberLoot(ctx: ContextoSimulacao, e: Entidade, item: Item, qtd: number, ref: string | null, tick: number, saida: EventoSimulacao[], objetoId?: string): number {
  if (!e.bolsa || qtd < 1) return 0;
  const aprender = item.pocaoEnsinada && vaiLerReceita(e, item) && aprenderReceita(e.bolsa, item.pocaoEnsinada);
  const ganho = aprender ? 1 : qtd;
  if (!aprender && !guardarItem(e.bolsa, item, ganho, ctx.balance.inventario, ref)) return 0;
  if (objetoId) {
    saida.push({ t: 'coletou', tick, id: e.id, objetoId, tipo: 'item', ganho, itemId: item.id, ...(aprender && { aprendeuReceita: true }) });
    equiparAoColetar(ctx, e, item, tick, saida);
  }
  if (aprender && item.pocaoEnsinada) saida.push({ t: 'receitaAprendida', tick, id: e.id, itemId: item.pocaoEnsinada });
  return ganho;
}

/**
 * O comando `pegarLoot`: pega o item escolhido na lista de loots próximos, dentro ou fora do filtro, se está a até
 * `raioPegar` células e cabe na mochila. Quem acabou de soltar o item espera como na coleta ao pisar.
 */
export function pegarLoot(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, objetoId: string, saida: EventoSimulacao[]): void {
  if (!vivo(e) || !e.bolsa || e.controlador === 'ia') return;
  const o: ObjetoNoMundo | undefined = estado.objetos.find((x) => x.objetoId === objetoId);
  if (o?.tipo !== 'item' || !o.itemId || chebyshev(origemDoSaque(estado, e), o) > ctx.balance.coletaLoot.raioPegar) return;
  if (o.soltoPor === e.id && (o.soltoAteTick ?? 0) > estado.tick) return;
  const item = ctx.conteudo.itens.get(o.itemId);
  if (!item) return;
  const ganho = receberLoot(ctx, e, item, o.valor, o.ref, estado.tick, saida, o.objetoId);
  if (!ganho) return;
  if (ganho === o.valor) estado.objetos = estado.objetos.filter((x) => x !== o);
  else o.valor -= ganho;
}
