import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { cargasAtivas, disparo, subclasseDe, type Especializacao, type Poder } from '../progression/subclasses';
import { ehBasico } from './basico';
import { aplicarEfeito, REGISTRO_EFEITOS } from './efeitos';
import { deSuporte } from './formas';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { construirEfeito, type TipoEfeito } from './registro-efeitos';

export interface Uso {
  estado: EstadoJogo;
  ctx: ContextoSimulacao;
  e: Entidade;
  acaoId: number;
  saida: EventoSimulacao[];
}

export const distancia = (a: Entidade, b: Entidade) => chebyshev(celulaOcupada(a), celulaOcupada(b));

export function aplicar(u: Uso, alvo: Entidade, tipo: TipoEfeito, duracaoMs: number, pct = 0, valor = 0) {
  const { estado, ctx, e, acaoId, saida } = u;
  aplicarEfeito(estado, ctx, alvo, construirEfeito(tipo, { duracaoMs, pct, valor }),
    { id: e.id, x: e.x, y: e.y, acaoId }, celulaOcupada(alvo), saida);
}

export function escudo(u: Uso, alvo: Entidade, pct: number, ms: number) {
  aplicar(u, alvo, 'escudo', ms, 0, Math.max(1, Math.round(alvo.hpMax * pct / 100)));
}

// Poderes ofensivos viajam com a fonte. Assim um erro, uma esquiva ou uma imunidade não aplica a descarga.
export function noImpacto(u: Uso, p: Poder, alvo: Entidade, dano: number) {
  const valor = 1 + Math.ceil(u.e.nivel / 15);
  switch (p) {
    case 'fogo': aplicar(u, alvo, 'queimando', 3000, 0, valor); return;
    case 'praga': aplicar(u, alvo, 'envenenado', 5000, 35, valor); return;
    case 'expor': aplicar(u, alvo, 'exposto', 4000, 15); return;
    case 'silencio': aplicar(u, alvo, 'silenciar', 1000); return;
    case 'raiz': aplicar(u, alvo, 'enraizado', 1000); return;
    case 'frio': aplicar(u, alvo, 'resfriado', 3000, 30); return;
    case 'corte': aplicar(u, alvo, 'sangrando', 4000, 0, valor); return;
    case 'marca': aplicar(u, alvo, 'marca_cacador', 6000, 20); return;
    case 'provocar': aplicar(u, alvo, 'desafiado', 3000, 15); return;
    case 'roubo': aplicar(u, u.e, 'cura', 0, 0, Math.round(dano * 0.15)); return;
    case 'repulsao': aplicar(u, alvo, 'empurrao', 0, 0, 2); return;
    case 'raio': aplicar(u, alvo, 'eletrizado', 4000); return;
  }
}

export function ativar(u: Uso, p: Poder, impactos: Poder[]) {
  const { estado, ctx, e } = u;
  switch (p) {
    case 'tecer': return; // já computado em tempoDePreparo
    case 'eco': aplicar(u, e, 'ecoando', 4000, 35); return;
    case 'sobrecarga': case 'area': aplicar(u, e, 'area_ampliada', 6000, 0, 1); return;
    case 'escudo': escudo(u, e, 8, 4000); return;
    case 'sede': aplicar(u, e, 'cura', 0, 2); return;
    case 'vigor': aplicar(u, e, 'cura', 0, 5); return;
    case 'mana': aplicar(u, e, 'recuperar_recurso', 0, 5); return;
    case 'pressa': aplicar(u, e, 'acelerado', 3000, 25); return;
    case 'firme': aplicar(u, e, 'firme', 3000, 80); return;
    case 'aparo': aplicar(u, e, 'aparando', 1000, 65); return;
    case 'desvio': aplicar(u, e, 'esquiva', 3000, 30); return;
    case 'interceptar': aplicar(u, e, 'intercepta', 4000, 0, 5); return;
    case 'veu': aplicar(u, e, 'veu_noturno', 2000, 35); return;
    case 'critico': aplicar(u, e, 'critico_garantido', 5000); return;
    case 'rajada': aplicar(u, e, 'ab_recarga', 4000, 25); return;
    case 'multi': aplicar(u, e, 'ab_multi_alvo', 4000, 0, 2); return;
    case 'mira': aplicar(u, e, 'ab_alcance', 5000, 0, 2); return;
    case 'perfurar': aplicar(u, e, 'atravessar', 4000); return;
    case 'furor': aplicar(u, e, 'bonus_dano', 4000, 20); return;
    case 'vinculo': case 'barreira': case 'inspirar': case 'inspirar_selo': case 'marcha': case 'curar': case 'limpar': {
      const grupo = estado.entidades.filter(a => vivo(a) && distancia(e, a) <= (p === 'vinculo' ? 6 : 4)
        && podeAjudar(e, a, ctx.modo) && !podeFerir(e, a, ctx.modo));
      if (p === 'vinculo') {
        const aliado = grupo.filter(a => a !== e).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
        escudo(u, aliado ?? e, 15, 6000); return;
      }
      for (const a of grupo) {
        if (p === 'barreira') escudo(u, a, 10, 5000);
        if (p === 'inspirar' || p === 'inspirar_selo') aplicar(u, a, 'bonus_dano', 4000, p === 'inspirar_selo' ? 10 : 15);
        if (p === 'marcha') aplicar(u, a, 'acelerado', 4000, 25);
        if (p === 'curar') aplicar(u, a, 'cura', 0, 6);
        if (p === 'limpar') aplicar(u, a, 'purificar', 0);
      }
      return;
    }
    case 'fera':
      if (e.formaCorpo) aplicar(u, e, 'critico_garantido', 5000);
      else aplicar(u, e, 'esquiva', 3000, 30);
      return;
    case 'horda': case 'legiao': case 'elite': case 'reforco': case 'bando': {
      const servos = estado.entidades.filter(a => !a.invocacao?.copiaPostoDe && a.invocacao?.donoId === e.id && vivo(a) && distancia(e, a) <= 8);
      if (p === 'bando') aplicar(u, e, 'acelerado', 4000, 30);
      if (p === 'elite' || p === 'reforco') {
        const lider = servos.sort((a, b) => b.hpMax - a.hpMax)[0];
        if (lider) {
          if (p === 'elite') aplicar(u, lider, 'bonus_dano', 6000, 40);
          else aplicar(u, lider, 'cura', 0, 20);
        }
        return;
      }
      for (const a of servos) {
        if (p === 'horda') aplicar(u, a, 'bonus_dano', 5000, 25);
        if (p === 'legiao') escudo(u, a, 15, 5000);
        if (p === 'bando') aplicar(u, a, 'acelerado', 4000, 30);
      }
      return;
    }
    default: impactos.push(p);
  }
}

function memoria(e: Entidade, s: Especializacao, tick: number) {
  if (e.recursoEstilo?.id !== s.estilo.id || e.recursoEstilo.ate <= tick) {
    e.recursoEstilo = { id: s.estilo.id, cargas: 0, ate: tick + ticksDe(12000), proximo: 0 };
  }
  return e.recursoEstilo;
}

export function carregar(u: Uso, s: Especializacao, alvo?: Entidade) {
  const tick = u.estado.tick;
  const r = memoria(u.e, s, tick);
  if (tick < r.proximo || r.acao === u.acaoId) return;
  r.acao = u.acaoId;
  r.proximo = tick + ticksDe(1000);
  r.ate = tick + ticksDe(12000);
  r.cargas = s.grau >= 45 ? Math.min(s.max, r.cargas + 1) : 0;
  // As cinco passivas da Retorta ocorrem no contato com a matéria, inclusive antes das cargas.
  if (s.estilo.classe === 'alquimista') return;
  const impactos: Poder[] = [];
  ativar(u, s.caminho.passiva, impactos);
  if (alvo) for (const p of impactos) noImpacto(u, p, alvo, 0);
}

export function lancarEstilo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, h: Habilidade, acaoId: number, saida: EventoSimulacao[]) {
  if (!e.bolsa) return;
  const s = subclasseDe(ctx, e);
  if (!s) return;
  const u = { estado, ctx, e, acaoId, saida };
  const { caminho, grau, extra } = s;
  const impactos: Poder[] = [];
  const mestria = grau >= 85 && h.tags.includes('ultimate');
  const basico = ehBasico(e, h.id);
  const via = disparo(s.estilo.id);
  const compativel = basico ? via === 'basico' :
    via === 'skill' || (via === 'apoio' && deSuporte(h)) ||
    (!!h.formulaDano && (via === 'ofensiva' || (via === 'magia' && h.tipoAtaque === 'magico')));
  if (mestria || (compativel && cargasAtivas(e, s, estado.tick) === s.max)) {
    const poderes = new Set<Poder>([caminho.descarga]);
    if (grau >= 65) poderes.add(caminho.dominio);
    if (extra) poderes.add(extra);
    if (mestria) poderes.add(caminho.maestria);
    if (grau >= 100) poderes.add(caminho.ascensao);
    for (const p of poderes) ativar(u, p, impactos);
    if (!mestria) memoria(e, s, estado.tick).cargas = 0;
  }
  if (basico) return impactos;
  const g = caminho.gatilho;
  if (g === 'ordem' || g === 'forma' || g === 'servo' || (g === 'magia' && h.tipoAtaque === 'magico' && !!h.formulaDano)
      || (g === 'apoio' && deSuporte(h))) carregar(u, s);
  if (g === 'estudo') {
    const r = memoria(e, s, estado.tick);
    if (r.skill && r.skill !== h.id) carregar(u, s);
    r.skill = h.id;
  }
  return impactos;
}

export function defenderEstilo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, atacante: Entidade, acaoId: number, aparou: boolean, ferido: boolean, saida: EventoSimulacao[]) {
  if (!e.bolsa || !vivo(e) || !podeFerir(atacante, e, ctx.modo)) return;
  const s = subclasseDe(ctx, e);
  if (!s) return;
  const g = s.caminho.gatilho;
  if ((g === 'duelo' && aparou) || (ferido && (g === 'defesa' || g === 'sangue' || g === 'risco' || (g === 'perto' && e.hp < e.hpMax / 2)))) {
    carregar({ estado, ctx, e, acaoId, saida }, s);
  }
}

export function impactoEstilo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, h: Habilidade, acaoId: number, critico: boolean, costas: boolean, dano: number, poderes: readonly Poder[] | undefined, saida: EventoSimulacao[]) {
  if ((!e.bolsa && !e.invocacao) || !podeFerir(e, alvo, ctx.modo)) return;
  const dono = e.invocacao ? buscarEntidade(estado, e.invocacao.donoId) : e;
  if (!dono || !vivo(dono)) return;
  const u = { estado, ctx, e: dono, acaoId, saida };
  if (poderes) for (const p of poderes) noImpacto(u, p, alvo, dano);
  const s = subclasseDe(ctx, dono);
  if (!s) return;
  const g = s.caminho.gatilho;
  if (dono !== e) {
    if (g === 'servo') carregar(u, s);
    return;
  }
  const magia = h.tipoAtaque === 'magico';
  let ganha = false;
  switch (g) {
    case 'forma': ganha = !!e.formaCorpo; break;
    case 'movimento': ganha = costas || e.direcao !== 'parado' || e.caminho.length > 0; break;
    case 'basico': ganha = ehBasico(e, h.id); break;
    case 'longe': ganha = distancia(e, alvo) >= 4; break;
    case 'perto': ganha = e.hp < e.hpMax / 2 && distancia(e, alvo) <= 2; break;
    case 'parado': ganha = e.direcao === 'parado' && !e.waypoints.length && !e.caminho.length; break;
    case 'duelo': ganha = critico; break;
    case 'maldicao': ganha = magia || alvo.efeitos.some(f => f.ateTick > estado.tick && !REGISTRO_EFEITOS[f.tipo].positivo); break;
    case 'toxina': ganha = magia || alvo.efeitos.some(f => f.ateTick > estado.tick && f.tipo === 'envenenado'); break;
    case 'sangue': ganha = e.hp < e.hpMax * 0.7; break;
    case 'risco': ganha = e.hp < e.hpMax / 2; break;
    case 'alma': ganha = alvo.hp < alvo.hpMax * 0.4; break;
    case 'alternar': case 'presa': case 'emboscada': {
      const r = memoria(e, s, estado.tick);
      if (g === 'alternar') ganha = !!r.skill && h.id !== r.skill;
      else if (g === 'presa') ganha = r.alvo === alvo.id;
      else ganha = costas || r.alvo !== alvo.id;
      r.alvo = alvo.id;
      r.skill = h.id;
      break;
    }
  }
  if (ganha) carregar(u, s, alvo);
}
