// A ultimate do Alquimista e os círculos (06/12/2026, D-215). A ultimate pedida com um círculo escolhido vai para ele,
// e todo círculo dele que a área da ultimate atinge vira círculo da ultimate: guarda a ultimate com o elemento dela,
// pode ser alimentado (sem responder nem mudar de elemento) e o Liberar solta a ultimate do centro, mais forte e maior
// quanto mais cheio. A ultimate que vai a um círculo escolhido fica toda nele; a que não vai sai enfraquecida
// (`circulosAlquimicos.ultimate.diretaPct`). Os números ficam em `balance.circulosAlquimicos.ultimate`. Puro.

import type { Celula, EntidadeId } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type FaseAgendada } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { resolverHabilidade } from '../compilar-habilidade';
import { ehElemento } from '../elementos';
import { celulasDaForma } from '../formas';
import { celulaOcupada, chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { ultimateDaEtapa } from '../ultimates';
import { circuloDe, circuloMirado, eventoDoCirculo, regrasDosCirculos, removerCirculo } from './nucleo';
import { cheioDe, dentroDoCirculo, type CirculoAlquimico } from './tipos';

/** A classe tem a regra dos círculos na ultimate (o Alquimista, `ultimates.json`, campo `classes`). */
const temCirculos = (ctx: ContextoSimulacao, e: Pick<Entidade, 'classeId'>): boolean => !!ctx.conteudo.ultimatesDaClasse.get(e.classeId ?? '')?.circulos;

/**
 * No pedido da ultimate (core/simulacao.ts): com um círculo escolhido e sem um hostil pedido (ou com a mira dentro
 * dele), a ultimate vai ao centro do círculo, e o círculo fica marcado para recebê-la inteira.
 */
export function alvoDaUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: EntidadeId | Celula | undefined): EntidadeId | Celula | undefined {
  if (ator.alquimia) delete ator.alquimia.ultimateNoCirculo;
  if (typeof alvo === 'string' || !estado.circulos || !temCirculos(ctx, ator)) return alvo;
  const c = circuloMirado(estado, ctx, ator);
  if (!c || c.donoId !== ator.id || (alvo && !dentroDoCirculo(c, alvo))) return alvo;
  ator.alquimia = { ...ator.alquimia, ultimateNoCirculo: c.id };
  return { x: c.x, y: c.y };
}

/**
 * No lançamento da ultimate (combat/acao.ts > lancar): os círculos do dono que a área dela atinge (e o escolhido)
 * viram círculos da ultimate. Devolve true quando a ultimate foi a um círculo escolhido: ela fica toda nele.
 */
export function ultimateNosCirculos(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, mira: Celula, saida: EventoSimulacao[]): boolean {
  const escolhidoId = ator.alquimia?.ultimateNoCirculo;
  if (ator.alquimia) delete ator.alquimia.ultimateNoCirculo;
  if (!estado.circulos?.length || !temCirculos(ctx, ator)) return false;
  const r = regrasDosCirculos(ctx);
  const de = celulaOcupada(ator);
  const escolhido = circuloDe(estado, escolhidoId);
  const noAlvo = escolhido && !escolhido.ultimate && chebyshev(de, escolhido) <= r.selecaoRaio ? escolhido : undefined;
  const celulas = [...celulasDaForma(hab, de, mira, ctx.fase), mira];
  const atingidos = estado.circulos.filter((c) => c.donoId === ator.id && !c.ultimate && (c === noAlvo || celulas.some((p) => dentroDoCirculo(c, p))));
  if (atingidos.length === 0) return false;
  const elemento = ehElemento(hab.elemento) ? hab.elemento : null;
  for (const c of atingidos) {
    // O par da Transposição se solta: o círculo da ultimate sai do chão sozinho quando libera.
    const par = circuloDe(estado, c.parId);
    if (par) delete par.parId;
    delete c.parId;
    c.ultimate = { id: ultimateDaEtapa(ctx.conteudo.ultimates, hab.id), chave: hab.chave, elemento, basePct: r.ultimate.vazioPct / atingidos.length };
    c.mistura = elemento ? { [elemento]: Math.max(1, c.carga) } : { neutro: Math.max(1, c.carga) };
    c.ateTick = Math.max(c.ateTick, estado.tick + ticksDe(r.ultimate.duracaoMs));
    eventoDoCirculo(estado, c, 'convertido', saida, { elemento });
  }
  return !!noAlvo;
}

/** A força da ultimate que não saiu de um círculo (a direta), para quem tem a regra dos círculos; 1 para o resto. */
export function fatorDaUltimateDireta(ctx: ContextoSimulacao, e: Pick<Entidade, 'classeId'>, hab: Habilidade): number {
  if (hab.doCirculo || !temCirculos(ctx, e) || !ctx.conteudo.ultimates.has(ultimateDaEtapa(ctx.conteudo.ultimates, hab.id))) return 1;
  return regrasDosCirculos(ctx).ultimate.diretaPct / 100;
}

/** A direção do dono ao centro do círculo (parado em cima, para baixo). */
function direcaoAoCirculo(dono: Entidade, c: CirculoAlquimico): { x: number; y: number } {
  const dx = c.x - dono.x;
  const dy = c.y - dono.y;
  const d = Math.hypot(dx, dy);
  return d < 0.01 ? { x: 0, y: 1 } : { x: dx / d, y: dy / d };
}

/**
 * Libera o círculo da ultimate: a ultimate sai do centro (uma fase agendada para agora, com a força, as células a mais
 * e o elemento guardado), e o círculo sai do chão. A forma de linha ou de cone aponta para longe do dono.
 */
export function liberarUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, saida: EventoSimulacao[]): void {
  const u = c.ultimate;
  const dono = buscarEntidade(estado, c.donoId);
  const hab = u ? resolverHabilidade(ctx, u.chave) : undefined;
  if (!u || !hab || !dono || !vivo(dono)) {
    removerCirculo(estado, c);
    return;
  }
  const r = regrasDosCirculos(ctx).ultimate;
  const k = cheioDe(c);
  const pct = u.basePct + (r.cheioPct - r.vazioPct) * k;
  const raio = Math.round(r.raioMaisCheio * k);
  const dir = direcaoAoCirculo(dono, c);
  const longe = Math.max(1, hab.raioArea + raio);
  const aponta = hab.tipoArea === 'cone' || hab.tipoArea === 'linha';
  const mira = aponta ? { x: Math.round(c.x + dir.x * longe), y: Math.round(c.y + dir.y * longe) } : { x: c.x, y: c.y };
  (estado.fases ??= []).push({ atorId: dono.id, chave: u.chave, alvoId: null, x: mira.x, y: mira.y, tick: estado.tick, origemX: c.x, origemY: c.y, escalaPct: pct, escalaRaio: raio, ...(u.elemento && { elementoFixo: u.elemento }) });
  const atingidos = estado.entidades.filter((e) => vivo(e) && e.id !== dono.id && podeFerir(dono, e, ctx.modo) && Math.hypot(e.px - c.x, e.py - c.y) <= c.raio + hab.raioArea + raio + 0.5);
  eventoDoCirculo(estado, c, 'liberado', saida, { elemento: u.elemento, peso: c.carga, alvos: atingidos.map((e) => e.id), deX: mira.x, deY: mira.y, raioMais: raio });
  removerCirculo(estado, c);
}

/**
 * A skill de uma fase solta de um círculo (combat/acao.ts > processarFases): mais forte, com a área e o alcance
 * maiores, no elemento guardado. O golpe de toque (ou de tiro) solto do círculo cai em área em volta da mira.
 */
export function habDaFaseDoCirculo(hab: Habilidade, f: FaseAgendada): Habilidade {
  if (f.escalaPct === undefined) return hab;
  const k = f.escalaPct / 100;
  const mais = f.escalaRaio ?? 0;
  const vira = hab.politicaImpacto === 'contato' || hab.politicaImpacto === 'projetil';
  const temArea = vira || hab.politicaImpacto === 'area';
  return {
    ...hab, multDano: hab.multDano * k, multCura: hab.multCura * k, alcanceCelulas: hab.alcanceCelulas + mais, doCirculo: true,
    raioArea: temArea ? Math.max(vira ? 1 : 0, hab.raioArea) + mais : hab.raioArea,
    ...(vira && { politicaImpacto: 'area' as const, tipoArea: 'quadrado' as const }),
    ...(f.elementoFixo && { elemento: f.elementoFixo }),
  };
}

/**
 * As etapas que a ultimate solta do círculo agendou herdam a força, as células a mais, o elemento e a origem; a que
 * sairia de quem conjura sai do centro do círculo.
 */
export function herdarDoCirculo(estado: EstadoJogo, ator: Entidade, antes: number, f: FaseAgendada): void {
  if (f.escalaPct === undefined || f.origemX === undefined || f.origemY === undefined) return;
  const aqui = celulaOcupada(ator);
  for (const g of (estado.fases ?? []).slice(antes)) {
    if (g.atorId !== ator.id || g.escalaPct !== undefined) continue;
    Object.assign(g, { escalaPct: f.escalaPct, escalaRaio: f.escalaRaio ?? 0, origemX: f.origemX, origemY: f.origemY, ...(f.elementoFixo && { elementoFixo: f.elementoFixo }) });
    if (g.alvoId === null && g.x === aqui.x && g.y === aqui.y) Object.assign(g, { x: f.origemX, y: f.origemY });
  }
}
