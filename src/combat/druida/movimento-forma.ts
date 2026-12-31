// Os saltos do Druida dividem uma única trajetória. O V pode mudar o rumo no ar.
// O X só registra o apoio ao alcançá-lo, nunca ao selecionar o destino.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { ticksDe } from '../../core/tempo';
import type { Entidade, ModoDeMovimento } from '../../entities/entidade';
import { comecarPerseguicao } from '../../entities/ia';
import { corpoCabe } from '../../world/corpo';
import { passavel } from '../../world/fase';
import { desnivel, passaDesnivel } from '../../world/relevo';
import { chebyshev } from '../geometria';
import type { MovimentoDaClasse } from '../movimentos-dados';
import { alvoOfensivoValido } from '../selecao-de-alvos';
import { marcarApoio } from './travessia';
import { animalDaSkill, definicaoDoAnimal, emQuimera, formaNada } from './formas';

type Rumo = { dx: number; dy: number };
type Salto = ModoDeMovimento;
type Regras = ContextoSimulacao['balance']['movimentoClasse']['druida'];

export function animalAstral(ctx: ContextoSimulacao, e: Entidade, impulso = false) {
  const animal = (i: number) => animalDaSkill(ctx, e.bolsa?.barra[i] ?? e.habilidades[i] ?? '');
  const primeiro = animal(0) ?? 'lobo';
  if (!impulso) return e.formaCorpo ?? e.formaPocao?.animal ?? primeiro;
  return e.formaCorpo === primeiro ? animal(1) ?? 'urso' : primeiro;
}

export function bonusDaDisparada(ctx: ContextoSimulacao, modo: Salto): number {
  return modo.forma ? definicaoDoAnimal(ctx, modo.forma).movimento.disparada.viagemPct : 0;
}

export function fatorNaAgua(ctx: ContextoSimulacao, e: Entidade, modo: Salto | undefined): number {
  if (!formaNada(ctx, e)) return ctx.balance.movimento.nadoMult;
  const extra = modo?.tipo === 'marcha' && !modo.semBuff && modo.forma ? definicaoDoAnimal(ctx, modo.forma).movimento.disparada.viagemNaAguaPct : 0;
  return 1 + extra / 100;
}

export function limiteDeApoios(b: Regras, nivel: number): number {
  const passos = Math.max(0, Math.min(nivel, b.nivelMax) - 1);
  return b.minApoios + Math.floor((b.maxApoios - b.minApoios) * passos / (b.nivelMax - 1));
}

/** Altura em unidades do primeiro salto. Preserva a altura no instante de um novo impulso. */
export function arcoDruida(m: Salto, falta: number): number {
  const t = Math.max(0, 1 - falta / (m.distanciaInicial || 1));
  const de = m.alturaInicial ?? 0;
  const ate = m.apoioId ? 0.36 : 0;
  const pico = m.apoioId ? 0.64 : m.pousando ? 0.25 : m.saltosV === 2 ? 1.55 : 1;
  return de * (1 - t) + ate * t + 4 * pico * t * (1 - t);
}

function cabe(ctx: ContextoSimulacao, c: Celula) {
  return passavel(ctx.fase, c.x, c.y) && corpoCabe(ctx.fase, c.x, c.y, ctx.balance.movimento.raioCorpo);
}

function destinoV(ctx: ContextoSimulacao, e: Entidade, r: Rumo, alcance: number) {
  const ajuste = e.formaCorpo && definicaoDoAnimal(ctx, e.formaCorpo).movimento.salto;
  const longe = Math.round(alcance * (1 + (ajuste?.alcancePct ?? 0) / 100));
  let destino: Celula | undefined;
  for (let k = 1; k <= longe; k++) {
    const c = { x: Math.round(e.x + r.dx * k), y: Math.round(e.y + r.dy * k) };
    if (!passaDesnivel(ctx.balance.relevo, desnivel(ctx.fase, e, c), ajuste?.voa ? 'voar' : 'saltar')) break;
    if (cabe(ctx, c)) destino = c;
  }
  return destino;
}

function apoio(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, raio: number, usados: string[], r: Rumo) {
  let melhor: Entidade | undefined;
  let custo = Infinity;
  for (const o of estado.entidades) {
    const d = chebyshev(e, o);
    if (!d || d > raio || usados.includes(o.id) || !alvoOfensivoValido(estado, ctx, e, o) || !cabe(ctx, o)) continue;
    const dx = (o.x - e.x) / d, dy = (o.y - e.y) / d;
    const peso = d - 0.25 * (dx * r.dx + dy * r.dy);
    if (peso >= custo) continue;
    let livre = true;
    for (let i = 1; i <= d; i++) {
      const c = { x: e.x + Math.round(dx * i), y: e.y + Math.round(dy * i) };
      if (!passaDesnivel(ctx.balance.relevo, desnivel(ctx.fase, e, c), 'saltar')) { livre = false; break; }
    }
    if (livre) { melhor = o; custo = peso; }
  }
  return melhor;
}

function lancar(e: Entidade, m: Salto, tick: number, c: Celula, ms: number, altura: number) {
  const dx = c.x - e.px, dy = c.y - e.py;
  const d = Math.hypot(dx, dy);
  m.desdeTick = tick;
  m.x = c.x;
  m.y = c.y;
  m.rumoX = dx / (d || 1);
  m.rumoY = dy / (d || 1);
  m.distanciaInicial = d;
  m.alturaInicial = altura;
  m.velocidade = d * 1000 / (ticksDe(ms) * DT_MS);
  e.caminho = [];
  e.waypoints = [];
  e.escalada = null;
}

function saltarV(ctx: ContextoSimulacao, e: Entidade, m: Salto, tick: number, destino: Celula, altura: number) {
  const b = ctx.balance.movimentoClasse.druida;
  delete m.pousando;
  m.saltosV = (m.saltosV ?? 0) + 1;
  if (m.saltosV === 2 && !emQuimera(e)) m.impulso = animalAstral(ctx, e, true);
  lancar(e, m, tick, destino, m.saltosV === 2 ? b.impulsoMs : b.saltoMs, altura);
}

export function iniciarSaltoDruida(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, mov: MovimentoDaClasse,
  r: Rumo, alcance: number, gastar: () => boolean, recusar: (motivo: string) => void, saida: EventoSimulacao[]) {
  const b = ctx.balance.movimentoClasse.druida;
  const tick = estado.tick;
  const mc = e.movimentoClasse ??= { ativo: mov.id, cargas: {} };
  const atual = mc.modo;
  const noAr = atual?.tipo === 'salto';
  if (atual && !noAr && atual.tipo !== 'marcha') return;
  const m: Salto = noAr ? { ...atual } : { tipo: 'salto', id: mov.id, desdeTick: tick, saltosV: 0 };
  if (atual?.astral && !atual.semBuff) {
    m.astral = atual.astral;
    if (atual.ponta) m.ponta = atual.ponta;
    if (atual.ateTick !== undefined) m.fimAstral = atual.ateTick;
  }
  const altura = noAr ? arcoDruida(m, Math.hypot((m.x ?? e.px) - e.px, (m.y ?? e.py) - e.py)) : 0;
  if (mov.forma === 'salto') {
    if (m.saltosV === 2 || m.prolongar) return;
    const destino = destinoV(ctx, e, r, alcance);
    if (!destino && !m.apoioId) { recusar('bloqueado'); return; }
    if (!m.saltosV && !gastar()) { recusar('recarga'); return; }
    // O toque durante a aproximação fica guardado até a pisada no inimigo.
    if (m.apoioId) m.prolongar = { ...r, alcance };
    else if (destino) saltarV(ctx, e, m, tick, destino, altura);
  } else {
    if (m.atingidos) return;
    const alvo = apoio(estado, ctx, e, noAr ? b.proximo : b.primeiro, [], r);
    if (!alvo) { recusar('sem_apoio'); return; }
    if (!gastar()) { recusar('recarga'); return; }
    m.atingidos = [];
    m.apoioId = alvo.id;
    delete m.impulso;
    lancar(e, m, tick, alvo, b.apoioMs, altura);
  }
  if (atual && atual.id !== mov.id) saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: atual.id, fase: 'fim' });
  mc.ativo = m.id = mov.id;
  mc.modo = m;
  saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: mov.id, fase: 'inicio' });
}

export function continuarSalto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: Salto, saida: EventoSimulacao[]): boolean {
  if (!m.atingidos || m.pousando || e.px !== m.x || e.py !== m.y) return false;
  const b = ctx.balance.movimentoClasse.druida;
  const r = { dx: m.rumoX ?? 0, dy: m.rumoY ?? 0 };
  const pisou = !!m.apoioId;
  if (m.apoioId) {
    const alvo = buscarEntidade(estado, m.apoioId);
    delete m.apoioId;
    if (!alvo || chebyshev(e, alvo) > 1 || !alvoOfensivoValido(estado, ctx, e, alvo)) return false;
    m.atingidos.push(alvo.id);
    marcarApoio(e, alvo, estado.tick);
    if (alvo.ia && !m.astral && (alvo.ia.alvoId !== e.id || alvo.ia.modo !== 'perseguindo')) {
      comecarPerseguicao(estado, ctx, alvo, alvo.ia, e.id, saida);
    }
    if (m.prolongar) {
      const destino = destinoV(ctx, e, m.prolongar, m.prolongar.alcance);
      delete m.prolongar;
      if (destino) {
        saltarV(ctx, e, m, estado.tick, destino, 0.36);
        return true;
      }
    }
  }
  const proximo = m.atingidos.length < limiteDeApoios(b, e.nivel) && apoio(estado, ctx, e, b.proximo, m.atingidos, r);
  if (proximo) {
    m.apoioId = proximo.id;
    delete m.impulso;
    lancar(e, m, estado.tick, proximo, b.apoioMs, pisou ? 0.36 : 0);
    return true;
  }
  if (!pisou) return false;
  // Desce do outro lado do último apoio, sem ocupar a célula dele.
  const fim = destinoV(ctx, e, r, 1);
  if (!fim) return false;
  m.pousando = true;
  lancar(e, m, estado.tick, fim, b.apoioMs, 0.36);
  return true;
}
