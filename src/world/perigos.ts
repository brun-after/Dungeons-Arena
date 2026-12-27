// Marco 25 (25/10/2026, D-100): o que a IA dos inimigos enxerga como perigo no chão. Puro.
// - as áreas da fase que ferem (brasas, miasma, gelo fino, campo elétrico, lama, névoa sombria), menos a do próprio
//   elemento do afim — essa o cura (world/ambientes.ts) e vira o destino de quem quer se curar;
// - os rastros e os campos de veneno de quem pode feri-la (pela `relacao()`, nunca pelo tipo, §2.5);
// - as armadilhas dos donos que ela já viu disparar (`ia.armadilhasVistas`). As outras são invisíveis para ela: pisa.
// A telegrafia dos golpes não entra no mapa (dura menos que um caminho); a esquiva dela é do entities/ia-tatica.ts.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { armadilhaCobre, type Armadilha, type EstadoJogo } from '../core/estado';
import { hashTexto } from '../core/rng';
import { vivo, type Entidade } from '../entities/entidade';
import { perfilDaIa } from '../modos/dificuldade';
import { podeFerir } from '../modos/relacao';
import { AMBIENTE_FERE, ELEMENTO_DO_AMBIENTE, dentroDaArea, type AreaAmbiente, type TipoTerrenoVivo } from './ambiente-tipos';
import { areasEfetivas, areasEfetivasEm } from './terrenos-vivos';
import { passavel } from './fase';

/** A área fere a entidade (fere e não é do elemento dela)? */
export function ambienteFere(e: Pick<Entidade, 'afinidade'>, a: Pick<AreaAmbiente, 'tipo'> | { tipo: TipoTerrenoVivo }): boolean {
  return AMBIENTE_FERE[a.tipo] && e.afinidade?.elemento !== ELEMENTO_DO_AMBIENTE[a.tipo];
}

/** A área é do elemento que a entidade absorve? */
export function ambienteAfim(e: Pick<Entidade, 'afinidade'>, a: AreaAmbiente): boolean {
  return e.afinidade !== undefined && e.afinidade.elemento === ELEMENTO_DO_AMBIENTE[a.tipo];
}

function armadilhaTemida(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Armadilha): boolean {
  return (e.ia?.armadilhasVistas?.includes(a.donoId) ?? false) && a.inerteAteTick <= estado.tick && podeFerir({ id: a.donoId, equipe: a.equipeDono }, e, ctx.modo);
}

const temeArmadilhas = (e: Entidade): boolean => (e.ia?.armadilhasVistas?.length ?? 0) > 0;

/** A célula é perigo para a entidade agora? */
export function emPerigo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, x: number, y: number): boolean {
  // 08/11/2026 (D-138): com os terrenos vivos (a água congelada fere; a área apagada não).
  if (areasEfetivasEm(estado, ctx.fase.ambientes ?? [], x, y).some((a) => ambienteFere(e, a) && dentroDaArea(a, x, y))) return true;
  if (estado.rastros.some((r) => r.x === x && r.y === y && r.ateTick > estado.tick && podeFerir({ id: r.donoId, equipe: r.equipeDono }, e, ctx.modo))) return true;
  if (estado.camposTaticos?.some((c) => c.tipo === 'veneno' && c.ateTick > estado.tick && Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= c.raio && podeFerir({ id: c.donoId, equipe: c.equipe }, e, ctx.modo))) return true;
  // 27/12/2026 (D-257): só teme armadilha quem já viu uma disparar. O atlas tem milhares delas.
  return temeArmadilhas(e) && estado.armadilhas.some((a) => armadilhaCobre(a, x, y) && armadilhaTemida(estado, ctx, e, a));
}

/**
 * O mapa de perigo da fase para a entidade (os índices `y*largura+x` das células de perigo), ou null se não há nenhum.
 * Marco 54 (26/11/2026, D-207): um conjunto só com as células marcadas, não um vetor do mapa inteiro (o atlas).
 */
export function mapaDePerigo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): Set<number> | null {
  const { largura, altura } = ctx.fase;
  let mapa: Set<number> | null = null;
  const marcar = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= largura || y >= altura) return;
    mapa ??= new Set<number>();
    mapa.add(y * largura + x);
  };
  for (const a of areasEfetivas(estado, ctx.fase.ambientes ?? [])) {
    if (!ambienteFere(e, a)) continue;
    const r = Math.ceil(a.raio);
    for (let y = a.y - r; y <= a.y + r; y++) for (let x = a.x - r; x <= a.x + r; x++) if (dentroDaArea(a, x, y)) marcar(x, y);
  }
  for (const r of estado.rastros) if (r.ateTick > estado.tick && podeFerir({ id: r.donoId, equipe: r.equipeDono }, e, ctx.modo)) marcar(r.x, r.y);
  for (const c of estado.camposTaticos ?? []) {
    if (c.tipo !== 'veneno' || c.ateTick <= estado.tick || !podeFerir({ id: c.donoId, equipe: c.equipe }, e, ctx.modo)) continue;
    for (let y = c.y - c.raio; y <= c.y + c.raio; y++) for (let x = c.x - c.raio; x <= c.x + c.raio; x++) marcar(x, y);
  }
  if (temeArmadilhas(e)) for (const a of estado.armadilhas) {
    if (!armadilhaTemida(estado, ctx, e, a)) continue;
    const l = a.lado ?? 1;
    for (let dy = 0; dy < l; dy++) for (let dx = 0; dx < l; dx++) marcar(a.x + dx, a.y + dy);
  }
  return mapa;
}

/** A célula passável da área do próprio elemento mais perto da entidade, até `raio` (Chebyshev), ou null. */
export function areaAfimMaisProxima(ctx: ContextoSimulacao, e: Entidade, raio: number): Celula | null {
  let melhor: { c: Celula; d: number } | null = null;
  for (const a of ctx.fase.ambientes ?? []) {
    if (!ambienteAfim(e, a)) continue;
    const r = Math.ceil(a.raio);
    for (let y = a.y - r; y <= a.y + r; y++) {
      for (let x = a.x - r; x <= a.x + r; x++) {
        if (!dentroDaArea(a, x, y) || !passavel(ctx.fase, x, y)) continue;
        const d = Math.max(Math.abs(x - e.x), Math.abs(y - e.y));
        if (d <= raio && (!melhor || d < melhor.d)) melhor = { c: { x, y }, d };
      }
    }
  }
  return melhor?.c ?? null;
}

/** A entidade está numa área do próprio elemento? */
export function naAreaAfim(ctx: ContextoSimulacao, e: Entidade): boolean {
  return ctx.fase.ambientes?.some((a) => ambienteAfim(e, a) && dentroDaArea(a, e.x, e.y)) ?? false;
}

/** Sorteio determinístico em % por uma chave (não gasta o PRNG da IA: o resto da partida segue igual). */
export function sorteioPct(chave: string, pct: number): boolean {
  return pct > 0 && hashTexto(chave) % 100 < pct;
}

/**
 * Quem vê uma armadilha disparar perto (inimigo da IA, hostil ao dono dela) aprende, com a chance da dificuldade, a
 * contornar as armadilhas daquele dono. A de habilidade some ao disparar; o que fica é a desconfiança das próximas.
 */
export function aprenderArmadilha(estado: EstadoJogo, ctx: ContextoSimulacao, a: Armadilha): void {
  const pct = perfilDaIa(estado, ctx).aprendeArmadilhaPct;
  if (pct <= 0) return;
  const r = ctx.balance.ia;
  const dono = { id: a.donoId, equipe: a.equipeDono };
  for (const e of estado.entidades) {
    const ia = e.ia;
    if (!ia || e.controlador !== 'ia' || e.invocacao || !vivo(e) || Math.max(Math.abs(e.x - a.x), Math.abs(e.y - a.y)) > r.armadilhaVistaRaio) continue;
    if (!podeFerir(dono, e, ctx.modo) || ia.armadilhasVistas?.includes(a.donoId) || !sorteioPct(`armadilha:${a.id}:${e.id}`, pct)) continue;
    ia.armadilhasVistas = [...(ia.armadilhasVistas ?? []), a.donoId].slice(-r.armadilhasLembradas);
  }
}
