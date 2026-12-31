// A sobrecarga do Mago (marco 62, 13/12/2026, D-225). A encarnação deixa de ser só um bônus pequeno e vira uma
// transformação que cresce:
// - cada magia do elemento encarnado (ou da dupla) enche a sobrecarga; trocar de elemento enche um pouco mais;
// - os estágios (`estagiosPct`) tomam o corpo do Mago pelo elemento (o visual lê `estagioDaSobrecarga`) e fortalecem
//   os bônus da encarnação (combat/encarnacao.ts) e o toque;
// - o toque elemental (do estágio `toqueEstagioMin` em diante): quem encosta no Mago encarnado leva dano e o estado
//   do elemento, e o Mago se cura numa parte do dano causado;
// - a carga cheia pode sair em voo ou na Mana Zone, e sozinha após o prazo. Apenas o retorno ao totem
//   habilita temporariamente o disparo mirado pelo básico. Todos os caminhos consomem a mesma carga.
// Os números ficam em balance.ajustesClasses.mago.encarnacao.sobrecarga. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import type { Celula } from '../core/comandos';
import { novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeFerir } from '../modos/relacao';
import { aplicarEfeito } from './efeitos';
import { ehElemento, type Elemento } from './elementos';
import { ehMago, elementoDaMagia, elementosDaDupla, encarnacaoDe } from './encarnacao';
import { fonteDaHabilidade } from './acao';
import { agendarFase } from './fases';
import { aplicarImpacto } from './golpe';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { construirEfeito } from './registro-efeitos';

type Regras = ContextoSimulacao['balance']['ajustesClasses']['mago']['encarnacao']['sobrecarga'];
const regras = (ctx: Pick<ContextoSimulacao, 'balance'>): Regras => ctx.balance.ajustesClasses.mago.encarnacao.sobrecarga;

/** O id da skill interna da descarga do elemento. */
export const descargaDe = (el: Elemento): string => `descarga_${el}`;

/** A sobrecarga agora (0 a 100); 0 sem encarnação. */
export function sobrecargaDe(e: Entidade): number {
  return encarnacaoDe(e) ? Math.max(0, Math.min(100, e.sobrecarga ?? 0)) : 0;
}

/** O estágio da transformação: 0 (só encarnado) a 3 (cheia). -1 sem encarnação. */
export function estagioDaSobrecarga(ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade): number {
  if (!encarnacaoDe(e)) return -1;
  const pct = sobrecargaDe(e);
  return regras(ctx).estagiosPct.filter((limite) => pct >= limite).length;
}

/** Os elementos em que o Mago está se transformando: o encarnado e, na dupla, o par. */
export function elementosDaTransformacao(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, tick: number): Elemento[] {
  const el = encarnacaoDe(e);
  if (!el) return [];
  const par = elementosDaDupla(ctx, e, tick);
  return par ? [el, ...par.filter((x) => x !== el)].slice(0, 2) : [el];
}

/** Zera a sobrecarga (0 e null: a rede leva os dois; a chave apagada não iria). */
export function zerarSobrecarga(e: Entidade): void {
  if (e.sobrecarga !== undefined) e.sobrecarga = 0;
  if (e.sobrecargaCheiaTick !== undefined) e.sobrecargaCheiaTick = null;
}

function ganhar(e: Entidade, pct: number, tick: number, saida: EventoSimulacao[]): void {
  const antes = e.sobrecarga ?? 0;
  if (antes >= 100 || pct <= 0) return;
  e.sobrecarga = Math.min(100, antes + pct * (e.movimentoClasse?.modo?.tipo === 'voo' ? 1.5 : 1));
  if (e.sobrecarga >= 100) {
    e.sobrecargaCheiaTick = tick;
    saida.push({ t: 'sobrecargaCheia', tick, id: e.id });
  }
}

const JANELA_BASICO_MS = 2500;

/** A volta também funciona sem uma magia anterior. Conserva a encarnação atual ou usa a afinidade. */
export function carregarNaAncora(ctx: ContextoSimulacao, e: Entidade, tick: number, ponta: string, saida: EventoSimulacao[]) {
  if (!ehMago(e) || !e.movimentoClasse) return;
  e.encarnacao ??= ponta === 'raio' || ponta === 'gelo' ? ponta : 'fogo';
  e.sobrecarga = 100;
  e.sobrecargaCheiaTick = tick;
  e.encarnacaoAteTick = Math.max(e.encarnacaoAteTick ?? 0, tick + ticksDe(regras(ctx).instavelMs) + 1);
  e.movimentoClasse.descargaBasicoAte = tick + ticksDe(JANELA_BASICO_MS);
  saida.push({ t: 'sobrecargaCheia', tick, id: e.id });
}

export function aoAgirComSobrecarga(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  mago: Entidade,
  hab: Habilidade,
  basico: boolean,
  trocou: boolean,
  alvo: Entidade | Celula,
  saida: EventoSimulacao[],
): boolean {
  if (!encarnacaoDe(mago)) return false;
  if (basico) {
    // Cheia, o básico solta a Descarga; antes disso, carrega um pouco (o básico fraco alimenta o golpe forte).
    if (sobrecargaDe(mago) >= 100 && (mago.movimentoClasse?.descargaBasicoAte ?? 0) > estado.tick) {
      descarregar(estado, ctx, mago, alvo, false, saida);
      return true;
    }
    ganhar(mago, regras(ctx).ganhoBasicoPct, estado.tick, saida);
    sustentarCarga(ctx, mago);
    return false;
  }
  const el = elementoDaMagia(ctx, mago, hab, estado.tick);
  if (!hab.formulaDano || !ehElemento(el ?? '') || !elementosDaTransformacao(ctx, mago, estado.tick).includes(el as Elemento)) return false;
  const r = regras(ctx);
  ganhar(mago, r.ganhoMagiaPct + (trocou ? r.ganhoTrocaPct : 0), estado.tick, saida);
  sustentarCarga(ctx, mago);
  return false;
}

function sustentarCarga(ctx: ContextoSimulacao, e: Entidade) {
  if (e.sobrecargaCheiaTick != null && sobrecargaDe(e) >= 100) {
    e.encarnacaoAteTick = Math.max(e.encarnacaoAteTick ?? 0, e.sobrecargaCheiaTick + ticksDe(regras(ctx).instavelMs) + 1);
  }
}

type Zona = { x: number; y: number; raio: number };

/** Sem alvo só a onda acerta. A mira da Âncora acrescenta um disparo no alvo, sem duplicar a onda. */
export function descarregar(estado: EstadoJogo, ctx: ContextoSimulacao, mago: Entidade, alvo: Entidade | Celula | null, instavel: boolean, saida: EventoSimulacao[], zona?: Zona): void {
  if (sobrecargaDe(mago) < 100) return;
  const elementos = elementosDaTransformacao(ctx, mago, estado.tick);
  const el = elementos[0];
  if (!el) return;
  if (alvo) {
    const h = ctx.conteudo.habilidades.get(descargaDe(el));
    if (h) agendarFase(estado, mago, descargaDe(el), alvo, h.conjuracaoMs);
  }
  const voo = mago.movimentoClasse?.modo;
  if (voo?.tipo === 'voo' && voo.ateTick !== undefined && voo.ateTick > estado.tick) {
    voo.duracaoVoo ??= voo.ateTick - voo.desdeTick;
    voo.ateTick += voo.duracaoVoo;
  }
  if (mago.movimentoClasse) delete mago.movimentoClasse.descargaBasicoAte;
  const raioOnda = ondaDe(estado, ctx, mago, elementos, saida, zona);
  zerarSobrecarga(mago);
  mago.mana = Math.min(mago.manaMax, mago.mana + Math.round((mago.manaMax * regras(ctx).manaDescargaPct) / 100));
  const o = zona ?? celulaOcupada(mago);
  const c = alvo && 'id' in alvo ? celulaOcupada(alvo) : alvo ?? o;
  saida.push({ t: 'descargaElemental', tick: estado.tick, id: mago.id, elementos, x: c.x, y: c.y, instavel, origemX: o.x, origemY: o.y, raioOnda });
}

/** O raio da onda da descarga: cresce com o nível (`ondaRaioBase` + 1 a cada `ondaNiveisPorCelula`, até `ondaRaioMax`). */
export function raioDaOnda(ctx: Pick<ContextoSimulacao, 'balance'>, mago: Pick<Entidade, 'nivel' | 'movimentoClasse'>): number {
  const r = regras(ctx);
  const base = Math.min(r.ondaRaioMax, r.ondaRaioBase + Math.floor(Math.max(0, mago.nivel - 1) / Math.max(1, r.ondaNiveisPorCelula)));
  return mago.movimentoClasse?.modo?.tipo === 'voo' ? base + 1 : Math.max(1, base - 1);
}

/**
 * A onda da descarga: no instante em que ela sai, um anel em volta do Mago fere os hostis no raio dele com a matéria
 * da descarga do elemento (`ondaMult` do dano dela). Devolve o raio.
 */
function ondaDe(estado: EstadoJogo, ctx: ContextoSimulacao, mago: Entidade, elementos: readonly Elemento[], saida: EventoSimulacao[], zona?: Zona): number {
  const raio = zona?.raio ?? raioDaOnda(ctx, mago);
  const centro = zona ?? celulaOcupada(mago);
  const alvos = estado.entidades.filter((e) => vivo(e) && e !== mago && podeFerir(mago, e, ctx.modo) &&
    (zona ? Math.hypot(e.px - zona.x, e.py - zona.y) <= raio + 0.5 : chebyshev(centro, celulaOcupada(e)) <= raio));
  for (const el of elementos) {
    const hab = ctx.conteudo.habilidades.get(descargaDe(el));
    if (!hab) continue;
    const f = fonteDaHabilidade(mago, ctx, estado.tick, hab);
    const preparada = zona || mago.movimentoClasse?.modo?.tipo === 'voo';
    const fonte = { ...f, ...(preparada && { preparoDefesa:'completo' as const }), multDano: (f.multDano * regras(ctx).ondaMult) / elementos.length };
    const acaoId = novoId(estado);
    alvos.forEach((e, indice) => { if (vivo(e)) aplicarImpacto(estado, ctx, e, { acaoId, fonte, hab, indice, secundario: true }, saida); });
  }
  return raio;
}

/** Entre personagens, a Descarga e a onda ferem `descargaPvpPct`% (contra monstros, inteiras): o duelo segue as metas. */
export function descargaEntrePersonagens(ctx: Pick<ContextoSimulacao, 'balance'>, atacante: Entidade | undefined, alvo: Entidade, hab: Habilidade): number {
  const personagem = (e: Entidade | undefined): boolean => !!e && !!(e.bolsa?.classeId ?? e.classeId) && !e.invocacao;
  return personagem(atacante) && personagem(alvo) && hab.id.startsWith('descarga_') ? regras(ctx).descargaPvpPct / 100 : 1;
}

/** A onda imediata e o impacto agendado usam a mesma família de descargas.
 * A vida vem do HP retirado pelo golpe, inclusive depois de zerar a carga. */
export function curarPelaDescarga(estado: EstadoJogo, ctx: ContextoSimulacao, mago: Entidade, alvo: Entidade, h: Habilidade, efetivo: number, saida: EventoSimulacao[]): void {
  if (efetivo <= 0 || mago === alvo || !ehMago(mago) || !h.elemento || h.id !== descargaDe(h.elemento) || !podeFerir(mago, alvo, ctx.modo)) return;
  const valor = Math.round(efetivo * regras(ctx).descargaCuraPct / 100);
  if (valor > 0 && vivo(mago) && mago.hp < mago.hpMax) aplicarEfeito(estado, ctx, mago, construirEfeito('cura', { valor }), mago, null, saida);
}

/** O valor de um toque: cresce com o nível e com o estágio. */
export function valorDoToque(ctx: Pick<ContextoSimulacao, 'balance'>, mago: Entidade): number {
  const r = regras(ctx);
  const estagio = Math.max(0, estagioDaSobrecarga(ctx, mago));
  return Math.max(1, Math.round((r.toqueBase + (mago.nivel * r.toquePctNivel) / 100) * (1 + (estagio * r.toquePctPorEstagio) / 100)));
}

/** O toque pode pôr o estado do elemento em `alvo` agora? (uma vez a cada `intervalo` ticks por Mago e elemento) */
function podeMarcar(alvo: Entidade, mago: Entidade, el: Elemento, tick: number, intervalo: number): boolean {
  const vistos = (mago.sintoniaVistos ??= {});
  const chave = `toque:${el}:${alvo.id}`;
  if (tick - (vistos[chave] ?? -Infinity) < intervalo) return false;
  vistos[chave] = tick;
  return true;
}

/** O toque elemental de um Mago: fere quem está encostado, aplica o estado do elemento e cura o Mago. */
function tocar(estado: EstadoJogo, ctx: ContextoSimulacao, mago: Entidade, saida: EventoSimulacao[]): void {
  const r = regras(ctx);
  const elementos = elementosDaTransformacao(ctx, mago, estado.tick);
  const centro = celulaOcupada(mago);
  const origem = { id: mago.id, x: mago.x, y: mago.y, perfuraPlaca: true };
  const valor = valorDoToque(ctx, mago);
  let causado = 0;
  for (const e of vizinhosDe(estado, centro.x, centro.y, r.toqueRaio)) {
    if (!vivo(e) || e === mago || !podeFerir(mago, e, ctx.modo) || chebyshev(centro, celulaOcupada(e)) > r.toqueRaio) continue;
    // O primeiro contato pode durar menos que um segundo. O intervalo é por vítima.
    const vistos = mago.sintoniaVistos ??= {};
    const chave = 'contato:' + e.id;
    if (estado.tick - (vistos[chave] ?? -Infinity) < ticksDe(r.toqueIntervaloMs)) continue;
    vistos[chave] = estado.tick;
    const antes = e.hp;
    aplicarEfeito(estado, ctx, e, construirEfeito('dano_direto', { valor }), origem, null, saida);
    causado += Math.max(0, antes - e.hp);
    for (const el of elementos) {
      const def = ctx.conteudo.elementos.get(el);
      // O estado só pega de novo depois de `toqueEstadoMs` (renovado a cada toque, o alvo ficava preso nele).
      if (def && vivo(e) && podeMarcar(e, mago, el, estado.tick, ticksDe(r.toqueEstadoMs))) aplicarEfeito(estado, ctx, e, def.estado, origem, null, saida);
    }
  }
  const cura = Math.round((causado * r.toqueCuraPct) / 100);
  if (cura > 0 && vivo(mago) && mago.hp < mago.hpMax) aplicarEfeito(estado, ctx, mago, construirEfeito('cura', { valor: cura }), origem, null, saida);
}

/** Por tick: o toque de cada Mago encarnado e a descarga instável de quem segurou a sobrecarga cheia demais. */
export function processarSobrecarga(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const r = regras(ctx);
  for (const mago of estado.entidades) {
    if (!vivo(mago) || !encarnacaoDe(mago)) continue;
    const cheia = mago.sobrecargaCheiaTick;
    if (cheia !== undefined && cheia !== null && sobrecargaDe(mago) >= 100 && estado.tick - cheia >= ticksDe(r.instavelMs)) {
      descarregar(estado, ctx, mago, null, true, saida);
    }
    if (estagioDaSobrecarga(ctx, mago) >= r.toqueEstagioMin) tocar(estado, ctx, mago, saida);
  }
}
