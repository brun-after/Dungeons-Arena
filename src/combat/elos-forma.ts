// Marco 58 (29/11/2026, D-212): os elos de forma. Um elo é um combo que lê a forma de lançamento, não o id da skill:
// a anterior deixa algo (o chão tomado, a trilha, as fissuras dos grãos, o alvo derrubado pelo corpo grande, os
// círculos, a exposição do feixe, a carga da órbita, a vida que voltou) e a de agora, se pede aquilo (subir do chão,
// cair do céu, ser lenta, ter corpo grande, convergir, sair em salva, ir), cobra o elo com dano a mais. Elos seguidos
// sobem o ritmo; uma skill sem elo o zera. O núcleo Detonar (`consome`) consome o que quem lança deixou na área.
// Vale para qualquer skill com a forma (as comuns, as de classe com forma, os fenômenos da alquimia). Números em
// `balance.entrega.elos`. Puro e determinístico.

import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { ESTADOS_DE_CONTROLE } from './eixos';
import { ENTREGA_PADRAO } from './entrega/tipos';
import type { EloDeFormaDef } from './entrega/regras';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';

/** O que a última skill deixou (na entidade que lançou). Só primitivos e uma lista de textos. */
export interface EloDeForma {
  habilidadeId: string;
  tick: number;
  /** Os selos que ela deixou (chao, trilha, fissura, derruba, cerco, exposto, orbita, volta, preso). */
  sai: string[];
  alvoId: EntidadeId | null;
  x: number;
  y: number;
  /** Quantos grãos dela acertaram (as fissuras). */
  fissuras: number;
  /** A maior exposição que o feixe dela deixou, em %. */
  exposicao: number;
  /** Quantos elos seguidos (0 a 4) e o último elo fechado. */
  ritmo: number;
  ultimoElo: string | null;
}

/** Os selos que a skill deixa ao ser lançada. */
export function saiDe(hab: Habilidade): string[] {
  const s = new Set<string>();
  const e = hab.entrega ?? ENTREGA_PADRAO;
  if (e.marca === 'chao') s.add('chao');
  if (e.marca === 'trilha') s.add('trilha');
  if (e.corpo === 'graos') s.add('fissura');
  if (e.corpo === 'grande') s.add('derruba');
  if (e.origem === 'circulos_atras' || e.origem === 'circulos_frente') s.add('cerco');
  if (e.cadencia === 'feixe') s.add('exposto');
  if (e.trajetoria === 'orbita') s.add('orbita');
  if (e.sentido === 'volta') s.add('volta');
  if (hab.fenomeno?.traco === 'sulco' || hab.fenomeno?.eco === 'terreno') s.add('trilha');
  if (hab.efeitos.some((ef) => ef.em === 'alvo' && ESTADOS_DE_CONTROLE.includes(ef.tipo))) s.add('preso');
  return [...s];
}

/** Os selos que a skill pede (o que ela cobra de um elo). */
export function pedeDe(hab: Habilidade): Set<string> {
  const s = new Set<string>(['qualquer']);
  const e = hab.entrega ?? ENTREGA_PADRAO;
  if (e.origem === 'sob_alvo' || e.origem === 'chao' || e.permanencia === 'erupcao') s.add('sobe');
  if (e.origem === 'ceu') s.add('ceu').add('lenta');
  if (e.trajetoria === 'parabola' || e.trajetoria === 'caotica') s.add('lenta');
  if (e.corpo === 'grande') s.add('grande');
  if (e.trajetoria === 'convergente' || e.trajetoria === 'espiral') s.add('conv');
  if (e.cadencia === 'salva' || e.cadencia === 'rajada') s.add('salva');
  if (e.sentido === 'ida') s.add('ida');
  return s;
}

const controlado = (e: Entidade, tick: number): boolean => e.efeitos.some((f) => f.ateTick > tick && ESTADOS_DE_CONTROLE.includes(f.tipo));

/** O chão tomado e a trilha de quem lança a até `raio` do ponto (os solos da marca e os rastros dele). */
function pecasNoChao(estado: EstadoJogo, donoId: EntidadeId, c: Celula, raio: number): { solos: number[]; rastros: number[] } {
  const solos = (estado.solos ?? []).filter((s) => s.donoId === donoId && chebyshev(s, c) <= raio).map((s) => s.id);
  const rastros = estado.rastros.flatMap((r, i) => (r.donoId === donoId && r.tipo === 'rastro_dano' && chebyshev(r, c) <= raio ? [i] : []));
  return { solos, rastros };
}

function consumirDoChao(estado: EstadoJogo, p: { solos: number[]; rastros: number[] }, pontos?: Celula[]): void {
  if (pontos) {
    for (const s of estado.solos ?? []) if (p.solos.includes(s.id)) pontos.push({ x: s.x, y: s.y });
    for (const i of p.rastros) {
      const r = estado.rastros[i];
      if (r) pontos.push({ x: r.x, y: r.y });
    }
  }
  if (p.solos.length > 0 && estado.solos) estado.solos = estado.solos.filter((s) => !p.solos.includes(s.id));
  if (p.rastros.length > 0) estado.rastros = estado.rastros.filter((_, i) => !p.rastros.includes(i));
}

/** O elo que a skill de agora fecha com o que a anterior deixou, e o dano a mais dele. */
function eloFechado(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, prev: EloDeForma, hab: Habilidade, alvo: Entidade | null, destino: Celula): { def: EloDeFormaDef; pct: number } | null {
  const r = ctx.balance.entrega.elos;
  const pede = pedeDe(hab);
  const noLugar = (alvo && prev.alvoId === alvo.id) || chebyshev({ x: prev.x, y: prev.y }, destino) <= r.raio;
  let melhor: { def: EloDeFormaDef; pct: number } | null = null;
  for (const def of r.lista) {
    if (!pede.has(def.pede) || !def.sai.some((s) => prev.sai.includes(s))) continue;
    let pct = def.danoPct;
    if (def.sai.includes('chao') || def.sai.includes('trilha')) {
      const p = pecasNoChao(estado, ator.id, destino, r.raio);
      if (p.solos.length + p.rastros.length === 0) continue;
    } else if (def.sai.includes('preso')) {
      if (!alvo || !controlado(alvo, estado.tick)) continue;
    } else if (def.sai.includes('fissura')) {
      if (!noLugar || prev.fissuras === 0) continue;
      pct = Math.min(r.fissuraMaxPct, prev.fissuras * r.porFissuraPct);
    } else if (def.sai.includes('exposto')) {
      if (!noLugar || prev.exposicao === 0) continue;
      pct = Math.max(pct, prev.exposicao);
    } else if (def.sai.includes('derruba') && !noLugar) continue;
    if (!melhor || pct > melhor.pct) melhor = { def, pct };
  }
  return melhor;
}

/** O Detonar consome o chão, a trilha e o que gira ou pulsa nos alvos (de quem lança) na área; devolve quantas peças. */
function detonar(estado: EstadoJogo, ator: Entidade, hab: Habilidade, destino: Celula): Celula[] {
  const raio = Math.max(1, hab.raioArea);
  const chao = pecasNoChao(estado, ator.id, destino, raio);
  const pontos: Celula[] = [];
  consumirDoChao(estado, chao, pontos);
  const presos = (p: Projetil): boolean => {
    if (p.donoId !== ator.id || !p.perm) return false;
    const a = buscarEntidade(estado, p.perm.alvoId);
    return !!a && vivo(a) && chebyshev(celulaOcupada(a), destino) <= raio;
  };
  estado.projeteis = estado.projeteis.filter(p => {
    if (!presos(p)) return true;
    const alvo = buscarEntidade(estado, p.perm!.alvoId)!;
    pontos.push(celulaOcupada(alvo));
    return false;
  });
  return pontos;
}

/**
 * No lançamento (depois dos combos de papel e assinados): fecha o elo com o que a anterior deixou, sobe ou zera o
 * ritmo, aplica o dano a mais na skill de agora e guarda o que ela deixa para a seguinte.
 */
export function aplicarElos(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[]): Habilidade {
  const r = ctx.balance.entrega.elos;
  const comAlvo = alvo && alvo !== ator && vivo(alvo) ? alvo : null;
  const destino = comAlvo ? celulaOcupada(comAlvo) : mira;
  const prev = ator.elo && estado.tick - ator.elo.tick <= ticksDe(r.janelaMs) && ator.elo.habilidadeId !== hab.id ? ator.elo : null;
  const elo = prev ? eloFechado(estado, ctx, ator, prev, hab, comAlvo, destino) : null;
  // O chão e a trilha que o elo usou são consumidos (a magia sobe deles).
  const usadasNoElo: Celula[] = [];
  if (elo && (elo.def.sai.includes('chao') || elo.def.sai.includes('trilha'))) {
    consumirDoChao(estado, pecasNoChao(estado, ator.id, destino, r.raio), hab.consome ? usadasNoElo : undefined);
  }
  const consumidas = hab.consome ? detonar(estado, ator, hab, destino) : [];
  const pecas = consumidas.length;
  const pecasPct = Math.min(r.pecaMaxPct, pecas * r.porPecaPct);
  const id = elo?.def.id ?? (pecas > 0 ? 'detonacao' : null);
  const ritmo = id && prev ? (prev.ultimoElo === id ? prev.ritmo : Math.min(prev.ritmo + 1, r.ritmoPct.length - 1)) : id ? 1 : 0;
  const pvp = !!comAlvo?.bolsa;
  const ritmoPct = Math.min(r.ritmoPct[ritmo] ?? 0, pvp ? r.pvpRitmoMaxPct : Infinity);
  const total = id ? Math.min(r.tetoPct, (elo?.pct ?? 0) + pecasPct + ritmoPct) * (pvp ? r.pvpFator : 1) : 0;
  ator.elo = { habilidadeId: hab.id, tick: estado.tick, sai: saiDe(hab), alvoId: comAlvo?.id ?? null, x: destino.x, y: destino.y, fissuras: 0, exposicao: 0, ritmo, ultimoElo: id };
  if (!id || total <= 0) return hab;
  saida.push({ t: 'eloDeForma', tick: estado.tick, id: ator.id, elo: id, ritmo, pct: Math.round(total), ...((pecas || usadasNoElo.length) && { consumidas: [...usadasNoElo, ...consumidas], habilidadeId: hab.id }), alvoId: comAlvo?.id ?? null, x: destino.x, y: destino.y });
  return { ...hab, multDano: hab.multDano * (1 + total / 100) };
}

/** Um grão da skill que acertou: mais uma fissura no elo de quem lançou. */
export function contarFissura(estado: EstadoJogo, p: Projetil): void {
  const dono = buscarEntidade(estado, p.donoId);
  if (dono?.elo && dono.elo.habilidadeId === p.habilidadeId) dono.elo.fissuras++;
}

/** O feixe deixou o alvo exposto: guarda a maior exposição no elo de quem canaliza. */
export function registrarExposicao(ator: Entidade, habilidadeId: string, pct: number): void {
  if (ator.elo && ator.elo.habilidadeId === habilidadeId) ator.elo.exposicao = Math.max(ator.elo.exposicao, pct);
}
