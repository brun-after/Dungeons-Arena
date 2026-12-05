import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { vizinhosDe } from '../entities/vizinhanca';
import { REGISTRO_EFEITOS } from './efeitos';
import { deSuporte } from './formas';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { ocultoDosMonstros } from './movimento-classe';
import { veuOculta } from './movimento-alquimista'; // Marco 60 (D-215): o Véu do Alquimista.
import { refugioProtege } from '../world/refugio';
import { semVisao } from './mente';

/** Alvo ofensivo válido: vivo, visível e passível de dano pela relação do modo (§2.5). */
export function alvoOfensivoValido(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade): boolean {
  // Marco 24 (D-094): quem tem a marca do caçador de quem ataca não some para ele.
  const visivel = alvo.invisivelAteTick <= estado.tick || alvo.efeitos.some((f) => f.ateTick > estado.tick && f.origemId === ator.id && REGISTRO_EFEITOS[f.tipo].revela);
  // Marco 24 (25/10/2026, D-098): o falcão não atrai ninguém; só vira alvo de quem já está perseguindo.
  const falcaoFora = !!alvo.invocacao?.companheiro && ator.controlador === 'ia' && ator.ia?.modo !== 'perseguindo';
  // Marco 30 (30/10/2026, D-129): quem está no refúgio (a vila do Mundo) não é alvo dos monstros. D-138: salvo em
  // combate com eles; e quem está dentro, sem combate, não fere o monstro de fora.
  const refugiado = refugioProtege(estado, ctx, ator, alvo);
  // Marco 40 (14/11/2026, D-168): o servo do Posto dos Mortos não chama a atenção dos monstros.
  // Marco 49 (D-195): sem visão, ninguém é alvo.
  return vivo(alvo) && visivel && !falcaoFora && !refugiado && !ocultoDosMonstros(ator, alvo) && !veuOculta(estado, ctx, ator, alvo) && !semVisao(ator, estado.tick) && podeFerir(ator, alvo, ctx.modo);
}

/** Marco 14: alvo de suporte válido: vivo e o próprio ou aliado, pela relação do modo. */
export function alvoDeSuporteValido(ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade): boolean {
  // Marco 22: o falcão divide a vida do dono; curá-lo não faria nada.
  return vivo(alvo) && !alvo.invocacao?.companheiro && podeAjudar(ator, alvo, ctx.modo);
}

export function alvoValido(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, hab: Habilidade): boolean {
  return deSuporte(hab) ? alvoDeSuporteValido(ctx, ator, alvo) : alvoOfensivoValido(estado, ctx, ator, alvo);
}

/** Avatar hostil vem antes de qualquer outro alvo (§2.9): é regra de alvo, não de hostilidade. */
export function prioridadeDeAlvo(e: Entidade): number {
  // Marco 22 (D-089): o falcão alheio só é escolhido sozinho quando não há outro alvo (golpeá-lo fere o dono).
  return e.invocacao?.avatar ? 0 : e.invocacao?.companheiro ? 2 : 1;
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
    if (chebyshev(origem, celulaOcupada(e)) > alcance || !alvoDeSuporteValido(ctx, ator, e)) continue;
    const f = e.hp / Math.max(1, e.hpMax);
    const fm = melhor ? melhor.hp / Math.max(1, melhor.hpMax) : Infinity;
    if (!melhor || f < fm || (f === fm && e.id < melhor.id)) melhor = e;
  }
  return melhor;
}
