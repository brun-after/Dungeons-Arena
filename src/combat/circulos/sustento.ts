import { fatorCuraTerreno } from '../selo-do-ocaso';
import { perdaDeFamilia } from '../../progression/viagem';
// O sustento do Alquimista dentro do próprio círculo (marco 60, 05/12/2026, D-215): leva menos dano, cura uma parte
// da vida perdida a cada golpe (no máximo uma vez a cada `curaIntervaloMs`) e a dor alimenta o círculo (fraca, com teto
// por segundo). Os estilos mudam o sustento: o Hermético cura mais, o Andarilho de Prata o leva por um tempo depois de
// sair, o Artífice o divide com os aliados de dentro. Sem a ombreira (a passiva `circulos`), tudo cai. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar } from '../../modos/relacao';
import { passivaSemArma } from '../../progression/armas';
import { ehElemento, type Elemento } from '../elementos';
import { enfileirar, melhoria, regrasDosCirculos } from './nucleo';
import { corpoNoCirculo, type CirculoAlquimico } from './tipos';

/** O fator da passiva da ombreira: sem a arma da família, o sustento cai (`semFamiliaridade.circulosPct`). */
const fatorDaArma = (ctx: ContextoSimulacao, e: Entidade): number => (passivaSemArma(ctx, e, 'circulos') ? 1 + perdaDeFamilia(ctx.modo.sobrevivencia.estudoAvanca, e.bolsa, ctx.balance.armas.semFamiliaridade.circulosPct) / 100 : 1);

/** O círculo do próprio Alquimista em que ele está (o primeiro), ou nenhum. */
export function circuloProprioEm(estado: EstadoJogo, e: Pick<Entidade, 'id' | 'px' | 'py'>): CirculoAlquimico | undefined {
  return estado.circulos?.find((c) => c.donoId === e.id && corpoNoCirculo(c, e));
}

const protegido = (estado: EstadoJogo, e: Entidade): boolean => !!circuloProprioEm(estado, e) || (e.alquimia?.foraAteTick ?? 0) > estado.tick;

/** Quanto % a menos de dano: no próprio círculo (ou na graça do Andarilho), ou no círculo de um Artífice aliado. */
export function reducaoNoCirculoPct(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade): number {
  if (!estado.circulos && !alvo.alquimia?.foraAteTick) return 0;
  const r = regrasDosCirculos(ctx).sustento;
  if (protegido(estado, alvo)) return r.reducaoPct * fatorDaArma(ctx, alvo);
  for (const c of estado.circulos ?? []) {
    if (!corpoNoCirculo(c, alvo)) continue;
    const dono = buscarEntidade(estado, c.donoId);
    const parte = dono && vivo(dono) && podeAjudar(dono, alvo, ctx.modo) ? melhoria(ctx, dono, 'aliadosNoCirculoPct') : 0;
    if (parte > 0) return (r.reducaoPct * fatorDaArma(ctx, dono as Entidade) * parte) / 100;
  }
  return 0;
}

/** Depois de um golpe que feriu o Alquimista no próprio círculo: a cura da vida perdida e a dor que alimenta. */
export function sustentoAoSofrer(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, dano: number, elemento: Elemento | null, saida: EventoSimulacao[]): void {
  if (dano <= 0 || !vivo(alvo) || !alvo.alquimia && !estado.circulos || !protegido(estado, alvo)) return;
  const r = regrasDosCirculos(ctx).sustento;
  const a = (alvo.alquimia ??= {});
  if (a.curaTick === undefined || estado.tick - a.curaTick >= ticksDe(r.curaIntervaloMs)) {
    const pct = (r.curaVidaPerdidaPct + melhoria(ctx, alvo, 'curaPerdidaPct')) * fatorDaArma(ctx, alvo);
    const cura = Math.min(alvo.hpMax - alvo.hp, Math.round(((alvo.hpMax - alvo.hp) * pct) / 100 * fatorCuraTerreno(alvo, estado.tick)));
    a.curaTick = estado.tick;
    if (cura > 0) {
      alvo.hp += cura;
      saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: alvo.id, origemId: alvo.id, de: { x: alvo.x, y: alvo.y }, tipo: 'cura', dano: 0, cura, mana: 0 });
    }
  }
  // A dor alimenta o círculo em que ele está, com teto por segundo.
  const c = circuloProprioEm(estado, alvo);
  if (!c) return;
  const segundo = Math.floor(estado.tick / Math.max(1, ticksDe(1000)));
  if (a.dorSegundo !== segundo) Object.assign(a, { dorSegundo: segundo, dorPeso: 0 });
  if ((a.dorPeso ?? 0) >= r.alimentaPorSegundo) return;
  a.dorPeso = (a.dorPeso ?? 0) + 1;
  enfileirar(estado, c, alvo.id, r.alimentaPeso, [ehElemento(elemento) ? elemento : 'neutro'], 1, false);
}

/** A graça do Andarilho de Prata: dentro do próprio círculo, o sustento segue por `posCirculoMs` depois de sair. */
export function renovarGraca(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): void {
  const ms = melhoria(ctx, dono, 'posCirculoMs');
  if (ms <= 0 || !circuloProprioEm(estado, dono)) return;
  dono.alquimia = { ...dono.alquimia, foraAteTick: estado.tick + ticksDe(ms) };
}
