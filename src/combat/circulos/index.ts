// A porta dos círculos do Alquimista (marco 60, 05/12/2026, D-215): o que combat/acao.ts, core/simulacao.ts e
// combat/golpe.ts chamam. O resto mora em nucleo.ts (inscrever, alimentar), respostas.ts (o que cada tipo faz e o
// Liberar) e sustento.ts. Puro e determinístico.

import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import type { Habilidade } from '../habilidades';
import { circuloDaSkill, circuloMirado, golpeQueAlimenta, regrasDosCirculos } from './nucleo';
import { alimentar, apagar, chegarRespingos, liberar } from './respostas';
import { renovarGraca } from './sustento';
import { dentroDoCirculo, segmentoCruza, type CirculoAlquimico } from './tipos';

export { aoLancarNoCirculo, circuloMirado, rearmarCirculo, selecionarCirculo } from './nucleo';
export { reducaoNoCirculoPct, sustentoAoSofrer } from './sustento';
export { liberar } from './respostas';

/**
 * No pedido da skill (combat/acao.ts > iniciarAcao): a skill de círculo com o círculo já no chão libera na hora (true);
 * com um círculo escolhido como alvo, o golpe sem alvo próprio (ou mirado dentro dele) vai ao centro (a célula devolvida).
 */
export function pedidoDeCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, alvoPedido: string | Celula | undefined, saida: EventoSimulacao[]): true | Celula | undefined {
  if (hab.circulo) {
    const c = circuloDaSkill(estado, ator.id, hab.id);
    if (!c) return undefined;
    liberar(estado, ctx, c, saida);
    return true;
  }
  if (!golpeQueAlimenta(hab) || typeof alvoPedido === 'string') return undefined;
  const c = circuloMirado(estado, ctx, ator);
  if (!c || (alvoPedido && !dentroDoCirculo(c, alvoPedido))) return undefined;
  return { x: c.x, y: c.y };
}

/** O centro do círculo escolhido, para o ataque automático (o frasco vai a ele enquanto estiver escolhido). */
export function celulaDoCirculoMirado(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade): Celula | null {
  const c = estado.circulos ? circuloMirado(estado, ctx, ator) : undefined;
  return c ? { x: c.x, y: c.y } : null;
}

/**
 * A ultimate do Alquimista (a regra da classe com `circulos`, marco 59): a Transmutação Total libera todos os círculos dele duas vezes
 * seguidas (o eco volta ao chão com a mesma carga e mistura e libera `segundaMs` depois) e abre o Círculo Maior.
 */
export function aoUsarUltimateAlquimica(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]): void {
  const maior = ctx.conteudo.ultimatesDaClasse.get(ator.classeId ?? '')?.circulos;
  if (!maior) return;
  ator.alquimia = { ...ator.alquimia, maiorAteTick: estado.tick + ticksDe(maior.maiorMs) };
  const segunda = estado.tick + Math.max(1, ticksDe(regrasDosCirculos(ctx).transmutacaoTotal.segundaMs));
  for (const c of [...(estado.circulos ?? [])]) {
    if (c.donoId !== ator.id || !estado.circulos?.includes(c) || c.liberarNoTick !== undefined) continue;
    const eco = ecoDoCirculo(estado, c, segunda);
    liberar(estado, ctx, c, saida);
    (estado.circulos ??= []).push(eco);
  }
}

/** A cópia do círculo para a segunda liberação (clone explícito: a mistura, as doses e a força, sem o par nem a ligação). */
function ecoDoCirculo(estado: EstadoJogo, c: CirculoAlquimico, tick: number): CirculoAlquimico {
  const eco: CirculoAlquimico = { ...c, id: novoId(estado), mistura: { ...c.mistura }, doses: { ...c.doses }, pendentes: [], fonte: { ...c.fonte }, liberarNoTick: tick, ateTick: Math.max(c.ateTick, tick + 1) };
  delete eco.respingos;
  delete eco.parId;
  delete eco.ligadoA;
  delete eco.ligadoAteTick;
  return eco;
}

/** A cada tick: as alimentações que chegam, o tempo que apaga, o espelho que segura os tiros, a graça do Andarilho. */
export function processarCirculosAlquimicos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!estado.circulos) return;
  // A lista muda no meio (o círculo liberado ou apagado sai): conferir a cada passo.
  const noChao = (c: CirculoAlquimico): boolean => estado.circulos?.includes(c) === true;
  for (const c of [...estado.circulos]) {
    if (!noChao(c)) continue;
    const dono = estado.entidades.find((e) => e.id === c.donoId);
    if (!dono || !vivo(dono)) {
      apagar(estado, ctx, c, saida);
      continue;
    }
    const chegam = c.pendentes.filter((p) => p.tick <= estado.tick);
    if (chegam.length > 0) {
      c.pendentes = c.pendentes.filter((p) => p.tick > estado.tick);
      for (const p of chegam) if (noChao(c)) alimentar(estado, ctx, c, p, saida);
    }
    if (!noChao(c)) continue;
    chegarRespingos(estado, ctx, c, saida);
    if (c.liberarNoTick !== undefined && c.liberarNoTick <= estado.tick) {
      liberar(estado, ctx, c, saida);
      continue;
    }
    if (c.ateTick <= estado.tick) {
      apagar(estado, ctx, c, saida);
      continue;
    }
    renovarGraca(estado, ctx, dono);
    if (c.tipo === 'espelho' && c.guardado > 0) segurarTiros(estado, ctx, c, dono, saida);
  }
}

/** O Espelho de Mercúrio segura os tiros hostis que entram nele; cada um gasta a espessura. */
function segurarTiros(estado: EstadoJogo, ctx: ContextoSimulacao, c: NonNullable<EstadoJogo['circulos']>[number], dono: Entidade, saida: EventoSimulacao[]): void {
  const gasto = ctx.balance.circulosAlquimicos.espelho.gastoPorTiro;
  const ficam = estado.projeteis.filter((p) => {
    if (c.guardado <= 0 || !podeFerir({ id: p.donoId, equipe: p.equipeDono }, dono, ctx.modo)) return true;
    if (!segmentoCruza(c, { x: p.x - p.dirX, y: p.y - p.dirY }, p)) return true;
    c.guardado = Math.max(0, c.guardado - gasto);
    saida.push({ t: 'circulo', tick: estado.tick, fase: 'bloqueou', circuloId: c.id, donoId: c.donoId, habilidadeId: c.habilidadeId, tipo: c.tipo, x: c.x, y: c.y, raio: c.raio, deX: p.x, deY: p.y });
    return false;
  });
  if (ficam.length !== estado.projeteis.length) estado.projeteis = ficam;
}
