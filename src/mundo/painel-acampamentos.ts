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
import { filaDeSelos, seloAtual, type Selo } from './selos';

/** Quanto depois do último golpe o acampamento ainda conta como sob ataque. */
export const JANELA_MS = 10_000;
/** O menor intervalo do ritmo (um golpe só não vira uma projeção de zero segundo). */
const RITMO_MIN_MS = 5_000;

export interface IdentificacaoCamp {
  criador?: string;
  nomeParty?: string;
  destino?: string;
  cor?: string;
}

export interface ResumoDeAcampamento extends IdentificacaoCamp {
  mescla?: boolean;
  minhaBarraca?: import('./barracas').MinhaBarraca;
  protegidoMs?: number;
  selos?: number;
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
  const fila = filaDeSelos(a, agora);
  const vidaMax = 60 + (a.grau ?? 0);
  const selo = s ? { tipo: s.tipo, vida: Math.round(s.vida), vidaMax: Math.max(vidaMax, Math.round(s.vida)) } : null;
  const resta = c.atual + (s?.vida ?? 0);
  const max = c.max + (selo?.vidaMax ?? 0);
  const atacado = !!a.ataque && agora - a.ataque.ultimoMs <= JANELA_MS;
  const ritmo = atacado && a.ataque && a.ataque.perda > 0 ? a.ataque.perda / Math.max(RITMO_MIN_MS, a.ataque.ultimoMs - a.ataque.inicioMs) : 0;
  return {
    regiao: a.regiao, x: a.x, y: a.y,
    protegidoMs: Math.max(0, (fila.at(-1)?.ate ?? agora) - agora), selos: fila.length,
    saudePct: max > 0 ? Math.round((100 * resta) / max) : 0,
    circulo: Math.round(c.atual), circuloMax: c.max, selo,
    aceso: a.acesoAteMs > agora, atacado,
    resisteMs: ritmo > 0 ? Math.round(resta / ritmo) : atacado && resta <= 0 ? 0 : null,
  };
}

export interface Hospedeiro {
  ficha: FichaDoMundo;
  jogador: string;
  acessiveis?: AcessoCamp[];
}

export interface AcessoCamp {
  a: AcampamentoDaFicha;
  criador: string;
  donoId: string;
  daConta: boolean;
}

/** Concessões explícitas são do acampamento. A party de combate pode mudar. */
export function acampamentosDaConta(registros: ReadonlyMap<string, { ficha: FichaDoMundo; identidade: string }>,
  personagem: string, conta: string, social: string, agora: number): AcessoCamp[] {
  const saida: AcessoCamp[] = [];
  for (const [donoId, r] of registros) {
    if (donoId === personagem) continue;
    const daConta = r.identidade.replace(/#\d+$/, '') === conta;
    for (const a of acampamentosValidos({ ...r.ficha }, agora)) {
      if (a.mesclado) continue;
      const c = a.compartilhado;
      if (!daConta && !Object.entries(c?.contas ?? {}).some(([k, id]) =>
        id === social && c?.mesclados?.includes(k) && c.barracas?.some(b => b.dono === k))) continue;
      saida.push({ a, criador: r.ficha.personagem.nome, donoId, daConta });
    }
  }
  return saida;
}

export function locaisAcessiveis(ficha: FichaDoMundo, agora: number, host?: Hospedeiro) {
  const locais = acampamentosValidos({ ...ficha }, agora).filter(a => !a.mesclado)
    .map(a => ({ a, criador: ficha.personagem.nome, donoId: ficha.personagem.bolsa.personagemId, daConta: true }));
  const outros = [...host?.acessiveis ?? []];
  const legado = daParty(ficha, agora, host);
  if (legado && host && !outros.some(o => o.a === legado.a)) outros.push({ a: legado.a,
    donoId: host.ficha.personagem.bolsa.personagemId, criador: legado.dono.personagem, daConta: false });
  const todos = [...locais, ...outros];
  const ordem = todos.map(o => o.donoId + '/' + o.a.regiao).sort();
  return todos.map(({ a, criador, donoId, daConta }) => {
    const nomeParty = a.compartilhado?.nomeParty;
    const indice = ordem.indexOf(donoId + '/' + a.regiao);
    const cor = 'hsl(' + String((198 + indice * 137) % 360) + ' 78% 68%)';
    const destino = donoId === ficha.personagem.bolsa.personagemId ? 'acampamento:' + a.regiao : 'barraca:' + donoId + ':' + a.regiao;
    return { a, donoId, daConta, info: { destino, criador, cor, ...(nomeParty && { nomeParty }),
      ...(!daConta && { barraca: true as const, dono: legado?.a === a ? legado.dono : { jogador: criador, personagem: criador } }) } };
  });
}

/** Confere o vínculo nas duas fichas, inclusive depois de revogar uma barraca. */
export function daParty(ficha: FichaDoMundo, agora: number, host?: Hospedeiro) {
  const b = ficha.barraca;
  if (!b || !host || host.ficha.personagem.bolsa.personagemId !== b.dono) return;
  const membro = ficha.personagem.bolsa.personagemId;
  const a = acampamentosValidos({ ...host.ficha }, agora).find(a => !a.mesclado && a.regiao === b.regiao &&
    a.compartilhado?.mesclados?.includes(membro) && a.compartilhado.barracas?.some(x => x.dono === membro) && (!a.compartilhado.acessos || !!a.compartilhado.acessos[membro]));
  if (!a) return;
  return { a, dono: { jogador: host.jogador, personagem: host.ficha.personagem.nome } };
}

/** Os acampamentos do jogador no painel (os mesclados não estão no mapa) e a barraca na party, se houver. */
export function resumoDosAcampamentos(ficha: FichaDoMundo, agora: number, ctx: Regras, host?: Hospedeiro): ResumoDeAcampamento[] {
  return locaisAcessiveis(ficha, agora, host).map(({ a, info }) => ({
    ...(a.compartilhado?.mesclados?.length && { mescla: true }), ...resumoDoAcampamento({ ...a, selos: (a.selos ?? []).map(s => ({ ...s })) }, agora, ctx), ...info,
  }));
}

/** Quantos fragmentos de portal há na mochila. */
export function fragmentosNaMochila(e: Entidade): number {
  return (e.bolsa?.mochila ?? []).reduce((s, m) => s + (m.itemId === FRAGMENTO_DE_PORTAL ? m.qtd : 0), 0);
}

/**
 * A ida a um acampamento: o ponto de chegada (coordenadas da região) ou o motivo da recusa. Não gasta nada. `foraDeDungeon`:
 * quem está numa dungeon sai primeiro (como o Portal temporário).
 */
export function idaAoAcampamento(ficha: FichaDoMundo, e: Entidade, regiao: string, agora: number, foraDeDungeon: boolean, ctx: Regras, host?: Hospedeiro, party = false, destino?: string): { regiao: string; x: number; y: number } | MotivoDoMundo {
  if (!foraDeDungeon) return 'portal_dungeon';
  const alvo = resumoDosAcampamentos(ficha, agora, ctx, host).find((r) => r.regiao === regiao && (destino ? r.destino === destino : !!r.barraca === party));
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
