import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { arvoreNatural, limiteDaArvore } from '../entities/arvore';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeAtingir, podeFerir } from '../modos/relacao';
import { vizinhosDe } from '../entities/vizinhanca';
import { REGISTRO_EFEITOS } from './efeitos';
import { curaArvore, deSuporte } from './formas';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { ocultoDosMonstros } from './movimento-classe';
import { veuOculta } from './movimento-alquimista'; // Marco 60 (D-215): o Véu do Alquimista.
import { refugioProtege } from '../world/refugio';
import { semVisao } from './mente';
import { ocultoNaSaida } from './pausa-automatica';

/** Alvo ofensivo válido: vivo, visível e passível de dano pela relação do modo (§2.5). */
export function alvoOfensivoValido(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, manual = false): boolean {
  if ((!manual || ator.controlador === 'ia') && ocultoNaSaida(estado, alvo)) return false;
  // Marco 24 (D-094): quem tem a marca do caçador de quem ataca não some para ele.
  if (ator.arvore && arvoreNatural(ator) && alvo.hp <= limiteDaArvore(alvo)) return false;
  const visivel = alvo.invisivelAteTick <= estado.tick || alvo.efeitos.some((f) => f.ateTick > estado.tick && f.origemId === ator.id && REGISTRO_EFEITOS[f.tipo].revela);
  // Marco 30 (30/10/2026, D-129): quem está no refúgio (a vila do Mundo) não é alvo dos monstros. D-138: salvo em
  // combate com eles; e quem está dentro, sem combate, não fere o monstro de fora.
  const refugiado = refugioProtege(estado, ctx, ator, alvo);
  // Marco 40 (14/11/2026, D-168): o servo do Posto dos Mortos não chama a atenção dos monstros.
  // Marco 49 (D-195): sem visão, ninguém é alvo.
  const permitido = manual && ator.controlador !== 'ia' ? podeAtingir : podeFerir;
  return vivo(alvo) && !alvo.movimentoClasse?.modo?.astral && visivel && !refugiado && !ocultoDosMonstros(ator, alvo, estado.tick) && !veuOculta(estado, ctx, ator, alvo) && !semVisao(ator, estado.tick) && permitido(ator, alvo, ctx.modo);
}

/** Marco 14: alvo de suporte válido: vivo e o próprio ou aliado, pela relação do modo. */
export function alvoDeSuporteValido(ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade): boolean {
  // Marco 22: o falcão divide a vida do dono; curá-lo não faria nada.
  return vivo(alvo) && (podeAjudar(ator, alvo, ctx.modo) || (ator.controlador !== 'ia' && arvoreNatural(alvo)));
}

export function alvoValido(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, hab: Habilidade): boolean {
  if (deSuporte(hab) && arvoreNatural(alvo) && !curaArvore(hab)) return false;
  return deSuporte(hab) ? alvoDeSuporteValido(ctx, ator, alvo) : alvoOfensivoValido(estado, ctx, ator, alvo, true);
}

/** 20/12/2026. Contato mirado no cenário: a árvore ainda precisa estar ali na hora do golpe. */
export function arvoreNaMira(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, mira: Celula): Entidade | null {
  return vizinhosDe(estado, mira.x, mira.y, 0).find(e => e.arvore && e.x === mira.x && e.y === mira.y
    && alvoOfensivoValido(estado, ctx, ator, e, true)) ?? null;
}

/** Avatar hostil vem antes de qualquer outro alvo (§2.9): é regra de alvo, não de hostilidade. */
export function prioridadeDeAlvo(e: Entidade): number {
  return e.invocacao?.avatar ? 0 : 1;
}

/** Auto-alvo (§4.7): hostil no alcance por Chebyshev; avatar primeiro, depois mais próximo, menor HP e id. */
export function autoAlvo(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  ator: Entidade,
  alcance: number,
  filtro: (e: Entidade) => boolean = () => true,
  origem: Celula = celulaOcupada(ator),
): Entidade | null {
  let melhor: Entidade | null = null;
  let melhorDist = Infinity;
  // Marco 54 (26/11/2026, D-207): só os vizinhos e a distância antes da validação (o empate é por id, a ordem não importa).
  for (const e of vizinhosDe(estado, origem.x, origem.y, alcance)) {
    if (e.id === ator.id) continue;
    const d = chebyshev(origem, celulaOcupada(e));
    if (d > alcance || !alvoOfensivoValido(estado, ctx, ator, e) || !filtro(e)) continue;
    const p = prioridadeDeAlvo(e);
    const pm = melhor ? prioridadeDeAlvo(melhor) : Infinity;
    const melhorQue =
      !melhor || p < pm || (p === pm && (d < melhorDist || (d === melhorDist && (e.hp < melhor.hp || (e.hp === melhor.hp && e.id < melhor.id)))));
    if (melhorQue) {
      melhor = e;
      melhorDist = d;
    }
  }
  return melhor;
}

/** Marco 14: o aliado (ou o próprio) no alcance com a menor fração de vida; empate pelo id. */
export function aliadoMaisFerido(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alcance: number, origem: Celula): Entidade | null {
  let melhor: Entidade | null = null;
  for (const e of vizinhosDe(estado, origem.x, origem.y, alcance)) {
    if (arvoreNatural(e) || chebyshev(origem, celulaOcupada(e)) > alcance || !alvoDeSuporteValido(ctx, ator, e)) continue;
    const f = e.hp / Math.max(1, e.hpMax);
    const fm = melhor ? melhor.hp / Math.max(1, melhor.hpMax) : Infinity;
    if (!melhor || f < fm || (f === fm && e.id < melhor.id)) melhor = e;
  }
  return melhor;
}

/**
 * Ajuste de 15/10/2026 (D-065): o alvo selecionado, se ainda dá para atacá-lo. Morto ou fora do estado, a seleção e a
 * trava se desfazem; invisível, a seleção fica (travado, quem ataca espera a furtividade acabar).
 */
export function alvoAtual(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade): Entidade | null {
  if (!ator.alvoSelecionado) return null;
  const e = buscarEntidade(estado, ator.alvoSelecionado);
  if (!e || !vivo(e) || !podeFerir(ator, e, ctx.modo)) {
    ator.alvoSelecionado = null;
    ator.alvoTravado = false;
    return null;
  }
  return alvoOfensivoValido(estado, ctx, ator, e) ? e : null;
}
/**
 * Ajuste de 15/10/2026 (D-065): o hostil seguinte (ou o anterior) ao atual para a troca manual de alvo — os válidos
 * por `relacao()` até `raio` células, avatar primeiro, depois por distância e id; dá a volta na lista.
 */
export function proximoHostil(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  ator: Entidade,
  atualId: EntidadeId | null,
  sentido: 1 | -1,
  raio: number,
): Entidade | null {
  const origem = celulaOcupada(ator);
  const lista = estado.entidades
    .filter((e) => e.id !== ator.id && alvoOfensivoValido(estado, ctx, ator, e) && chebyshev(origem, celulaOcupada(e)) <= raio)
    .map((e) => ({ e, p: prioridadeDeAlvo(e), d: chebyshev(origem, celulaOcupada(e)) }))
    .sort((a, b) => a.p - b.p || a.d - b.d || (a.e.id < b.e.id ? -1 : a.e.id > b.e.id ? 1 : 0))
    .map((x) => x.e);
  if (lista.length === 0) return null;
  const i = atualId ? lista.findIndex((e) => e.id === atualId) : -1;
  if (i < 0) return sentido === 1 ? (lista[0] ?? null) : (lista[lista.length - 1] ?? null);
  return lista[(i + sentido + lista.length) % lista.length] ?? null;
}
