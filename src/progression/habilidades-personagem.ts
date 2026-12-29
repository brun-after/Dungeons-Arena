import { beneficio } from './descanso';
// Habilidades do personagem (D-057, D-059). Marco 14 (14/10/2026). Tudo chega por comando (§3.3).
// Marco 24 (24/10/2026, D-094): as skills de classe não gastam ponto (sobem com o nível; o livro de classe ensina na
// hora) e as gerais pedem o livro (que libera) e um ponto; as teclas 1–2 são de classe e as 3–6, gerais
// (habilidades-classe.ts). O que segue vale para as gerais:
// - `subirRank`: gasta 1 ponto de habilidade (1 por nível). Do rank 0 para o 1, aprende — só o que a classe pode
//   aprender. O nível libera cada rank (balance.habilidades.ranks). Nos ranks de evolução (3 e 5), escolhe 1
//   entre 2 ou 3 caminhos, e a escolha é definitiva.
// - `equiparHabilidade`: põe uma habilidade conhecida (não passiva) numa das 4 teclas, ou limpa a tecla.
// - livros ensinam no rank 1, sem gastar ponto.
// `Entidade.habilidades` é sempre derivada da barra (`habilidadesDaBarra`), como a ficha deriva da bolsa.

import { ligarAoAprender } from './passivas-gerais';
import { familiasDeEssencia } from './itens-progressao';
import { definicaoDe } from '../combat/compilar-habilidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao, MotivoHabilidade } from '../core/eventos-simulacao';
import { type Bolsa, type Entidade } from '../entities/entidade';
import { ehDaClasse, ehDeAlgumaClasse, ocuparTeclaLivre, rankDeClassePeloNivel, teclaRecusa } from './habilidades-classe';
import { recalcularFicha } from './derivados';
import { reducaoEstudoPct } from './efeitos-atributo';
import { passivosDe } from './ganchos-do-portador';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { estudoAvanca } from '../modos/regras';
import { recuperarFeridas } from './feridas';
import { substituirFusaoAntiga } from './fusao-raridade';
import { marcoDaFusao } from './profissoes';
import { acelerarCompreensao } from './compreensao';
import { assinaturaDoLivro, assinaturasNaBolsa } from './livros-equivalentes';

/** As habilidades ativas na barra, na ordem das teclas (só as conhecidas). */
export function habilidadesDaBarra(bolsa: Bolsa): string[] {
  return bolsa.barra.filter((id): id is string => id !== null && !bolsa.feridas?.[id] && bolsa.conhecidas.some((c) => c.id === id));
}

/** Marco 24 (D-094): o que se aprende com ponto — as gerais que um livro liberou. */
export function aprendiveisDa(_ctx: ContextoSimulacao, bolsa: Bolsa): string[] {
  return [...(bolsa.liberadas ?? [])];
}

/** Nível mínimo para ter a habilidade no rank (o maior entre o do rank e o da definição). */
export function nivelParaRank(ctx: ContextoSimulacao, id: string, rank: number): number {
  const doRank = ctx.balance.habilidades.ranks[rank - 1]?.nivelMinimo ?? Infinity;
  return Math.max(doRank, definicaoDe(ctx, id)?.base.nivelMinimo ?? 1);
}

/** Os caminhos oferecidos ao chegar no rank (vazio quando o rank não é de evolução). */
export function caminhosDoRank(ctx: ContextoSimulacao, id: string, rank: number): readonly string[] {
  if (!ctx.balance.habilidades.ranksEvolucao.includes(rank)) return [];
  return definicaoDe(ctx, id)?.evolucoes[rank] ?? [];
}

/** Por que não dá para subir (ou aprender) agora; null = pode. `caminho` só é conferido quando dado. */
export function motivoParaNaoSubir(ctx: ContextoSimulacao, e: Entidade, id: string, caminho?: string, invId?: string): MotivoHabilidade | null {
  const bolsa = e.bolsa;
  if (!bolsa) return 'sem_ficha';
  if (bolsa.feridas?.[id]) return 'habilidade_ferida';
  const def = definicaoDe(ctx, id);
  if (!def) return 'desconhecida';
  const conhecida = bolsa.conhecidas.find((c) => c.id === id);
  // Marco 24 (D-094): a skill de classe vem do livro e sobe com o nível; com ponto, nunca. O comando só serve para
  // escolher o caminho no rank de evolução, quando o nível já chegou lá.
  if (ehDaClasse(ctx, bolsa, id)) {
    if (!conhecida) return 'de_classe';
    const novoRank = conhecida.rank + 1;
    if (novoRank > ctx.balance.habilidades.rankMax) return 'rank_maximo';
    const opcoesClasse = caminhosDoRank(ctx, id, novoRank);
    if (opcoesClasse.length === 0) return 'de_classe';
    if (e.nivel < nivelParaRank(ctx, id, novoRank)) return 'nivel_baixo';
    return caminho !== undefined && opcoesClasse.includes(caminho) ? null : 'caminho_invalido';
  }
  if (!conhecida && ehDeAlgumaClasse(ctx, id)) return 'nao_aprendivel';
  // Marco 50 (21/11/2026, D-196): a fusão nasce só na bancada de transmutação (progression/alquimia.ts), nunca por ponto.
  if (!conhecida && !aprendiveisDa(ctx, bolsa).includes(id)) return 'nao_liberada';
  // Marco 52 (21/11/2026, D-198): a skill consumida numa fusão volta sem ponto e sem estudo.
  const reaprende = !conhecida && reaprendivel(bolsa, id);
  // Marco 18 (D-068): um estudo por vez (e a própria habilidade em estudo não se aprende de novo).
  if (!conhecida && bolsa.estudo && !reaprende) return 'estudando';
  if (!conhecida && bolsa.estudo?.id === id) return 'estudando';
  const novo = (conhecida?.rank ?? 0) + 1;
  if (novo > ctx.balance.habilidades.rankMax) return 'rank_maximo';
  if (invId !== undefined) {
    const entrada = bolsa.mochila.find((i) => i.invId === invId && i.qtd > 0);
    const item = entrada ? ctx.conteudo.itens.get(entrada.itemId) : undefined;
    if (!conhecida || item?.progressao?.tipo !== 'rank' || !familiasDeEssencia(ctx, id).includes(item.progressao.familia)) return 'essencia_incompativel';
  } else if (bolsa.pontosHabilidade <= 0 && !reaprende) return 'sem_pontos';
  if (e.nivel < nivelParaRank(ctx, id, novo)) return 'nivel_baixo';
  const opcoes = caminhosDoRank(ctx, id, novo);
  if (caminho !== undefined && opcoes.length > 0 && !opcoes.includes(caminho)) return 'caminho_invalido';
  if (caminho === undefined && opcoes.length > 0) return 'caminho_invalido';
  return null;
}

function atualizar(e: Entidade, ctx: ContextoSimulacao): void {
  recalcularFicha(e, ctx);
}

export function subirRank(e: Entidade, ctx: ContextoSimulacao, id: string, caminho: string | undefined, tick: number, saida: EventoSimulacao[], invId?: string, rankEsperado?: number): boolean {
  const motivo = rankEsperado !== undefined && rankEsperado !== (e.bolsa?.conhecidas.find((c) => c.id === id)?.rank ?? 0) + 1 ? 'rank_desatualizado' : motivoParaNaoSubir(ctx, e, id, caminho, invId);
  const bolsa = e.bolsa;
  if (motivo || !bolsa) {
    saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: id, motivo: motivo ?? 'sem_ficha' });
    return false;
  }
  const conhecida = bolsa.conhecidas.find((c) => c.id === id);
  if (!conhecida && reaprendivel(bolsa, id)) {
    reaprender(e, ctx, id, tick, saida);
    return true;
  }
  if (!conhecida) {
    // Marco 18 (D-068): aprender não é instantâneo — gasta o ponto e começa o estudo (um por vez).
    if (bolsa.estudo) {
      saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: id, motivo: 'estudando' });
      return false;
    }
    bolsa.pontosHabilidade--;
    iniciarEstudo(e, ctx, id, tick, saida);
    return true;
  }
  const deClasse = ehDaClasse(ctx, bolsa, id);
  if (deClasse) {
    // Marco 24: o caminho da skill de classe é escolhido sem ponto; depois o nível leva o rank adiante.
  } else if (invId !== undefined) {
    const entrada = bolsa.mochila.find((i) => i.invId === invId);
    if (!entrada) return false;
    entrada.qtd--;
    bolsa.mochila = bolsa.mochila.filter((i) => i.qtd > 0);
    bolsa.ranksPorItens = (bolsa.ranksPorItens ?? 0) + 1;
    // Marco 50 (D-196): a essência da família também acelera a compreensão (uma vez por skill).
    const antes = bolsa.compreensao?.[id] ?? 0;
    const depois = acelerarCompreensao(ctx, e, id) ?? antes;
    (conhecida.essencias ??= []).push({ itemId: entrada.itemId, rank: conhecida.rank + 1, compreensao: depois - antes });
    saida.push({ t: 'usouItem', tick, id: e.id, itemId: entrada.itemId, hp: 0, mana: 0 });
  } else bolsa.pontosHabilidade--;
  conhecida.rank++;
  const escolhido = caminhosDoRank(ctx, id, conhecida.rank).length > 0 && caminho !== undefined ? caminho : null;
  if (escolhido) conhecida.caminhos.push(escolhido);
  if (deClasse) conhecida.rank = Math.max(conhecida.rank, rankDeClassePeloNivel(ctx, id, e.nivel, conhecida.caminhos));
  if (conhecida.rank === 1) ocuparTeclaLivre(ctx, bolsa, id);
  atualizar(e, ctx);
  saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: id, rank: conhecida.rank, caminho: escolhido });
  return true;
}

export function equiparHabilidade(e: Entidade, ctx: ContextoSimulacao, id: string | null, slot: number, tick: number, saida: EventoSimulacao[]): boolean {
  const bolsa = e.bolsa;
  const recusar = (motivo: MotivoHabilidade) => {
    saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: id ?? '', motivo });
    return false;
  };
  if (!bolsa) return recusar('sem_ficha');
  if (!Number.isInteger(slot) || slot < 0 || slot >= bolsa.barra.length) return recusar('tecla_invalida');
  if (id !== null) {
    if (!bolsa.conhecidas.some((c) => c.id === id)) return recusar('desconhecida');
    const recusa = teclaRecusa(ctx, bolsa, slot, id);
    if (recusa) return recusar(recusa);
    // A mesma habilidade em outra tecla troca de lugar com a desta.
    const outra = bolsa.barra.indexOf(id);
    if (outra >= 0) bolsa.barra[outra] = bolsa.barra[slot] ?? null;
  }
  bolsa.barra[slot] = id;
  atualizar(e, ctx);
  saida.push({ t: 'barraMudou', tick, id: e.id });
  return true;
}

/**
 * Livro. Marco 24 (D-094): o de skill de classe ensina na hora, no rank do nível, e só serve para a dona; o de geral
 * libera a skill, que se aprende com um ponto (e o estudo de sempre). Recusado sem gastar quando não serve.
 */
export function leituraDoLivro(e: Entidade, ctx: ContextoSimulacao, id: string) {
  const bolsa = e.bolsa;
  if (!bolsa || !definicaoDe(ctx, id) || bolsa.conhecidas.some(c => c.id === id) || bolsa.estudo?.id === id) return 'ja_conhece';
  const assinatura = assinaturaDoLivro(ctx, id);
  if (assinatura && assinaturasNaBolsa(ctx, bolsa).has(assinatura)) return 'ja_conhece';
  if (ehDeAlgumaClasse(ctx, id)) return ehDaClasse(ctx, bolsa, id) ? 'classe' : 'outra_classe';
  return bolsa.liberadas?.includes(id) ? 'ja_conhece' : 'geral';
}

/** Valida antes de consumir o livro. A simulação e a ficha usam a mesma previsão. */
export function motivoParaNaoEstudarLivro(ctx: ContextoSimulacao, e: Entidade, id: string) {
  if (!e.bolsa) return 'sem_ficha';
  const bolsa = { ...e.bolsa, liberadas: [...(e.bolsa.liberadas ?? []), id] };
  return motivoParaNaoSubir(ctx, { ...e, bolsa }, id);
}

export function aprenderPorLivro(e: Entidade, ctx: ContextoSimulacao, id: string, tick: number, saida: EventoSimulacao[]): 'ok' | 'ja_conhece' | 'outra_classe' {
  const bolsa = e.bolsa;
  if (!bolsa) return 'ja_conhece';
  const leitura = leituraDoLivro(e, ctx, id);
  if (leitura === 'outra_classe' || leitura === 'ja_conhece') return leitura;
  if (leitura === 'classe') {
    const rank = Math.max(1, rankDeClassePeloNivel(ctx, id, e.nivel, []));
    bolsa.conhecidas.push({ id, rank, caminhos: [] });
    ocuparTeclaLivre(ctx, bolsa, id);
    atualizar(e, ctx);
    saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: id, rank, caminho: null });
    return 'ok';
  }
  (bolsa.liberadas ??= []).push(id);
  saida.push({ t: 'habilidadeLiberada', tick, id: e.id, habilidadeId: id });
  return 'ok';
}

/** Marco 52 (D-198): a skill foi consumida numa fusão (e por isso volta de graça)? */
export const reaprendivel = (bolsa: Pick<Bolsa, 'consumidas'>, id: string): boolean => Object.hasOwn(bolsa.consumidas ?? {}, id);

/** D-198: reaprende na hora, no rank 1, com a compreensão adiantada pelas vezes que a skill foi consumida. */
function reaprender(e: Entidade, ctx: ContextoSimulacao, id: string, tick: number, saida: EventoSimulacao[]): void {
  const bolsa = e.bolsa;
  if (!bolsa) return;
  bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
  const adiantada = Math.min(100, (bolsa.consumidas?.[id] ?? 0) * ctx.balance.alquimia.reaprender.compreensaoPorVezPct);
  if (adiantada > 0) {
    const compreensao = (bolsa.compreensao ??= {});
    compreensao[id] = Math.max(adiantada, compreensao[id] ?? 0);
  }
  ocuparTeclaLivre(ctx, bolsa, id);
  ligarAoAprender(ctx, bolsa, id);
  atualizar(e, ctx);
  saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: id, rank: 1, caminho: null });
}

/** Marco 18 (D-068): o tempo de estudo de uma habilidade para quem estuda, em ticks (grau e Inteligência). */
export function ticksDeEstudo(ctx: ContextoSimulacao, e: Entidade, id: string): number {
  const grau = definicaoDe(ctx, id)?.base.grau ?? 'B';
  const regras = ctx.balance.habilidades.estudo;
  // Marco 18: a Inteligência e o Tomo Último encurtam (o total nunca passa de 80% de desconto).
  const desconto = Math.min(80, reducaoEstudoPct(e.atributos, ctx.balance) + passivosDe(ctx, e).estudoPct);
  return Math.max(1, ticksDe(regras[grau] * (1 - desconto / 100)));
}

function iniciarEstudo(e: Entidade, ctx: ContextoSimulacao, id: string, tick: number, saida: EventoSimulacao[]): void {
  const bolsa = e.bolsa;
  if (!bolsa) return;
  const totalTicks = ticksDeEstudo(ctx, e, id);
  bolsa.estudo = { id, totalTicks, restanteTicks: totalTicks, aceleracoes: 0, velocidade12: 12, fracao12: 0 };
  saida.push({ t: 'estudoIniciado', tick, id: e.id, habilidadeId: id, totalTicks });
}

/** Fim do estudo: a habilidade entra no rank 1 (e numa tecla livre, se for ativa). */
export function concluirEstudo(e: Entidade, ctx: ContextoSimulacao, tick: number, saida: EventoSimulacao[]): void {
  const bolsa = e.bolsa;
  const estudo = bolsa?.estudo;
  if (!bolsa || !estudo) return;
  bolsa.estudo = null;
  // Marco 52 (21/11/2026, D-198): a fusão de nível melhor toma o lugar da antiga da mesma fórmula.
  const noLugar = bolsa.conhecidas.some((c) => c.id === estudo.id) ? null : substituirFusaoAntiga(bolsa, estudo.id, Math.max(1, estudo.rank ?? 1));
  if (noLugar === 'descartada') {
    // Um resultado inferior (ou igual) nunca toma o lugar do superior: o estudo termina e a antiga fica.
  } else if (noLugar !== null) {
    atualizar(e, ctx);
    saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: estudo.id, rank: noLugar, caminho: null });
  } else if (!bolsa.conhecidas.some((c) => c.id === estudo.id)) {
    // Marco 50 (D-196): a fusão nasce no rank da média das partes.
    const rank = Math.min(ctx.balance.habilidades.rankMax, Math.max(1, estudo.rank ?? 1));
    bolsa.conhecidas.push({ id: estudo.id, rank, caminhos: [], ...(rank > 1 && definicaoDe(ctx, estudo.id)?.fusao && { rankHerdado: rank }) });
    ocuparTeclaLivre(ctx, bolsa, estudo.id);
    ligarAoAprender(ctx, bolsa, estudo.id);
    atualizar(e, ctx);
    saida.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: estudo.id, rank, caminho: null });
  }
  marcoDaFusao(bolsa, estudo.id, 'estudo');
  saida.push({ t: 'estudoConcluido', tick, id: e.id, habilidadeId: estudo.id });
}

/** D-075 (17/10/2026): clientes antigos não podem mais gastar pontos para acelerar. */
export function acelerarEstudo(e: Entidade, _ctx: ContextoSimulacao, tick: number, saida: EventoSimulacao[]): boolean {
  saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: e.bolsa?.estudo?.id ?? '', motivo: 'usar_acelerador' });
  return false;
}

const SEGUNDO = ticksDe(1000);
export const velocidadeDoEstudo = (estudo: NonNullable<Entidade['bolsa']>['estudo']): number => (estudo?.velocidade12 ?? 12) / 12;
export const ticksRestantesDoEstudo = (estudo: NonNullable<Entidade['bolsa']>['estudo']): number => estudo ? Math.ceil((estudo.restanteTicks * 12 - (estudo.fracao12 ?? 0)) / (estudo.velocidade12 ?? 12)) : 0;

/**
 * 06/12/2026 (D-217): dormir na barraca do acampamento faz o estudo andar `pct`% a mais pelo tempo dormido (`ticks`).
 * O fim do estudo fica para o tique seguinte (`avancarEstudos`), que avisa a conclusão.
 */
export function acelerarEstudoPor(e: Entidade, ticks: number, pct: number): void {
  const estudo = e.bolsa?.estudo;
  if (!estudo || pct <= 0 || ticks <= 0) return;
  const total = (estudo.fracao12 ?? 0) + Math.round((ticks * (estudo.velocidade12 ?? 12) * pct) / 100);
  estudo.restanteTicks = Math.max(1, estudo.restanteTicks - Math.floor(total / 12));
  estudo.fracao12 = total % 12;
}

/** Etapa do tick (D-068): o estudo anda um tick por tick de jogo, nos modos em que vale. */
export function avancarEstudos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!estudoAvanca(ctx.modo)) return;
  for (const e of estado.entidades) {
    if (!e.desconectada && e.bolsa?.feridas) recuperarFeridas(e.bolsa);
    const estudo = e.bolsa?.estudo;
    if (!estudo) continue;
    if ((e.sono || e.descanso) && (estado.tick + 1) % SEGUNDO === 0) {
      acelerarEstudoPor(e, SEGUNDO, beneficio(e, estado.tick)?.estudo ?? 0);
    }
    const progresso = (estudo.fracao12 ?? 0) + (estudo.velocidade12 ?? 12);
    estudo.restanteTicks -= Math.floor(progresso / 12);
    estudo.fracao12 = progresso % 12;
    if (estudo.restanteTicks <= 0) concluirEstudo(e, ctx, estado.tick, saida);
  }
}
