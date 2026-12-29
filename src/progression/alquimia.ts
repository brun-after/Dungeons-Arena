// Transmutação de até três skills. A compreensão média e a Inteligência determinam o sucesso.
// 22/12/2026: a fusão é uma habilidade adicional. Refazer uma fórmula já conhecida exige uma runa de
// transmutação e mantém a melhor raridade. Só uma falha afeta as habilidades que entraram na receita.

import { aleatorio } from '../core/rng';
import { ingredienteDaReceita, definicaoDe } from '../combat/compilar-habilidade';
import { ehElemento, type Elemento } from '../combat/elementos';
import { achatar, ehFusao, herancaDasFusoes, idDaFusao, materiaisDaReceita, MAX_MATERIAIS_FUSAO, raridadeDaFusao, type RaridadeFusao, type Receita } from '../combat/fusao/receita';
import type { ContextoSimulacao } from '../core/contexto';
import { concluirTrabalho } from './profissoes';
import type { EventoSimulacao, MotivoHabilidade } from '../core/eventos-simulacao';
import type { Bolsa, Entidade } from '../entities/entidade';
import type { EstadoJogo } from '../core/estado';
import { emCombate } from './buffs';
import { ferir, ticksDeFerida } from './feridas';
import { recalcularFicha } from './derivados';
import { ehDeAlgumaClasse } from './habilidades-classe';
import { ticksDeEstudo } from './habilidades-personagem';
import { chancesDeRaridade, mesmaFormulaConhecida, sortearRaridade, tentativasDaFormula } from './fusao-raridade';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

/** A runa de fusão antiga vira a runa curinga: vale o elemento do núcleo (ou o primeiro da mistura). */
export const ID_RUNA_CURINGA = 'runa_de_fusao';
export const ID_RUNA_TRANSMUTACAO = 'runa_de_transmutacao';
export const PREFIXO_RUNA = 'runa_';

/** O elemento de uma runa elemental (item `runa_<elemento>`); null para outro item. */
export function elementoDaRuna(itemId: string): Elemento | null {
  if (!itemId.startsWith(PREFIXO_RUNA)) return null;
  const el = itemId.slice(PREFIXO_RUNA.length);
  return ehElemento(el) ? el : null;
}

export interface PedidoDeFusao {
  /** 1 a 3 skills conhecidas, na ordem núcleo, forma e eco (uma delas pode ser uma fusão). */
  partes: readonly string[];
  /** As runas: invIds de runas elementais (ou da curinga). */
  runas: readonly string[];
  /** Primeiro invId, para pedidos antigos. A lista completa, se presente, prevalece. */
  material: string | null;
  materiais?: readonly string[];
  /** invId para refazer uma fórmula. Não ocupa um encaixe elemental nem entra no id. */
  runaTransmutacao?: string | null;
}

/** A skill pode entrar numa fórmula? (comum ou fusão; nunca a de classe, a ultimate, o básico, a passiva ou a interna) */
export function fundivel(ctx: Ctx, id: string): boolean {
  if (ehDeAlgumaClasse(ctx, id) || ctx.conteudo.ultimates.has(id)) return false;
  const d = definicaoDe(ctx, id);
  return !!d && !d.basico && !d.interna && d.base.passiva === null;
}

/** A compreensão de uma skill (0 a 100). */
export const compreensaoDe = (bolsa: Pick<Bolsa, 'compreensao'>, id: string): number => Math.min(100, bolsa.compreensao?.[id] ?? 0);

/** A Inteligência cobre uma fração da compreensão que falta, com retornos decrescentes. */
export function chanceDeFusao(bolsa: Bolsa, partes: readonly string[], inteligencia: number): number {
  if (!partes.length) return 0;
  const media = partes.reduce((soma, id) => soma + compreensaoDe(bolsa, id), 0) / partes.length;
  const int = Math.max(0, inteligencia);
  return media + (100 - media) * int / (50 + int);
}

/** Os encaixes de runa da mistura (pelo número de partes já achatadas). */
export const encaixesDeRuna = (ctx: Ctx, partes: number): number => (partes >= 3 ? ctx.balance.alquimia.trio.runas : ctx.balance.alquimia.par.runas);

interface Montagem {
  receita: Receita;
  runasInv: string[];
  materiaisInv: readonly string[];
  runaTransmutacaoInv: string | null;
  rank: number;
  /** D-198: a fusão da mesma fórmula que o personagem já tem (o id, com o nível dele), ou null. */
  existente: string | null;
}

/** Monta a receita do pedido, ou diz por que não dá. Não muda nada. */
export function montarFusao(ctx: Ctx, bolsa: Bolsa, pedido: PedidoDeFusao): Montagem | MotivoHabilidade {
  const ids = pedido.partes;
  const materiaisInv = materiaisDaReceita(pedido);
  if (ids.length === 0 || (ids.length === 1 && !materiaisInv.length) || ids.length > 3 || new Set(ids).size !== ids.length) return 'fusao_partes';
  for (const id of ids) {
    if (bolsa.feridas?.[id]) return 'habilidade_ferida';
    const c = bolsa.conhecidas.find((k) => k.id === id);
    if (!c || !fundivel(ctx, id)) return 'fusao_partes';
  }
  const partes = achatar(ids);
  if (!partes) return 'fusao_teto';
  if (new Set(partes).size !== partes.length || !partes.every(p => ctx.conteudo.ingredientesAntigos.has(p) || (fundivel(ctx, p) && !ehFusao(p)))) return 'fusao_partes';
  // As runas: os itens pedidos existem, são runas, e cabem nos encaixes (somadas às que já vêm dentro da fusão).
  const heranca = herancaDasFusoes(ids);
  const nucleo = ingredienteDaReceita(ctx, partes[0] ?? '')?.base.elemento ?? null;
  const runas: Elemento[] = [...heranca.runas];
  for (const invId of pedido.runas) {
    // A mesma pilha pode dar duas runas, se tiver duas.
    const item = bolsa.mochila.find((i) => i.invId === invId);
    if (!item || item.qtd < pedido.runas.filter((x) => x === invId).length) return 'fusao_runa';
    const el = item.itemId === ID_RUNA_CURINGA ? (nucleo ?? partes.map((p) => ingredienteDaReceita(ctx, p)?.base.elemento).find((x) => !!x) ?? null) : elementoDaRuna(item.itemId);
    if (!el) return 'fusao_runa';
    runas.push(el);
  }
  if (runas.length > encaixesDeRuna(ctx, partes.length)) return 'fusao_runa';
  const materiais = heranca.materiais;
  if (materiais.length + materiaisInv.length > MAX_MATERIAIS_FUSAO) return 'fusao_material';
  for (const invId of materiaisInv) {
    const item = bolsa.mochila.find((i) => i.invId === invId);
    if (!item || item.qtd < materiaisInv.filter(x => x === invId).length || !ctx.conteudo.alquimia.materiais.has(item.itemId)) return 'fusao_material';
    materiais.push(item.itemId);
  }
  const receita: Receita = { partes, runas, material: materiais[0] ?? null, materiais };
  const id = idDaFusao(receita);
  if (!definicaoDe(ctx, id)) return 'fusao_partes';
  // D-198: a mesma fórmula pode ser refeita (para tentar um nível melhor); o nível 1 já é o teto.
  const existente = bolsa.conhecidas.some((c) => c.id === id) ? id : mesmaFormulaConhecida(bolsa, id);
  if (existente && bolsa.feridas?.[existente]) return 'habilidade_ferida';
  if (existente !== null && raridadeDaFusao(existente) === 1) return 'fusao_maxima';
  if (bolsa.estudo?.id === id) return 'fusao_partes';
  const runaTransmutacaoInv = existente ? pedido.runaTransmutacao ?? null : null;
  if (existente && !bolsa.mochila.some(i => i.invId === runaTransmutacaoInv && i.itemId === ID_RUNA_TRANSMUTACAO && i.qtd > 0)) return 'fusao_transmutacao';
  const ranks = ids.map((p) => bolsa.conhecidas.find((c) => c.id === p)?.rank ?? 1);
  const rank = Math.max(1, Math.floor(ranks.reduce((a, b) => a + b, 0) / ranks.length));
  return { receita, runasInv: [...pedido.runas], materiaisInv, runaTransmutacaoInv, rank, existente };
}

function gastar(bolsa: Bolsa, invId: string): void {
  const item = bolsa.mochila.find((i) => i.invId === invId);
  if (!item) return;
  item.qtd--;
  if (item.qtd <= 0) bolsa.mochila = bolsa.mochila.filter((i) => i !== item);
}

/** A tentativa gasta as runas. Só o sucesso consome os materiais novos. */
export function fundir(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, pedido: PedidoDeFusao, saida: EventoSimulacao[]): boolean {
  const tick = estado.tick;
  const bolsa = e.bolsa;
  const recusar = (motivo: MotivoHabilidade): false => {
    saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: pedido.partes[0] ?? '', motivo });
    return false;
  };
  if (!bolsa) return recusar('sem_ficha');
  if (bolsa.estudo) return recusar('estudando');
  if (emCombate(estado, ctx, e)) return recusar('em_combate');
  const m = montarFusao(ctx, bolsa, pedido);
  if (typeof m === 'string') return recusar(m);
  const chance = chanceDeFusao(bolsa, pedido.partes, e.atributos.inteligencia);
  const sucesso = chance >= 100 || aleatorio(estado.rng) * 100 < chance;
  for (const invId of m.runasInv) gastar(bolsa, invId);
  if (m.runaTransmutacaoInv !== null) gastar(bolsa, m.runaTransmutacaoInv);
  // D-198: o nível de raridade, sorteado pela Inteligência; refazendo a fórmula, fica o melhor dos dois.
  // D-198: cada tentativa anterior da mesma fórmula sobe a chance do 2º e do 1º nível.
  const formula = idDaFusao(m.receita);
  const tentativas = tentativasDaFormula(bolsa, formula);
  (bolsa.tentativasFusao ??= {})[formula] = tentativas + 1;
  if (!sucesso) {
    for (const p of pedido.partes) ferir(bolsa, p, ticksDeFerida(ctx));
    recalcularFicha(e, ctx);
    saida.push({ t: 'fusaoFalhou', tick, id: e.id });
    return true;
  }
  for (const invId of m.materiaisInv) gastar(bolsa, invId);
  const registro = (bolsa.caderno ??= {})[formula] ??= {};
  concluirTrabalho(bolsa, 'transmutacao', formula, m.receita.partes.length, !registro.registrada);
  const sorteado = sortearRaridade(estado.rng, chancesDeRaridade(ctx.balance.alquimia, e.atributos, tentativas));
  if (pedido.partes.every(p => !ehFusao(p)) && (!registro.propria || sorteado < registro.propria)) registro.propria = sorteado;
  const antes: RaridadeFusao | null = m.existente ? raridadeDaFusao(m.existente) : null;
  const raridade = antes === null ? sorteado : (Math.min(antes, sorteado) as RaridadeFusao);
  const id = idDaFusao({ ...m.receita, raridade });
  if (antes !== null && raridade === antes) {
    // Sem melhoria, conserva a fusão conhecida e não inicia outro estudo.
    recalcularFicha(e, ctx);
    saida.push({ t: 'fusaoCriada', tick, id: e.id, habilidadeId: id, partes: [...pedido.partes], raridade, melhorou: false });
    return true;
  }
  const totalTicks = ticksDeEstudo(ctx, e, id);
  bolsa.estudo = { id, totalTicks, restanteTicks: totalTicks, aceleracoes: 0, velocidade12: 12, fracao12: 0, ...(m.rank > 1 && { rank: m.rank }) };
  recalcularFicha(e, ctx);
  saida.push({ t: 'fusaoCriada', tick, id: e.id, habilidadeId: id, partes: [...pedido.partes], raridade, melhorou: true });
  saida.push({ t: 'estudoIniciado', tick, id: e.id, habilidadeId: id, totalTicks });
  return true;
}
