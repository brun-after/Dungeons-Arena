// Encarnação elemental do Mago (marco 22, 23/10/2026, D-089). O Mago assume o elemento da última magia ofensiva de
// fogo, gelo ou raio e fica com ele até lançar outra desses três (as de outros elementos não trocam):
//   fogo -> magias +5% de dano e, a cada segundo, queima os hostis a 1 célula;
//   gelo -> recebe 10% menos dano, e quem o golpeia de perto fica resfriado;
//   raio -> anda 15% mais rápido, e as magias que saltam (e as de projétil) ganham um salto.
// Zera na troca de fase. Ajuste de 24/10/2026 (D-091): dura `duracaoMs` (12 s) desde a última magia do elemento.
// Marco 24 (24/10/2026, D-095): as gerais de terra, veneno, sombra e sagrado nas teclas abrem as encarnações de terra,
// veneno, trevas e luz (`sagrado`); trocar de elemento até `duplaJanelaMs` depois da última magia do anterior funde os
// dois numa encarnação dupla por `duplaDuracaoMs`. A sintonia psíquica estende, a arcana e a técnica renovam e a
// vertente Arquimago dobra a duração. O efeito das novas e das duplas fica em combat/encarnacao-efeitos.ts.
// 09/11/2026 (D-143): a carga elemental dura 10 s e pesa: o Mago anda `lentidaoPct` mais devagar enquanto encarnado.
// Qualquer skill recomeça a contagem; o ataque básico descarrega metade do que falta.
// Marco 62 (13/12/2026, D-225): a sobrecarga (combat/sobrecarga.ts) faz os bônus crescerem por estágio, e o toque
// elemental substitui a queima do fogo em volta.
// Números em balance.ajustesClasses.mago.encarnacao.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { msDe, ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { ehBasico } from './basico';
import { aplicarEfeito } from './efeitos';
import { ehElemento, type Elemento } from './elementos';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { construirEfeito } from './registro-efeitos';
import { definicaoDe } from './compilar-habilidade';
import { efeitosDeSintonia, somaDeSintonia } from '../progression/sintonia';
import { pulsarEncarnacao } from './encarnacao-efeitos';
import { fatorDeDominio } from '../progression/dominio';
import { duracaoDaDuplaDoArcano, marcosDoMago } from './marcos-mago';

export const ELEMENTOS_ENCARNAVEIS = ['fogo', 'gelo', 'raio', 'terra', 'veneno', 'trevas', 'sagrado'] as const;
export type ElementoEncarnado = (typeof ELEMENTOS_ENCARNAVEIS)[number];
/** Os três de sempre; os outros quatro abrem pela sintonia (`encarnar`). */
const BASE: readonly Elemento[] = ['fogo', 'gelo', 'raio'];

/** Os elementos que este Mago encarna agora. */
export function encarnaveis(ctx: ContextoSimulacao, e: Entidade, tick: number): Elemento[] {
  return [...BASE, ...efeitosDeSintonia(ctx, e, 'encarnar', tick).map((ef) => ef.elemento as Elemento)];
}

const ehEncarnavel = (x: string | null | undefined): x is ElementoEncarnado => (ELEMENTOS_ENCARNAVEIS as readonly string[]).includes(x ?? '');

/** É Mago (pela bolsa ou, na rede, pelo `classeId`), não invocação. */
export function ehMago(e: Entidade): boolean {
  return (e.bolsa?.classeId ?? e.classeId ?? '') === 'mago' && !e.invocacao;
}

/** O elemento encarnado agora, se houver. */
export function encarnacaoDe(e: Entidade): ElementoEncarnado | null {
  return ehMago(e) && e.encarnacao ? e.encarnacao : null;
}

/** Ao lançar: estende ou renova pela sintonia (psíquica, arcana, técnica). */
function estenderOuRenovar(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, tick: number): void {
  if (!e.encarnacao || e.encarnacaoAteTick === undefined) return;
  const familia = definicaoDe(ctx, hab.id)?.familiaGeral;
  for (const ef of efeitosDeSintonia(ctx, e, 'encarnacaoEstende', tick)) if (familia && ef.familia === familia) e.encarnacaoAteTick += ticksDe(ef.ms);
  for (const ef of efeitosDeSintonia(ctx, e, 'encarnacaoRenova', tick)) {
    const vale = ef.habilidade === hab.id || (ef.habilidade === 'fisico' && hab.tipoAtaque === 'fisico' && !!hab.formulaDano);
    if (vale) e.encarnacaoAteTick = Math.max(e.encarnacaoAteTick, tick + ticksDe(ef.ms || duracaoDaEncarnacao(ctx, e, tick)));
  }
}

/** A duração da encarnação (a vertente Arquimago dobra). */
function duracaoDaEncarnacao(ctx: ContextoSimulacao, e: Entidade, tick: number): number {
  // Marco 28 (D-127): o Arcano estende a encarnação.
  return ctx.balance.ajustesClasses.mago.encarnacao.duracaoMs * (1 + somaDeSintonia(ctx, e, 'encarnacaoDuracao', 'pct', tick) / 100) * fatorDeDominio(ctx, e, 'encarnacao');
}

/** O elemento que esta magia encarna (Seta e Agulha contam como o encarnado, na vertente Arquimago). */
export function elementoDaMagia(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, tick: number): Elemento | null {
  if (e.encarnacao && efeitosDeSintonia(ctx, e, 'contaComoElemento', tick).some((ef) => ef.habilidade === hab.id)) return e.encarnacao;
  return hab.elemento;
}

/**
 * Ao lançar: uma magia ofensiva de elemento encarnável troca (ou renova) a encarnação; trocar logo depois da última
 * magia do elemento anterior funde os dois. Devolve se trocou.
 */
export function encarnar(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, tick: number): boolean {
  if (!ehMago(e)) return false;
  estenderOuRenovar(ctx, e, hab, tick);
  const conta = elementoDaMagia(ctx, e, hab, tick) !== hab.elemento;
  const novo = hab.formulaDano || conta ? elementoDaMagia(ctx, e, hab, tick) : null;
  if (!ehEncarnavel(novo) || !encarnaveis(ctx, e, tick).includes(novo)) return false;
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  const anterior = e.encarnacao;
  const ultimo = e.encarnacaoUltimoTick;
  e.encarnacaoAteTick = Math.max(e.encarnacaoAteTick ?? 0, tick + ticksDe(duracaoDaEncarnacao(ctx, e, tick)));
  e.encarnacaoUltimoTick = tick;
  if (anterior === novo) return false;
  e.encarnacao = novo;
  if (anterior && ultimo !== undefined && tick - ultimo <= ticksDe(r.duplaJanelaMs)) fundir(ctx, e, anterior, novo, tick);
  return true;
}

/** A encarnação dupla dos dois elementos (a vertente Alquimista fixa uma só). */
function fundir(ctx: ContextoSimulacao, e: Entidade, a: ElementoEncarnado, b: ElementoEncarnado, tick: number): void {
  const fixa = efeitosDeSintonia(ctx, e, 'duplaFixa', tick)[0]?.habilidade;
  const dupla = fixa ?? ctx.conteudo.sintonia.encarnacoesDuplas.find((d) => d.elementos.includes(a) && d.elementos.includes(b))?.id;
  if (!dupla) return;
  const extra = efeitosDeSintonia(ctx, e, 'duplaDuracao', tick).filter((ef) => ef.habilidade === dupla).reduce((s, ef) => s + ef.pct, 0);
  e.encarnacaoDupla = dupla;
  e.encarnacaoDuplaAteTick = tick + ticksDe(ctx.balance.ajustesClasses.mago.encarnacao.duplaDuracaoMs * (1 + extra / 100) * duracaoDaDuplaDoArcano(ctx, e));
}

/** A encarnação dupla agora (id), se houver. */
export function duplaDe(e: Entidade, tick: number): string | null {
  return ehMago(e) && e.encarnacaoDupla && (e.encarnacaoDuplaAteTick ?? 0) > tick ? e.encarnacaoDupla : null;
}

/** Marco 24 (25/10/2026): os dois elementos da dupla ativa (para o visual), se houver. */
export function elementosDaDupla(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, tick: number): readonly [Elemento, Elemento] | null {
  const id = duplaDe(e, tick);
  const par = id ? ctx.conteudo.sintonia.encarnacoesDuplas.find((d) => d.id === id)?.elementos : undefined;
  if (!par || !ehElemento(par[0]) || !ehElemento(par[1])) return null;
  return [par[0], par[1]];
}

/** Quanto falta da encarnação, em ms (0 sem encarnação). */
export function restanteEncarnacaoMs(e: Entidade, tick: number): number {
  return encarnacaoDe(e) && e.encarnacaoAteTick !== undefined ? Math.max(0, msDe(e.encarnacaoAteTick - tick)) : 0;
}

/** D-225: o estágio da sobrecarga (0 a 3), lido aqui sem passar por combat/sobrecarga.ts (que lê este arquivo). */
function estagio(ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade): number {
  const pct = e.sobrecarga ?? 0;
  return ctx.balance.ajustesClasses.mago.encarnacao.sobrecarga.estagiosPct.filter((l) => pct >= l).length;
}

/** Fogo: multiplicador das magias (dano mágico) do Mago. */
export function multiplicadorEncarnacao(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade): number {
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  // Marco 62 (13/12/2026, D-225): o bônus cresce com o estágio da sobrecarga.
  const fogo = encarnacaoDe(e) === 'fogo' && hab.tipoAtaque === 'magico' ? 1 + (r.fogoDanoPct + estagio(ctx, e) * r.sobrecarga.fogoDanoPctPorEstagio) / 100 : 1;
  // D-225: o básico do Mago é fraco (a força dele está na Descarga).
  const basico = ehBasico(e, hab.id) ? r.sobrecarga.basicoMult : 1;
  // Marco 28 (D-127): o Arcano fortalece a parte elemental (as magias com elemento).
  return fogo * basico * (hab.elemento ? fatorDeDominio(ctx, e, 'elemental') : 1);
}

/** Gelo: multiplicador do dano que o Mago recebe. */
export function protecaoEncarnacao(ctx: ContextoSimulacao, e: Entidade): number {
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  return encarnacaoDe(e) === 'gelo' ? 1 - (r.geloReducaoPct + estagio(ctx, e) * r.sobrecarga.geloReducaoPctPorEstagio) / 100 : 1;
}

/** Raio: multiplicador do movimento. D-143: a canalização da carga deixa o Mago encarnado mais lento. */
export function velocidadeEncarnacao(ctx: ContextoSimulacao, e: Entidade): number {
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  const encarnado = encarnacaoDe(e);
  if (!encarnado) return 1;
  // D-225: mais tomado pelo elemento, mais o elemento o leva (a lentidão da carga diminui por estágio).
  const n = estagio(ctx, e), s = r.sobrecarga;
  return (encarnado === 'raio' ? 1 + (r.raioVelocidadePct + n * s.raioVelocidadePctPorEstagio) / 100 : 1) * (1 - Math.max(0, r.lentidaoPct - n * s.lentidaoMenosPctPorEstagio) / 100);
}

/**
 * 09/11/2026 (D-143): o que a ação faz com a carga elemental já encarnada. A skill recomeça a contagem; o ataque
 * básico corta pela metade o que falta (e a lentidão junto).
 */
export function aoAgirEncarnado(ctx: ContextoSimulacao, e: Entidade, basico: boolean, tick: number): void {
  if (!encarnacaoDe(e) || e.encarnacaoAteTick === undefined) return;
  if (basico && (e.sobrecarga ?? 0) >= 100) return;
  if (basico) e.encarnacaoAteTick = tick + Math.ceil(Math.max(0, e.encarnacaoAteTick - tick) / 2);
  else e.encarnacaoAteTick = Math.max(e.encarnacaoAteTick, tick + ticksDe(duracaoDaEncarnacao(ctx, e, tick)));
}

/** Raio: saltos extras das magias com projétil ou que já saltam. Marco 24: as duplas Plasma e Relâmpago negro somam. */
export function saltosEncarnacao(e: Entidade | undefined, hab: Habilidade, ctx?: ContextoSimulacao, tick = 0): number {
  if (!e || hab.tipoAtaque !== 'magico' || (hab.politicaImpacto !== 'projetil' && !hab.saltos)) return 0;
  const dupla = duplaDe(e, tick);
  const efeitos = dupla && ctx ? ctx.conteudo.sintonia.encarnacoesDuplas.find((d) => d.id === dupla)?.efeitos ?? [] : [];
  return (encarnacaoDe(e) === 'raio' ? 1 : 0) + efeitos.filter((ef) => ef.t === 'saltoExtra').reduce((s, ef) => s + ef.n, 0);
}

/** Gelo: quem golpeou o Mago de perto fica resfriado. */
export function reagirAoGolpe(estado: EstadoJogo, ctx: ContextoSimulacao, mago: Entidade, atacante: Entidade | undefined, saida: EventoSimulacao[]): void {
  if (!atacante || atacante === mago || encarnacaoDe(mago) !== 'gelo' || !vivo(atacante)) return;
  if (chebyshev(celulaOcupada(mago), celulaOcupada(atacante)) > 1 || !podeFerir(mago, atacante, ctx.modo)) return;
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  aplicarEfeito(estado, ctx, atacante, construirEfeito('resfriado', { duracaoMs: r.geloResfriarMs }), { id: mago.id, x: mago.x, y: mago.y }, null, saida);
}

/**
 * O fim das encarnações, os marcos do Arcano e o pulso das encarnações de dados. D-225: a queima do fogo em volta deu
 * lugar ao toque elemental de todos os elementos (combat/sobrecarga.ts).
 */
export function processarEncarnacoes(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const r = ctx.balance.ajustesClasses.mago.encarnacao;
  // A encarnação vencida se apaga.
  for (const e of estado.entidades) {
    if (e.encarnacao && (e.encarnacaoAteTick ?? 0) <= estado.tick) {
      delete e.encarnacao;
      delete e.encarnacaoAteTick;
      delete e.encarnacaoUltimoTick;
      // D-225: a sobrecarga vai junto (0 e null, que a rede leva).
      if (e.sobrecarga !== undefined) e.sobrecarga = 0;
      if (e.sobrecargaCheiaTick !== undefined) e.sobrecargaCheiaTick = null;
      saida.push({ t: 'encarnacaoAcabou', tick: estado.tick, id: e.id });
    }
    // Marco 24 (D-095): a dupla acaba no tempo dela ou junto com a encarnação.
    if (e.encarnacaoDupla && (!e.encarnacao || (e.encarnacaoDuplaAteTick ?? 0) <= estado.tick)) {
      delete e.encarnacaoDupla;
      delete e.encarnacaoDuplaAteTick;
    }
  }
  // Marco 28 (D-127): os marcos do Arcano (rastro e orbes), cada um no próprio ritmo.
  for (const mago of estado.entidades) {
    const encarnado = vivo(mago) ? encarnacaoDe(mago) : null;
    if (encarnado) marcosDoMago(estado, ctx, mago, encarnado, saida);
  }
  if (estado.tick % Math.max(1, ticksDe(r.fogoIntervaloMs)) !== 0) return;
  for (const mago of estado.entidades) {
    if (!vivo(mago) || !encarnacaoDe(mago)) continue;
    // Marco 24 (D-095): o pulso das encarnações novas (veneno em volta, vida dos aliados perto na luz).
    pulsarEncarnacao(estado, ctx, mago, saida);
  }
}
