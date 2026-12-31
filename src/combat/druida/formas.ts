// Marco 61 (12/12/2026, D-223): as formas do Druida. Cada skill de classe dele transforma num animal (data/druida.json):
//
//   estado        | a skill A           | a skill B
//   humano        | vira A (golpe)      | vira B (golpe)
//   A             | volta a humano      | quimera A+B (golpe)
//   B             | quimera B+A (golpe) | volta a humano
//   quimera A+B   | tira A, fica B      | tira B, fica A
//
// - Cada forma dura `duracao.formaMs`; a quimera renova o prazo (`duracao.quimeraMs`). No fim da quimera sai o 1º animal
//   e fica só o 2º, com o prazo renovado mais uma vez (`formaMs`); no fim dele, volta a humano (12/12/2026). Tirar uma
//   parte com a skill não renova: o prazo segue o que restava.
// - A recarga da skill começa quando o animal dela SAI da forma (ficar na forma não a gasta). Entrar dá o golpe de
//   entrada: a própria skill, lançada pelo fluxo normal (combat/acao.ts); sair e tirar uma parte são na hora, sem golpe.
// - A ordem importa: o 1º animal é o corpo (cabeça, estrutura, pegada das garras, os golpes), o 2º doa uma peça (o 3º
//   golpe do básico da quimera) e uma fração dos ajustes dele (`balance.ajustesClasses.aventureiro.druida.quimera`).
// - Quem veste as duas quimeras da dupla sem voltar a humano fecha a rotação (druida/rotacao.ts, D-247).
// - Em qualquer forma valem as skills gerais e os itens; só o básico e o corpo mudam.
// Nada aqui olha a classe: quem tem a skill de forma na barra se transforma. Puro.

import { marcoDe } from '../../progression/dominio';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import { registrarRecarga } from '../cargas';
import { habilidadeDoAtor, perfilPara } from '../perfil';
import type { AjustesDaForma, Animal, DefinicaoAnimal } from './dados';
import { curarAoTrocar } from './garras';
import { anotarQuimera, passoDaRotacao } from './rotacao';
import { ticksDe } from '../../core/tempo';
import { vivo } from '../../entities/entidade';

export type Transicao = 'entrar' | 'quimera' | 'sair' | 'tirar';

/** O animal que a skill transforma (null: a skill não é de forma). */
export const animalDaSkill = (ctx: Pick<ContextoSimulacao, 'conteudo'>, habilidadeId: string): Animal | null =>
  ctx.conteudo.druida.porSkill.get(habilidadeId) ?? null;

export const corpoDe = (e: Entidade): Animal | null => e.formaCorpo ?? null;
export const doadorDe = (e: Entidade): Animal | null => e.formaDoador ?? null;
export const emForma = (e: Entidade): boolean => !!e.formaCorpo;
export const emQuimera = (e: Entidade): boolean => !!e.formaCorpo && !!e.formaDoador;

export function definicaoDoAnimal(ctx: Pick<ContextoSimulacao, 'conteudo'>, a: Animal): DefinicaoAnimal {
  const d = ctx.conteudo.druida.animais.get(a);
  if (!d) throw new Error(`druida: animal sem definição "${a}"`);
  return d;
}

/** O que a skill do animal `a` faz no estado atual (a tabela do cabeçalho). */
export function transicaoDe(e: Entidade, a: Animal): Transicao {
  const corpo = corpoDe(e);
  const doador = doadorDe(e);
  if (!corpo) return 'entrar';
  if (doador) return corpo === a || doador === a ? 'tirar' : 'entrar';
  return corpo === a ? 'sair' : 'quimera';
}

/** Começa a recarga da skill do animal que saiu (a recarga de forma corre a partir da saída). */
function recarregar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Animal): void {
  const id = definicaoDoAnimal(ctx, a).skill;
  const hab = habilidadeDoAtor(ctx, e, id, estado.tick);
  if (!hab || hab.recargaMs <= 0) return;
  // O Mestre de Feras volta antes à forma (a chave `recargaFormaPct` dos estilos).
  const ms = hab.recargaMs * (1 + perfilPara(ctx, e, hab).recargaPct / 100) * Math.max(0, 1 - marcoDe(ctx, e, 'recargaFormaPct') / 100);
  registrarRecarga(estado, `${e.id}_${id}`, ms, hab);
}

/** O prazo de uma forma (ou da quimera) que começa agora. */
function prazo(estado: EstadoJogo, ctx: ContextoSimulacao, quimera: boolean): number {
  const d = ctx.balance.ajustesClasses.aventureiro.druida.duracao;
  return estado.tick + ticksDe(quimera ? d.quimeraMs : d.formaMs);
}

/** `ate`: o novo prazo (undefined mantém o que restava). */
function mudar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, corpo: Animal | null, doador: Animal | null, saida: EventoSimulacao[], ate?: number): void {
  const antes = corpoDe(e);
  delete e.formaPausaTick;
  e.formaCorpo = corpo;
  e.formaDoador = corpo ? doador : null;
  if (e.formaDoador) (e.perfuracao ??= {}).quimera = 3;
  else if (e.perfuracao) delete e.perfuracao.quimera;
  if (!corpo) e.formaAteTick = null;
  else if (ate !== undefined) e.formaAteTick = ate;
  if (!corpo || ate !== undefined) e.formaPrazoDesdeTick = corpo ? estado.tick : null;
  if (corpo) e.formaUltima = corpo;
  e.formaDesdeTick = estado.tick;
  anotarQuimera(e);
  saida.push({ t: 'formaMudou', tick: estado.tick, id: e.id, corpo, doador: e.formaDoador, antes });
  // 25/12/2026 (D-247): toda troca de forma cura, também sair, tirar uma parte e o fim do prazo.
  curarAoTrocar(estado, ctx, e, saida);
}

/**
 * Aplica a skill de forma do animal `a`. Devolve a transição feita: `entrar` e `quimera` pedem o golpe de entrada (quem
 * chama lança a skill); `sair` e `tirar` já terminaram aqui (com a recarga da parte que saiu).
 */
export function aplicarForma(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Animal, saida: EventoSimulacao[]): Transicao {
  const t = transicaoDe(e, a);
  const corpo = corpoDe(e);
  const doador = doadorDe(e);
  if (t === 'entrar') mudar(estado, ctx, e, a, null, saida, prazo(estado, ctx, false));
  else if (t === 'quimera') mudar(estado, ctx, e, corpo, a, saida, prazo(estado, ctx, true));
  else if (t === 'sair') {
    mudar(estado, ctx, e, null, null, saida);
    recarregar(estado, ctx, e, a);
  } else {
    // Na quimera, a skill de uma das partes tira só essa parte; a outra vira o corpo.
    mudar(estado, ctx, e, corpo === a ? doador : corpo, null, saida);
    recarregar(estado, ctx, e, a);
  }
  return t;
}

/** Devolve somente o tempo que a forma passou servindo de montaria. */
export function retomarForma(e: Entidade, tick: number): void {
  if (e.formaPausaTick === undefined) return;
  const pausa = Math.max(0, tick - e.formaPausaTick);
  if (e.formaPrazoDesdeTick != null) e.formaPrazoDesdeTick += pausa;
  if (e.formaAteTick != null) e.formaAteTick = Math.max(e.formaAteTick + pausa, e.giganteAteTick ?? 0);
  delete e.formaPausaTick;
}

/**
 * A cada tick: o fim do prazo. A quimera perde o 1º animal e fica no 2º (prazo renovado); a forma simples volta a
 * humano. A recarga do animal que saiu começa aí. Enquanto a ultimate é conjurada e o gigante dura, o prazo espera.
 */
export function processarFormas(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  for (const e of estado.entidades) {
    // Também corrige personagens salvos com a pausa antiga, sem passageiro.
    if (e.formaPausaTick !== undefined && (e.montariaDruida?.papel !== 'druida' || e.montariaDruida.pedidoAteTick !== null)) retomarForma(e, tick);
    if (!e.formaCorpo || e.formaAteTick == null || e.formaPausaTick !== undefined || tick < e.formaAteTick) continue;
    // A ultimate segura a forma: durante a conjuração dela e enquanto o gigante dura.
    if (!vivo(e) || (e.giganteAteTick ?? 0) > tick || (e.acao && ctx.conteudo.ultimates.has(e.acao.habilidadeId))) continue;
    const corpo = e.formaCorpo;
    const doador = e.formaDoador ?? null;
    if (doador) mudar(estado, ctx, e, doador, null, saida, prazo(estado, ctx, false));
    else mudar(estado, ctx, e, null, null, saida);
    recarregar(estado, ctx, e, corpo);
  }
}

/** Desfaz a forma sem recarga (a morte, o fim do Mundo, o renascer). */
export function voltarAHumano(e: Entidade): void {
  if (e.formaCorpo === undefined && e.formaDoador === undefined) return;
  e.formaCorpo = null;
  e.formaDoador = null;
  anotarQuimera(e);
  e.formaAteTick = null;
  e.formaPrazoDesdeTick = null;
  delete e.formaPausaTick;
  e.giganteAteTick = null;
}

const NEUTRO: AjustesDaForma = { velocidadePct: 0, defesaPct: 0, danoRecebidoPct: 0 };

/** Os ajustes da forma agora: o corpo inteiro, o doador na fração da quimera, e o dano extra do corpo grande. */
export function ajustesDaForma(ctx: ContextoSimulacao, e: Entidade): AjustesDaForma {
  const corpo = corpoDe(e);
  if (!corpo) return NEUTRO;
  const c = definicaoDoAnimal(ctx, corpo).ajustes;
  const doador = doadorDe(e);
  if (!doador) return c;
  const q = ctx.balance.ajustesClasses.aventureiro.druida.quimera;
  const d = definicaoDoAnimal(ctx, doador).ajustes;
  const f = q.doadorPct / 100;
  return {
    velocidadePct: c.velocidadePct + d.velocidadePct * f,
    defesaPct: c.defesaPct + d.defesaPct * f,
    // O Sobrevivente segura melhor o corpo grande da quimera (a chave `quimeraDefesaPct` dos estilos).
    danoRecebidoPct: c.danoRecebidoPct + d.danoRecebidoPct * f + Math.max(0, q.danoRecebidoPct - marcoDe(ctx, e, 'quimeraDefesaPct')),
  };
}

/** O multiplicador de velocidade da forma (1 em humano), com a rotação cheia (D-247). */
export const velocidadeDaForma = (ctx: ContextoSimulacao, e: Entidade): number => (1 + ajustesDaForma(ctx, e).velocidadePct / 100) * passoDaRotacao(ctx, e);

/** O multiplicador da defesa da ficha na forma (1 em humano): o urso e o tatu encouraçados, o falcão leve. */
export const defesaDaForma = (ctx: ContextoSimulacao, e: Entidade): number => (e.formaCorpo ? Math.max(0, 1 + ajustesDaForma(ctx, e).defesaPct / 100) : 1);

/** O multiplicador do dano que chega a quem está em forma (1 em humano). */
export const danoRecebidoDaForma = (ctx: ContextoSimulacao, e: Entidade): number => Math.max(0.2, 1 + ajustesDaForma(ctx, e).danoRecebidoPct / 100);

/** A forma voa (o falcão no corpo) ou nada sem perder a luta (o sapo no corpo ou doando as pernas). */
export const formaVoa = (ctx: ContextoSimulacao, e: Entidade): boolean => !!e.formaCorpo && definicaoDoAnimal(ctx, e.formaCorpo).voa;
export const formaNada = (ctx: ContextoSimulacao, e: Entidade): boolean =>
  [corpoDe(e), doadorDe(e)].some((a) => !!a && definicaoDoAnimal(ctx, a).nada);

/**
 * O golpe do básico da vez na forma, pelo contador das armas (n = 0, 1, 2 em ciclo): o animal alterna os três golpes
 * dele; a quimera dá o das garras (o básico da arma, pela pegada do corpo), o golpe natural do corpo e o da peça doada.
 * Em humano, null (o básico da arma).
 */
export function golpeDaForma(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, basicoDaArma: string, n: number): string | null {
  const corpo = corpoDe(e);
  if (!corpo) return null;
  const c = definicaoDoAnimal(ctx, corpo);
  const i = ((n % 3) + 3) % 3;
  const doador = doadorDe(e);
  if (!doador) return c.golpes[i] ?? c.golpes[0];
  return i === 0 ? basicoDaArma : i === 1 ? c.golpes[0] : definicaoDoAnimal(ctx, doador).peca;
}

/** O golpe é um golpe de forma (do animal ou da peça doada)? */
export const ehGolpeDeForma = (ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): boolean => ctx.conteudo.druida.golpes.has(id);
