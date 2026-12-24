import type { Balance, ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { DT_MS } from '../core/loop';
import type { Entidade } from '../entities/entidade';
import { barreiraBarraTiro } from '../mundo/selos';
import { atravessavelPorTiro } from '../world/fase';
import { tiroPassaEntre } from '../world/relevo';
import { hash01 } from './entrega/rota';
import { alvosDaForma } from './formas';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { tiroLivre } from './linha-de-tiro';
import { muralhaPara } from './artifice/parede';
import { aoAcertarComSucata, forcaDaSucata } from './artifice/sucata';
import type { Telecinese, Voo } from './telecinese';
import { REUNIR_MS } from './telecinese-catalogo';

/** Só as colisões mudam o estado compartilhado. A tela reconstrói inclusive
 * a parte do rastro anterior ao desvio, sem precisar da posição atual do alvo. */
export interface ChoqueDeDestroco {
  indice: number;
  ms: number;
  alvoId?: string;
  lateral?: number;
  fimMs?: number;
  segundoId?: string;
}

interface Fragmento extends Voo {
  velocidade: number;
}

const RAIO = 0.62;
const QUEDA_MS = 340;

export function voosDoArremesso(t: Telecinese, ms: number, incluirEmEspera: boolean): Fragmento[] {
  const lista: Fragmento[] = [];
  const rumo = Math.atan2(t.mira.y - t.y, t.mira.x - t.x);
  const semente = t.inicio + 31 * t.acaoId;
  for (let indice = 0; indice < t.quantidade; indice++) {
    const choque = t.choques?.find(c => c.indice === indice && ms >= c.ms);
    if (choque && (choque.lateral === undefined || ms >= (choque.fimMs ?? choque.ms + QUEDA_MS))) continue;
    // Uma peça acompanha a mira. As demais se abrem em ângulos e ritmos independentes.
    const sorte = (k: number) => hash01(semente, indice * 6 + k);
    const partida = REUNIR_MS + (indice === 0 ? 0 : Math.round(165 * sorte(0)));
    if (!incluirEmEspera && ms < partida) continue;
    const angulo = rumo + (sorte(1) - 0.5) * (indice === 0 ? 0.06 : 0.68);
    const lado = (sorte(2) - 0.5) * (indice === 0 ? 0.26 : 0.94);
    const velocidade = 1 / (80 + 31 * sorte(3));
    const d = Math.max(0, (choque?.ms ?? ms) - partida) * velocidade;
    if (d > 7.5) continue;
    const dx = Math.cos(angulo), dy = Math.sin(angulo);
    const x = t.x + dx * d - dy * lado, y = t.y + dy * d + dx * lado;
    const altura = 0.24 + 0.41 * sorte(4) + (0.1 + 0.24 * sorte(5)) * Math.sin(Math.PI * d / 7.5);
    const p: Fragmento = { x, y, angulo, velocidade, altura, partida, indice, onda: 0, raio: RAIO };
    if (choque?.lateral !== undefined) {
      p.desvio = { x, y, altura, ms: choque.ms };
      // Decompõe a velocidade na tangente e na normal do corpo. O choque
      // inverte apenas a componente normal e dissipa parte da energia.
      const seno = choque.lateral;
      const cosseno = Math.sqrt(1 - seno * seno);
      const frente = 1 - 1.35 * cosseno ** 2;
      const transversal = 1.35 * seno * cosseno;
      const tempo = ms - choque.ms;
      const q = tempo / QUEDA_MS;
      p.angulo += Math.atan2(transversal, frente);
      p.velocidade *= 0.8 * Math.hypot(frente, transversal);
      p.x += Math.cos(p.angulo) * p.velocidade * tempo;
      p.y += Math.sin(p.angulo) * p.velocidade * tempo;
      p.altura = altura * (1 - q * q) + 1.18 * q * (1 - q);
      p.onda = 1;
    }
    lista.push(p);
  }
  return lista;
}

/** A primeira peça dá o impacto principal. Cada outra acrescenta só sua
 * parcela, com o mesmo teto por vítima, independentemente da ordem de chegada. */
export function forcaDoArremesso(regra: Balance['arremesso'], diretos: number, desvios: number): number {
  if (!diretos && !desvios) return 0;
  const ricochete = regra.ricochetePct / 100;
  const peso = diretos + desvios * ricochete;
  const primeiro = diretos ? 1 : ricochete;
  return Math.min(regra.tetoPct * primeiro,
    regra.primeiraPct * primeiro + regra.adicionalPct * (peso - primeiro)) / 100;
}

function forcaNoAlvo(t: Telecinese, regra: Balance['arremesso'], id: string): number {
  let diretos = 0, desvios = 0;
  for (const c of t.choques ?? []) {
    if (c.alvoId === id) diretos++;
    if (c.segundoId === id) desvios++;
  }
  return forcaDoArremesso(regra, diretos, desvios);
}

export function processarArremesso(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade,
  t: Telecinese, ms: number, saida: EventoSimulacao[]): boolean {
  const pecas = voosDoArremesso(t, ms, true);
  if (!pecas.length) return false;
  const ativas = pecas.filter(p => p.partida <= ms);
  if (!ativas.length) return true;
  // Uma busca por tick para a nuvem inteira, respeitando equipes e refúgios.
  const celulas = [];
  for (const p of ativas) {
    for (let y = Math.ceil(p.y - RAIO); y <= p.y + RAIO; y++) {
      for (let x = Math.ceil(p.x - RAIO); x <= p.x + RAIO; x++) celulas.push({ x, y });
    }
  }
  const alvos = alvosDaForma(estado, ctx, ator, hab, celulas);
  const antes = new Map<Entidade, number>();
  const regra = ctx.balance.arremesso;
  for (const p of ativas) {
    const dx = Math.cos(p.angulo), dy = Math.sin(p.angulo);
    const passo = Math.min(DT_MS, ms - p.partida) * p.velocidade;
    const de = { x: Math.round(p.x - passo * dx), y: Math.round(p.y - passo * dy) };
    const onde = { x: Math.round(p.x), y: Math.round(p.y) };
    const bloqueada = !atravessavelPorTiro(ctx.fase, onde.x, onde.y) || muralhaPara(estado, ctx, onde.x, onde.y, ator)
      || !tiroPassaEntre(ctx.fase, de, onde) || (ctx.modo.acampamento && barreiraBarraTiro(estado, ator, p.x, p.y));
    const choque = t.choques?.find(c => c.indice === p.indice);
    const alvo = bloqueada ? undefined : alvos.find(a => a.id !== choque?.alvoId
      && Math.hypot(a.x - p.x, a.y - p.y) <= RAIO && !muralhaPara(estado, ctx, a.x, a.y, ator)
      && tiroPassaEntre(ctx.fase, onde, a) && (choque || tiroLivre(estado, ctx, t, a, ator)));
    if (!bloqueada && !alvo) continue;
    if (alvo && !antes.has(alvo)) antes.set(alvo, forcaNoAlvo(t, regra, alvo.id));
    if (choque) {
      choque.fimMs = ms;
      if (alvo) choque.segundoId = alvo.id;
      continue;
    }
    const c: ChoqueDeDestroco = { indice: p.indice, ms };
    if (alvo) {
      c.alvoId = alvo.id;
      const lateral = (dx * (p.y - alvo.y) - dy * (p.x - alvo.x)) / RAIO;
      // O centro absorve o golpe. Uma raspada desvia para o lado do contato.
      if (Math.abs(lateral) > 0.32) c.lateral = Math.max(-1, Math.min(1, lateral));
    }
    (t.choques ??= []).push(c);
  }
  const daSucata = antes.size > 0 ? forcaDaSucata(estado, ctx, ator, t) : 1; // Marco 63 (D-236)
  for (const [alvo, anterior] of antes) {
    const parcela = (forcaNoAlvo(t, regra, alvo.id) - anterior) * daSucata;
    if (parcela <= 0) continue;
    const fonte = { ...t.fonte, multDano: t.fonte.multDano * parcela };
    const indice = t.atingidos.length;
    t.atingidos.push(alvo.id);
    aplicarImpacto(estado, ctx, alvo, { fonte, hab, acaoId: t.acaoId, indice, mira: t.mira }, saida);
    aoAcertarComSucata(estado, ctx, ator, alvo, t, !t.atingidos.slice(0, indice).includes(alvo.id), saida);
  }
  return true;
}
