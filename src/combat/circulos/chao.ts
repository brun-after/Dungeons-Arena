// O chão amaldiçoado do círculo (13/12/2026, D-226): o círculo alimentado e liberado deixa o terreno tomado pelo
// elemento dominante da mistura (o fogo em chamas, o gelo com pepitas, as trevas em fumaça roxa, o veneno numa poça que
// borbulha...). Quem é hostil ao dono e pisa nele leva, a cada pulso, o estado do chão daquele elemento
// (`balance.circulosAlquimicos.chao.porElemento`). Quanto mais cheio o círculo, mais o chão dura (de `minMs` a `maxMs`)
// e mais forte é o estado (de `forcaVaziaPct` a `forcaCheiaPct` % do valor). O chão é um campo tático do tipo
// `amaldicoado` (combat/tatica.ts o processa, a tela o desenha pelo elemento). Sem carga ou sem elemento, nada fica. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { novoId, type EstadoJogo } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import type { Elemento } from '../elementos';
import { construirEfeito, type TipoEfeito } from '../registro-efeitos';
import { regrasDosCirculos } from './nucleo';
import { cheioDe, type CirculoAlquimico } from './tipos';

/** O estado que o chão de um elemento deixa em quem pisa (`balance.circulosAlquimicos.chao.porElemento`). */
export interface EstadoDoChao {
  tipo: TipoEfeito;
  duracaoMs: number;
  valor?: number;
  pct?: number;
}

/** `balance.circulosAlquimicos.chao`. */
export interface RegrasDoChao {
  minMs: number;
  maxMs: number;
  pulsoMs: number;
  forcaVaziaPct: number;
  forcaCheiaPct: number;
  porElemento: Partial<Record<Elemento, EstadoDoChao>>;
}

/** Quanto o chão dura (ms) para o círculo `cheio` (0 a 1). */
export function duracaoDoChao(r: RegrasDoChao, cheio: number): number {
  return Math.round(r.minMs + (r.maxMs - r.minMs) * Math.max(0, Math.min(1, cheio)));
}

/** Deixa o chão amaldiçoado onde o círculo estava (nada sem carga, sem elemento ou no círculo da ultimate). */
export function amaldicoarChao(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, elemento: Elemento | null): void {
  if (!elemento || c.carga <= 0 || c.ultimate) return;
  const r = regrasDosCirculos(ctx).chao;
  const base = r.porElemento[elemento];
  if (!base) return;
  const cheio = cheioDe(c);
  const forca = (r.forcaVaziaPct + (r.forcaCheiaPct - r.forcaVaziaPct) * cheio) / 100;
  const escala = (v: number | undefined) => (v === undefined ? undefined : Math.max(1, Math.round(v * forca)));
  const valor = escala(base.valor);
  const pct = escala(base.pct);
  const efeito = construirEfeito(base.tipo, { duracaoMs: base.duracaoMs, ...(valor !== undefined && { valor }), ...(pct !== undefined && { pct }) });
  (estado.camposTaticos ??= []).push({
    id: novoId(estado), tipo: 'amaldicoado', elemento, habilidadeId: c.habilidadeId, donoId: c.donoId, equipe: c.equipeDono,
    x: c.x, y: c.y, raio: c.raio, ateTick: estado.tick + ticksDe(duracaoDoChao(r, cheio)), proximoPulso: estado.tick, intervaloTicks: Math.max(1, ticksDe(r.pulsoMs)), efeito,
  });
}
