// 22/12/2026. Um único centro fixo por lançamento, inclusive se o projétil
// atravessar outra criatura. A lista de alvos é calculada ao final do aviso.
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeFerir } from '../../modos/relacao';
import { refugioProtege } from '../../world/refugio';
import { tiroLivre } from '../linha-de-tiro';
import { aplicarDanoDerivado } from './dano-derivado';
import { sinalExtraordinario } from './extraordinarias';

export function armarSupernova(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, p: Projetil, efetivo: number, saida: EventoSimulacao[]): void {
  if (p.supernovaAtivada || p.atingidos.length || efetivo <= 0) return;
  if (st.supernovas?.some(sol => sol.donoId === ator.id && sol.acaoId === p.acaoId)) return;
  const r = ctx.balance.alquimia.extraordinarias.supernova;
  const centro = { x: Math.round(p.x), y: Math.round(p.y) };
  const dano = Math.max(1, Math.round(efetivo * r.danoPct / 100));
  (st.supernovas ??= []).push({ ...centro, donoId: ator.id, acaoId: p.acaoId, dano, tick: st.tick + ticksDe(r.avisoMs) });
  sinalExtraordinario(saida, st.tick, ator, 'supernova', 'inicio', centro, centro, r.avisoMs, r.raio);
}

export function processarSupernovas(st: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!st.supernovas) return;
  const r = ctx.balance.alquimia.extraordinarias.supernova;
  const pendentes: typeof st.supernovas = [];
  for (const sol of st.supernovas) {
    if (st.tick < sol.tick) { pendentes.push(sol); continue; }
    // A bobina cria tiros durante o aviso. Na detonação, marque também os
    // últimos pulsos ainda em voo para não abrirem um segundo sol.
    for (const tiro of st.projeteis) {
      if (tiro.acaoId === sol.acaoId && tiro.donoId === sol.donoId) tiro.supernovaAtivada = true;
    }
    const ator = buscarEntidade(st, sol.donoId);
    if (!ator) continue;
    sinalExtraordinario(saida, st.tick, ator, 'supernova', 'impacto', sol, sol, 0, r.raio);
    const distancia2 = (e: Entidade) => (e.x - sol.x) ** 2 + (e.y - sol.y) ** 2;
    const alvos = vizinhosDe(st, sol.x, sol.y, r.raio).filter(e =>
      vivo(e) && distancia2(e) <= r.raio ** 2 && podeFerir(ator, e, ctx.modo)
      && !refugioProtege(st, ctx, ator, e) && tiroLivre(st, ctx, sol, e))
      .sort((a, b) => distancia2(a) - distancia2(b) || (a.id < b.id ? -1 : 1));
    for (const alvo of alvos.slice(0, r.alvos)) aplicarDanoDerivado(st, ctx, ator, alvo, sol.dano, saida);
  }
  if (pendentes.length) st.supernovas = pendentes;
  else delete st.supernovas;
}
