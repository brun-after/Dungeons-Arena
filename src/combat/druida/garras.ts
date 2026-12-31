import { fatorCuraTerreno } from '../selo-do-ocaso';
import { perdaDeFamilia } from '../../progression/viagem';
// Marco 61 (12/12/2026, D-223): a passiva das garras, a família de arma do Druida (data/armas.json). O apetrecho de
// garras deixa o Druida de corpo a corpo mesmo em humano e o cura: uma fração do dano de cada golpe de perto que ele
// dá e uma fração da vida a cada troca de forma. Sem as garras na mão, a cura cai (`semFamiliaridade.garrasPct`); na
// mão de outra classe, só a cura ao bater, menor (o empréstimo `curaAoBater`). Números em balance.armas. Puro.

import { marcoDe } from '../../progression/dominio';
import { curaDasGarrasEmVolta } from './sintonia';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { passivaAtiva, passivaSemArma, temEmprestimo } from '../../progression/armas';

function curar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, valor: number, saida: EventoSimulacao[]): void {
  // A sintonia sagrada espalha a cura das garras aos aliados perto (mesmo com a vida dele cheia).
  curaDasGarrasEmVolta(estado, ctx, e, Math.round(valor), saida);
  const cura = Math.min(e.hpMax - e.hp, Math.round(valor * fatorCuraTerreno(e, estado.tick)));
  if (cura <= 0) return;
  e.hp += cura;
  saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: e.id, origemId: e.id, tipo: 'cura', dano: 0, cura, mana: 0 });
}

/** O quanto da passiva vale: inteira com as garras, menor sem elas (só para a classe dona). */
function fatorDaPassiva(ctx: ContextoSimulacao, e: Entidade): number {
  if (passivaAtiva(ctx, e, 'garras')) return 1;
  if (passivaSemArma(ctx, e, 'garras')) return Math.max(0, 1 + perdaDeFamilia(ctx.modo.sobrevivencia.estudoAvanca, e.bolsa, ctx.balance.armas.semFamiliaridade.garrasPct) / 100);
  return 0;
}

/** A cura pelo golpe de perto (o básico, os golpes de forma e o golpe de entrada que acertam). */
export function curarAoBater(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dano: number, saida: EventoSimulacao[]): void {
  if (!e.bolsa || dano <= 0 || !vivo(e)) return;
  const a = ctx.balance.armas;
  // O Sobrevivente cura mais com as garras (a chave `garrasCuraPct` dos estilos).
  const pct = a.garras.curaAoBaterPct * fatorDaPassiva(ctx, e) * (1 + marcoDe(ctx, e, 'garrasCuraPct') / 100) + (temEmprestimo(ctx, e, 'curaAoBater') ? a.emprestimo.curaAoBaterPct : 0);
  if (pct > 0) curar(estado, ctx, e, (dano * pct) / 100, saida);
}

/**
 * A cura a cada troca de forma: `curaAoTrocarPct` da vida PERDIDA (13/12/2026). D-247: também ao sair dela.
 */
export function curarAoTrocar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  if (!e.bolsa || !vivo(e)) return;
  const pct = ctx.balance.armas.garras.curaAoTrocarPct * fatorDaPassiva(ctx, e) * (1 + marcoDe(ctx, e, 'garrasCuraPct') / 100);
  if (pct > 0) curar(estado, ctx, e, ((e.hpMax - e.hp) * pct) / 100, saida);
}
