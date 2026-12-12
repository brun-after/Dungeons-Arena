// Marco 61 (12/12/2026, D-222): a passiva das garras, a família de arma do Druida (data/armas.json). O apetrecho de
// garras deixa o Druida de corpo a corpo mesmo em humano e o cura: uma fração do dano de cada golpe de perto que ele
// dá e uma fração da vida a cada troca de forma. Sem as garras na mão, a cura cai (`semFamiliaridade.garrasPct`); na
// mão de outra classe, só a cura ao bater, menor (o empréstimo `curaAoBater`). Números em balance.armas. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { passivaAtiva, passivaSemArma, temEmprestimo } from '../../progression/armas';

function curar(estado: EstadoJogo, e: Entidade, valor: number, saida: EventoSimulacao[]): void {
  const cura = Math.min(e.hpMax - e.hp, Math.round(valor));
  if (cura <= 0) return;
  e.hp += cura;
  saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: e.id, origemId: e.id, tipo: 'cura', dano: 0, cura, mana: 0 });
}

/** O quanto da passiva vale: inteira com as garras, menor sem elas (só para a classe dona). */
function fatorDaPassiva(ctx: ContextoSimulacao, e: Entidade): number {
  if (passivaAtiva(ctx, e, 'garras')) return 1;
  if (passivaSemArma(ctx, e, 'garras')) return Math.max(0, 1 + ctx.balance.armas.semFamiliaridade.garrasPct / 100);
  return 0;
}

/** A cura pelo golpe de perto (o básico, os golpes de forma e o golpe de entrada que acertam). */
export function curarAoBater(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dano: number, saida: EventoSimulacao[]): void {
  if (!e.bolsa || dano <= 0 || !vivo(e)) return;
  const a = ctx.balance.armas;
  const pct = a.garras.curaAoBaterPct * fatorDaPassiva(ctx, e) + (temEmprestimo(ctx, e, 'curaAoBater') ? a.emprestimo.curaAoBaterPct : 0);
  if (pct > 0) curar(estado, e, (dano * pct) / 100, saida);
}

/** A cura a cada troca de forma (entrar, montar a quimera, tirar uma parte ou voltar a humano). */
export function curarAoTrocar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  if (!e.bolsa || !vivo(e)) return;
  const pct = ctx.balance.armas.garras.curaAoTrocarPct * fatorDaPassiva(ctx, e);
  if (pct > 0) curar(estado, e, (e.hpMax * pct) / 100, saida);
}
