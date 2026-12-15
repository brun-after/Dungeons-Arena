// O painel Acampamentos (06/12/2026, D-218): no lugar do botão Acampar, o jogador vê cada acampamento dele, a saúde
// (o círculo e o selo que ainda resistem), se está sob ataque e quanto tempo aguenta no ritmo do ataque de agora, e
// pode ir até lá gastando `portalTemporario.fragmentosAcampamento` fragmentos de portal.
// - a saúde é a defesa que resta: o círculo do dia (12 + grau) e a vida do selo ativo (60 + grau);
// - cada golpe na defesa vai para `ataque` do acampamento (o começo da investida, o último golpe e quanto ela tirou);
//   o acampamento está sob ataque até `JANELA_MS` depois do último golpe, e a projeção divide o que resta pelo ritmo;
// - quem tem barraca no acampamento da party também vai até ele e consulta a defesa do dono.
// Puro.

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { AcampamentoDaFicha } from './acampamento-sala';
import { acampamentosValidos } from './acampamento-sala';
import type { MotivoDoMundo } from './avisos';
import { diaDoCiclo } from './ciclo';
import type { FichaDoMundo } from './ficha-mundo';
import { FRAGMENTO_DE_PORTAL } from './objetos-mundo';
import { seloAtual, type Selo } from './selos';

/** Quanto depois do último golpe o acampamento ainda conta como sob ataque. */
export const JANELA_MS = 10_000;
/** O menor intervalo do ritmo (um golpe só não vira uma projeção de zero segundo). */
const RITMO_MIN_MS = 5_000;

export interface ResumoDeAcampamento {
  regiao: string;
  x: number;
  y: number;
  /** A defesa que resta, de 0 a 100. */
  saudePct: number;
  circulo: number;
  circuloMax: number;
  selo: { tipo: Selo; vida: number; vidaMax: number } | null;
  aceso: boolean;
  atacado: boolean;
  /** No ritmo do ataque de agora, quanto a defesa ainda aguenta (ms); null sem ataque ou sem ritmo. */
  resisteMs: number | null;
  /** O acampamento da party onde o jogador tem barraca (de outro dono). */
  barraca?: true;
  dono?: { jogador: string; personagem: string };
}

type Regras = Pick<ContextoSimulacao, 'balance'>;

/** O círculo de hoje (vira o dia, ele volta inteiro) e o máximo dele. */
function circuloDe(a: AcampamentoDaFicha, agora: number, ctx: Regras): { atual: number; max: number } {
  const max = 12 + (a.grau ?? 0);
  return { atual: a.dia !== undefined && a.dia !== diaDoCiclo(agora, ctx.balance.mundo.ciclo) ? max : Math.min(max, a.circulo ?? max), max };
}

/** A defesa que resta (o círculo e o selo ativo). */
export function defesaDoAcampamento(a: AcampamentoDaFicha, agora: number, ctx: Regras): number {
  return circuloDe(a, agora, ctx).atual + (seloAtual(a, agora)?.vida ?? 0);
}

/** Anota um golpe na defesa (`perda`: quanto tirou; 0 também marca o ataque, como o fogo apagado). */
export function registrarGolpeNoAcampamento(a: AcampamentoDaFicha, agora: number, perda: number): void {
  const continua = a.ataque && agora - a.ataque.ultimoMs <= JANELA_MS;
  const ataque = continua && a.ataque ? a.ataque : { inicioMs: agora, ultimoMs: agora, perda: 0 };
  ataque.ultimoMs = agora;
  ataque.perda += Math.max(0, perda);
  a.ataque = ataque;
}

export function resumoDoAcampamento(a: AcampamentoDaFicha, agora: number, ctx: Regras): ResumoDeAcampamento {
  const c = circuloDe(a, agora, ctx);
  const s = seloAtual(a, agora);
  const vidaMax = 60 + (a.grau ?? 0);
  const selo = s ? { tipo: s.tipo, vida: Math.round(s.vida), vidaMax: Math.max(vidaMax, Math.round(s.vida)) } : null;
  const resta = c.atual + (s?.vida ?? 0);
  const max = c.max + (selo?.vidaMax ?? 0);
  const atacado = !!a.ataque && agora - a.ataque.ultimoMs <= JANELA_MS;
  const ritmo = atacado && a.ataque && a.ataque.perda > 0 ? a.ataque.perda / Math.max(RITMO_MIN_MS, a.ataque.ultimoMs - a.ataque.inicioMs) : 0;
  return {
    regiao: a.regiao, x: a.x, y: a.y,
    saudePct: max > 0 ? Math.round((100 * resta) / max) : 0,
    circulo: Math.round(c.atual), circuloMax: c.max, selo,
    aceso: a.acesoAteMs > agora, atacado,
    resisteMs: ritmo > 0 ? Math.round(resta / ritmo) : atacado && resta <= 0 ? 0 : null,
  };
}

export interface Hospedeiro {
  ficha: FichaDoMundo;
  jogador: string;
}

/** Confere o vínculo nas duas fichas, inclusive depois de revogar uma barraca. */
export function daParty(ficha: FichaDoMundo, agora: number, host?: Hospedeiro) {
  const b = ficha.barraca;
  if (!b || !host || host.ficha.personagem.bolsa.personagemId !== b.dono) return;
  const membro = ficha.personagem.bolsa.personagemId;
  const a = acampamentosValidos({ ...host.ficha }, agora).find(a => !a.mesclado && a.regiao === b.regiao &&
    a.compartilhado?.barracas?.some(x => x.dono === membro));
  if (!a) return;
  return { a, dono: { jogador: host.jogador, personagem: host.ficha.personagem.nome } };
}

/** Os acampamentos do jogador no painel (os mesclados não estão no mapa) e a barraca na party, se houver. */
export function resumoDosAcampamentos(ficha: FichaDoMundo, agora: number, ctx: Regras, host?: Hospedeiro): ResumoDeAcampamento[] {
  const proprios = acampamentosValidos(ficha, agora).filter((a) => !a.mesclado).map((a) => resumoDoAcampamento(a, agora, ctx));
  const party = daParty(ficha, agora, host);
  if (party) proprios.push({ ...resumoDoAcampamento(party.a, agora, ctx), barraca: true, dono: party.dono });
  return proprios;
}

/** Quantos fragmentos de portal há na mochila. */
export function fragmentosNaMochila(e: Entidade): number {
  return (e.bolsa?.mochila ?? []).reduce((s, m) => s + (m.itemId === FRAGMENTO_DE_PORTAL ? m.qtd : 0), 0);
}

/**
 * A ida a um acampamento: o ponto de chegada (coordenadas da região) ou o motivo da recusa. Não gasta nada. `foraDeDungeon`:
 * quem está numa dungeon sai primeiro (como o Portal temporário).
 */
export function idaAoAcampamento(ficha: FichaDoMundo, e: Entidade, regiao: string, agora: number, foraDeDungeon: boolean, ctx: Regras, host?: Hospedeiro, party = false): { regiao: string; x: number; y: number } | MotivoDoMundo {
  if (!foraDeDungeon) return 'portal_dungeon';
  const alvo = resumoDosAcampamentos(ficha, agora, ctx, host).find((r) => r.regiao === regiao && !!r.barraca === party);
  if (!alvo) return 'destino_invalido';
  if (fragmentosNaMochila(e) < ctx.balance.mundo.portalTemporario.fragmentosAcampamento) return 'sem_item';
  return { regiao: alvo.regiao, x: alvo.x, y: alvo.y };
}

/** Gasta `n` fragmentos de portal (quem chama já conferiu que há). */
export function gastarFragmentos(e: Entidade, n: number): void {
  const mochila = e.bolsa?.mochila;
  let falta = n;
  for (let i = (mochila?.length ?? 0) - 1; mochila && i >= 0 && falta > 0; i--) {
    const m = mochila[i];
    if (m?.itemId !== FRAGMENTO_DE_PORTAL) continue;
    const tira = Math.min(falta, m.qtd);
    m.qtd -= tira;
    falta -= tira;
    if (m.qtd <= 0) mochila.splice(i, 1);
  }
}
