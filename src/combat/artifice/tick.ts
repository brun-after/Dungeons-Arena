// Marco 63 (23/12/2026, D-239): o que a tecnomagia faz sozinha a cada tick, antes das mortes: as peças que quebram, o
// prazo de cada modo, as torres que batem, as auras, o ruído, as zonas, as máquinas e as trocas de piloto. Só passa
// por quem tem `tecno`. Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { marcoDe } from '../../progression/dominio';
import { alcanceDe } from '../acao';
import { aplicarEfeito } from '../efeitos';
import { agendarFase } from '../fases';
import { celulaOcupada, chebyshev } from '../geometria';
import { chaveDoAtor, habilidadeDoAtor } from '../perfil';
import { construirEfeito } from '../registro-efeitos';
import type { Montagem, Passiva } from './dados';
import { avisar, doGrupo, quebrarPecas, skillDaPeca, tirarPecas } from './construtos';
import { artificeDe, consertar, daqui, ehMaquinaVazia, ehPlantado, enxugarTecno, integridadeDe, montagemDe, obraDe, passivaDe, tecnoDe, tempoDaPeca, type EstadoTecno } from './estado';
import { alvosPerto, atrasarAtaque, consertarPerto, doEstilo, golpesDeApoio } from './golpes';
import { comandarMaquina } from './ia';
import { cuidarDoPiloto, desabar, pousarDoSalto, receberPiloto } from './maquina';
import { tirarDestrocos } from './sucata';

/** Está na hora deste pulso? Guarda o próximo. */
function pulsou(estado: EstadoJogo, t: EstadoTecno, nome: string, ms: number): boolean {
  const pulsos = (t.pulsos ??= {});
  if ((pulsos[nome] ?? 0) > estado.tick) return false;
  pulsos[nome] = daqui(estado, ms);
  return true;
}

/** Solta sozinho um golpe da peça (a torre, a serra em volta, o vai e volta), no ritmo da recarga dele. */
function baterSozinho(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, t: EstadoTecno, golpe: string, plantado: boolean): void {
  if ((t.pulsos?.[golpe] ?? 0) > estado.tick) return;
  const hab = habilidadeDoAtor(ctx, e, golpe, estado.tick);
  if (!hab) return;
  let alvo: Entidade | null = e;
  if (hab.politicaAlvo === 'hostil') {
    const dono = plantado ? artificeDe(estado, e) : undefined;
    const raio = hab.tipoArea === 'ao_redor' ? hab.raioArea : Math.max(1, alcanceDe(ctx, e, hab, estado.tick) + (dono ? marcoDe(ctx, dono, 'plantadoAlcance') : 0));
    alvo = alvosPerto(estado, ctx, e, raio)[0] ?? null;
  } else if (hab.politicaAlvo === 'aliado') {
    const raio = Math.max(1, alcanceDe(ctx, e, hab, estado.tick));
    alvo = feridos(estado, ctx, e, raio)[0] ?? null;
  } else if (hab.formulaCura && !hab.efeitos.length && feridos(estado, ctx, e, hab.raioArea).length === 0) alvo = null;
  // Sem ninguém, olha de novo daqui a pouco, e não a cada tick.
  (t.pulsos ??= {})[golpe] = daqui(estado, alvo ? hab.recargaMs || 1000 : 250);
  if (!alvo) return;
  if (alvo !== e) t.rumo = Math.atan2(alvo.py - e.py, alvo.px - e.px);
  // Plantada, ela arma o golpe antes de soltar (quem está perto vê o braço subir). No corpo, sai na hora.
  const arma = plantado ? hab.conjuracaoMs : 0;
  if (plantado) t.bate = { golpe, desdeTick: estado.tick, saiTick: daqui(estado, arma), x: alvo.px, y: alvo.py };
  agendarFase(estado, e, chaveDoAtor(ctx, e, golpe, estado.tick), alvo === e ? null : alvo, arma);
}

function feridos(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, raio: number): Entidade[] {
  return vizinhosDe(estado, e.x, e.y, raio).filter((o) => vivo(o) && !o.invocacao?.tecno && o.hp < o.hpMax && podeAjudar(e, o, ctx.modo) && chebyshev(celulaOcupada(e), celulaOcupada(o)) <= raio)
    .sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax || (a.id < b.id ? -1 : 1));
}

/** A aura (o calor da Fornalha, os passos das Mãos de Trovão, a lentidão da Meia-noite). */
function pulsarAura(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: NonNullable<Passiva['aura']>, saida: EventoSimulacao[]): void {
  const est = doEstilo(ctx, e.tecno?.maquina);
  const raio = a.raio + (est?.estilo.auraRaio ?? 0);
  const mult = 1 + ((est?.estilo.auraMult ?? 1) - 1) * (est?.peso ?? 0);
  const dono = artificeDe(estado, e) ?? e;
  for (const o of vizinhosDe(estado, e.x, e.y, raio + 1)) {
    if (!vivo(o) || Math.hypot(o.px - e.px, o.py - e.py) > raio + 0.5 || (a.alvo === 'hostil' ? !podeFerir(e, o, ctx.modo) : o !== e && !podeAjudar(e, o, ctx.modo))) continue;
    if (a.alvo === 'aliados' && (o.invocacao?.tecno || o.hp >= o.hpMax)) continue;
    for (const ef of a.efeitos) aplicarEfeito(estado, ctx, o, a.alvo === 'aliados' ? { ...ef, valor: Math.round(ef.valor * mult * (1 + dono.nivel / 15)) } : ef, { id: dono.id, x: e.x, y: e.y }, null, saida, false);
  }
  if (est?.estilo.auraConsertaPct) consertarPerto(estado, ctx, dono, e, raio, est.estilo.auraConsertaPct * est.peso, saida);
}

/** O ruído: quem está dentro ataca mais devagar. */
function pulsarRuido(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, c: { x: number; y: number; raio: number }, pct: number): void {
  for (const o of vizinhosDe(estado, Math.round(c.x), Math.round(c.y), c.raio + 1)) {
    if (vivo(o) && podeFerir(dono, o, ctx.modo) && Math.hypot(o.px - c.x, o.py - c.y) <= c.raio + 0.5) atrasarAtaque(estado, o, pct * 10);
  }
}

/** O Reciclador e o Desmanche: a sucata perto vira cura e conserto. */
function triturar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, p: NonNullable<Passiva['tritura']>, saida: EventoSimulacao[]): void {
  if (tirarDestrocos(estado, e, p.raio, 1) === 0) return;
  const dono = artificeDe(estado, e) ?? e;
  const quem = ehPlantado(e) ? feridos(estado, ctx, e, p.raio)[0] : e;
  if (quem) aplicarEfeito(estado, ctx, quem, construirEfeito('cura', { valor: Math.max(1, Math.round((quem.hpMax * p.curaPct) / 100)) }), { id: dono.id, x: e.x, y: e.y }, null, saida);
  if (ehPlantado(e)) e.hp = Math.min(e.hpMax, e.hp + Math.max(1, Math.round((e.hpMax * p.reparoPct) / 100)));
  else if (e.tecno?.pecas) consertar(e.tecno.pecas, Math.max(1, (e.tecno.pecas.reduce((s, q) => s + q.max, 0) * p.reparoPct) / 100));
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: e.id, donoId: dono.id, fase: 'triturou', x: e.px, y: e.py, n: 1 });
}

function passar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, t: EstadoTecno, saida: EventoSimulacao[]): void {
  const p = passivaDe(ctx, e);
  if (!p) return;
  if (p.aura && pulsou(estado, t, 'aura', p.aura.cadaMs)) pulsarAura(estado, ctx, e, p.aura, saida);
  if (p.tritura && pulsou(estado, t, 'tritura', p.tritura.cadaMs)) triturar(estado, ctx, e, p.tritura, saida);
  const dono = artificeDe(estado, e);
  if (p.ruido && dono && ehPlantado(e) && pulsou(estado, t, 'ruido', 1000)) pulsarRuido(estado, ctx, dono, { x: e.px, y: e.py, raio: p.ruido.raio }, p.ruido.ataquePct);
}

/** A serra plantada vai até o Artífice e volta, se ele está à vista. */
function vaiEVolta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, t: EstadoTecno, golpe: string): void {
  if ((t.pulsos?.[golpe] ?? 0) > estado.tick) return;
  const hab = habilidadeDoAtor(ctx, e, golpe, estado.tick);
  const dono = artificeDe(estado, e);
  if (!hab || !dono) return;
  const d = Math.hypot(dono.px - e.px, dono.py - e.py);
  const sai = d >= 1 && d <= 9 && alvosPerto(estado, ctx, e, 9).length > 0;
  (t.pulsos ??= {})[golpe] = daqui(estado, sai ? hab.recargaMs : 250);
  if (sai) agendarFase(estado, e, chaveDoAtor(ctx, e, golpe, estado.tick), { x: dono.x, y: dono.y }, 0);
}

function cuidarDasPecas(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, t: EstadoTecno, saida: EventoSimulacao[]): void {
  const pecas = t.pecas ?? [];
  const dono = buscarEntidade(estado, pecas[0]?.donoId ?? '');
  const plantado = ehPlantado(e);
  if (!dono) {
    tirarPecas(estado, ctx, e, () => true);
    return;
  }
  if (!vivo(e) || !vivo(dono) || (!plantado && integridadeDe(pecas) <= 0)) {
    quebrarPecas(estado, ctx, e, 'quebrou', saida);
    return;
  }
  // O aliado saiu do grupo, ou a skill saiu da barra: a peça se desfaz.
  if (!plantado && !doGrupo(ctx, dono, e)) {
    quebrarPecas(estado, ctx, e, 'venceu', saida);
    return;
  }
  const fora = pecas.filter((p) => !dono.habilidades.includes(skillDaPeca(ctx, p.peca)));
  if (fora.length > 0) quebrarPecas(estado, ctx, e, 'venceu', saida, (p) => fora.some((f) => f.peca === p.peca));
  if (!e.tecno?.pecas) return;
  // Um encaixe pode perder só uma das peças. A outra mantém o prazo original.
  for (const p of e.tecno.pecas) {
    if (tempoDaPeca(p, plantado, estado.tick) > 0) continue;
    if ((plantado ? p.corpoTicks : p.chaoTicks) > 0) {
      const saem = tirarPecas(estado, ctx, e, (q) => q === p);
      (tecnoDe(dono).guardadas ??= []).push(...saem);
      avisar(estado, saida, 'guardou', e, dono.id, { pecas: [p.peca] });
    } else {
      quebrarPecas(estado, ctx, e, 'venceu', saida, (q) => q === p);
    }
  }
  if (!t.pecas) return;
  passar(estado, ctx, e, t, saida);
  const m: Montagem | undefined = montagemDe(ctx, e);
  if (!m) return;
  for (const g of m.passiva.pulso?.golpes ?? []) baterSozinho(estado, ctx, e, t, g, plantado);
  if (!plantado) return;
  for (const g of m.golpes) baterSozinho(estado, ctx, e, t, g, true);
  if (m.passiva.vaiEVolta) vaiEVolta(estado, ctx, e, t, m.passiva.vaiEVolta.golpe);
}

function cuidarDasZonas(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, t: EstadoTecno, saida: EventoSimulacao[]): void {
  const zonas = t.zonas ?? [];
  const segundo = estado.tick % ticksDe(1000) === 0;
  for (const z of zonas) {
    const est = z.obra ? ctx.conteudo.artifice.obras.get(z.obra)?.estilo : undefined;
    if (z.tipo === 'ruido' && segundo) pulsarRuido(estado, ctx, dono, z, 20);
    if (z.tipo === 'risco' && segundo && est?.zonaQueima && z.ateX !== undefined && z.ateY !== undefined) queimarNoRisco(estado, ctx, dono, { ...z, ateX: z.ateX, ateY: z.ateY }, est.zonaQueima, saida);
    if (z.tipo === 'cofre' && z.ateTick <= estado.tick && est?.aoSair) {
      for (const o of vizinhosDe(estado, z.x, z.y, z.raio)) if (vivo(o) && podeFerir(dono, o, ctx.modo)) for (const ef of est.aoSair) aplicarEfeito(estado, ctx, o, ef, { id: dono.id, x: z.x, y: z.y }, null, saida);
    }
  }
  if (zonas.some((z) => z.ateTick <= estado.tick)) {
    t.zonas = zonas.filter((z) => z.ateTick > estado.tick);
    enxugarTecno(dono);
  }
}

/** No Engenheiro de Campo, quem pisa no risco aceso se queima. */
function queimarNoRisco(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, z: { x: number; y: number; ateX: number; ateY: number }, valor: number, saida: EventoSimulacao[]): void {
  const vx = z.ateX - z.x, vy = z.ateY - z.y;
  const n2 = vx * vx + vy * vy || 1;
  for (const o of vizinhosDe(estado, Math.round((z.x + z.ateX) / 2), Math.round((z.y + z.ateY) / 2), 6)) {
    const k = Math.max(0, Math.min(1, ((o.px - z.x) * vx + (o.py - z.y) * vy) / n2));
    if (vivo(o) && podeFerir(dono, o, ctx.modo) && Math.hypot(o.px - z.x - vx * k, o.py - z.y - vy * k) <= 0.8) aplicarEfeito(estado, ctx, o, construirEfeito('queimando', { valor, duracaoMs: 1500 }), { id: dono.id, x: o.x, y: o.y }, null, saida, false);
  }
}

/** Antes das mortes: o corpo que ficou sem vida quebra ou desaba em vez de morrer. */
export function processarTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  let algum = false;
  for (const e of estado.entidades) if (e.tecno) { algum = true; break; }
  if (!algum) return;
  for (const e of [...estado.entidades]) {
    const t = e.tecno;
    if (!t) continue;
    if (t.guardadas && (!vivo(e) || t.guardadas.some((p) => !e.habilidades.includes(skillDaPeca(ctx, p.peca))))) {
      t.guardadas = t.guardadas.filter((p) => vivo(e) && e.habilidades.includes(skillDaPeca(ctx, p.peca)));
      enxugarTecno(e);
    }
    if (t.zonas) cuidarDasZonas(estado, ctx, e, t, saida);
    if (t.pecas) cuidarDasPecas(estado, ctx, e, t, saida);
    const m = t.maquina;
    if (!m) continue;
    pousarDoSalto(estado, ctx, e, m, saida);
    if (!ehMaquinaVazia(e)) {
      if (cuidarDoPiloto(estado, ctx, e, m, saida)) passar(estado, ctx, e, t, saida);
      continue;
    }
    m.vida = Math.max(0, Math.min(m.vidaMax, e.hp));
    const dono = buscarEntidade(estado, m.donoId);
    if (m.ecoAte !== undefined ? estado.tick >= m.ecoAte : !dono || m.vida <= 0 || estado.tick >= m.fimTick) {
      desabar(estado, ctx, e, saida);
      continue;
    }
    if (dono?.grupo !== e.grupo) e.grupo = dono?.grupo ?? null;
    if (receberPiloto(estado, ctx, e, m, saida)) continue;
    passar(estado, ctx, e, t, saida);
    if (obraDe(ctx, m)) comandarMaquina(estado, ctx, e, m, dono, saida);
  }
}

/** O básico saiu com uma peça de apoio no corpo: o golpe dela vai junto, no ritmo dela. */
export function apoiarComOBasico(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): void {
  if (!e.tecno?.pecas) return;
  const t = tecnoDe(e);
  for (const g of golpesDeApoio(ctx, e)) baterSozinho(estado, ctx, e, t, g, false);
}
