// 20/12/2026. As árvores do encontro não patrulham nem procuram alvos enquanto não forem feridas.
// O deslocamento usa o integrador comum (raízes, colisões, relevo). As duas técnicas passam pela
// mesma conjuração, recarga, telegrafia e resolução de dano das demais criaturas.

import { alvoOfensivoValido, autoAlvo, emMovimento, iniciarAcao, recargaRestante } from '../combat/acao';
import { chebyshev } from '../combat/geometria';
import { tiroLivre } from '../combat/linha-de-tiro';
import type { ContextoSimulacao, RegrasIa } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { criarRng, hashTexto, inteiro } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { tipoEm } from '../world/fase';
import { chaoAVista } from '../world/geografia';
import { celulaDeParada, definirDirecao, ESCALA_RUMO, pararMovimento, planejarCaminho } from '../world/movimento';
import { emRefugio } from '../world/refugio';
import type { ArvoreViva } from './arvore';
import { vivo, type Entidade } from './entidade';

const CABECADA = 'cabecada_arvore';
const FOLHAS = 'folhas_arvore';
const RUMOS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;

function enraizar(e: Entidade, a: ArvoreViva, tick: number, r: RegrasIa['arvores']): void {
  pararMovimento(e);
  a.modo = 'dormindo';
  delete a.revidou;
  const rng = criarRng(hashTexto(`${e.id}/repouso/${tick}`));
  a.proximoTick = tick + ticksDe(inteiro(rng, r.repousoMinMs, r.repousoMaxMs));
}

function cabeRaiz(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, x: number, y: number): boolean {
  const chao = tipoEm(ctx.fase, x, y);
  return (chao === 'mato' || chao === 'piso') && chaoAVista(ctx.fase, x, y) && !emRefugio(ctx.fase, x, y)
    && celulaDeParada(e, x, y, estado, ctx) && !estado.objetos.some(o => o.x === x && o.y === y);
}

/** Sorteia um destino próximo em chão firme. A busca nunca usa o tamanho do atlas. */
function reposicionar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: ArvoreViva): void {
  const r = ctx.balance.ia.arvores;
  const rng = criarRng(hashTexto(`${e.id}/passo/${estado.tick}`));
  const inicio = inteiro(rng, 0, RUMOS.length - 1);
  delete a.alvoId;
  delete a.reavaliarTick;
  for (let i = 0; i < RUMOS.length; i++) {
    const rumo = RUMOS[(inicio + i) % RUMOS.length];
    if (!rumo) continue;
    const passo = inteiro(rng, r.passoMin, r.passoMax);
    const x = e.x + passo * rumo[0], y = e.y + passo * rumo[1];
    if (!cabeRaiz(estado, ctx, e, x, y)) continue;
    if (!planejarCaminho(e, { x, y }, ctx, estado.tick, [], r.passoMax * 2)) continue;
    a.modo = 'andando';
    a.proximoTick = estado.tick + ticksDe(r.caminhadaMs);
    return;
  }
  enraizar(e, a, estado.tick, r);
}

function provocar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: ArvoreViva, agressor: Entidade): void {
  const r = ctx.balance.ia.arvores;
  if (a.tipo === 'fujona') {
    // O susto fixa a direção do disparo. Quem acertou não guia a fuga andando atrás dela.
    let dx = e.px - agressor.px;
    const dy = e.py - agressor.py;
    if (!dx && !dy) dx = 1;
    const escala = ESCALA_RUMO / Math.hypot(dx, dy);
    definirDirecao(e, 'parado', Math.round(escala * dx), Math.round(escala * dy));
    a.modo = 'fugindo';
    a.proximoTick = estado.tick + ticksDe(r.fugaMs);
    return;
  }
  // Vários acertos na mesma troca não enfileiram revides, nem trocam a vítima da resposta.
  if (a.tipo === 'pacifica' && (a.revidou || a.modo === 'perseguindo')) return;
  if (a.modo !== 'perseguindo') {
    pararMovimento(e);
    a.reavaliarTick = estado.tick;
  }
  a.modo = 'perseguindo';
  a.proximoTick = estado.tick + ticksDe(r.perseguicaoMs);
  a.alvoId = agressor.id;
}

function escolherAlvo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: ArvoreViva): Entidade | null {
  const alcance = ctx.balance.ia.perseguicaoMaxCelulas;
  if (a.tipo !== 'raivosa' && a.alvoId) {
    const alvo = buscarEntidade(estado, a.alvoId);
    if (alvo && chebyshev(e, alvo) <= alcance && alvoOfensivoValido(estado, ctx, e, alvo)) return alvo;
    if (a.tipo === 'pacifica') return null;
  }
  // A relação só deixa a caçadora escolher jogadores. A raivosa troca para o mais próximo.
  return autoAlvo(estado, ctx, e, alcance);
}

function perseguir(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: ArvoreViva, saida: EventoSimulacao[]): void {
  if (e.acao) return;
  if (a.revidou || estado.tick >= a.proximoTick) {
    reposicionar(estado, ctx, e, a);
    return;
  }
  if (estado.tick < (a.reavaliarTick ?? 0)) return;
  const alvo = escolherAlvo(estado, ctx, e, a);
  if (!alvo) {
    reposicionar(estado, ctx, e, a);
    return;
  }
  const ia = ctx.balance.ia;
  a.alvoId = alvo.id;
  a.reavaliarTick = estado.tick + ticksDe(ia.arvores.reavaliarMs);
  const d = chebyshev(e, alvo);
  const contato = ctx.conteudo.habilidades.get(CABECADA)?.alcanceCelulas ?? 0;
  const folhas = ctx.conteudo.habilidades.get(FOLHAS)?.alcanceCelulas ?? 0;
  if (d <= folhas && tiroLivre(estado, ctx, e, alvo)) {
    const golpe = d <= contato && !recargaRestante(estado, e.id, CABECADA) ? CABECADA : FOLHAS;
    if (!recargaRestante(estado, e.id, golpe) && (d > 0 || golpe === CABECADA)) {
      pararMovimento(e);
      if (iniciarAcao(estado, ctx, e, golpe, alvo.id, saida) && a.tipo === 'pacifica') a.revidou = true;
      return;
    }
    if (d <= contato) {
      if (emMovimento(e)) pararMovimento(e);
      return;
    }
  }
  // Só refaz a rota se ele tiver saído da vizinhança do último ponto.
  const fim = e.caminho.at(-1) ?? e.waypoints.at(-1);
  if (fim && chebyshev(fim, alvo) < ia.recalcularDistancia) return;
  // Não repete a busca a cada avaliação se o alvo está isolado por um desnível ou muralha.
  if (!planejarCaminho(e, alvo, ctx, estado.tick, [], ia.perseguicaoMaxCelulas * 2)) reposicionar(estado, ctx, e, a);
}

export function pensarArvore(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const a = e.arvore;
  if (!a || !vivo(e)) return;
  if (a.agressorId) {
    const agressor = buscarEntidade(estado, a.agressorId);
    delete a.agressorId;
    if (agressor) provocar(estado, ctx, e, a, agressor);
  }
  switch (a.modo) {
    case 'perseguindo':
      perseguir(estado, ctx, e, a, saida);
      return;
    case 'dormindo':
      if (estado.tick >= a.proximoTick) reposicionar(estado, ctx, e, a);
      return;
    case 'fugindo':
      if (estado.tick < a.proximoTick) return;
      break;
    case 'andando':
      if (emMovimento(e) && estado.tick < a.proximoTick) return;
      break;
  }
  if (cabeRaiz(estado, ctx, e, e.x, e.y)) enraizar(e, a, estado.tick, ctx.balance.ia.arvores);
  else reposicionar(estado, ctx, e, a);
}
