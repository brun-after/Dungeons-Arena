import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import { idDoInimigo } from '../world/populacao';
// As missões do quadro do Mundo (marco 30, 30/10/2026, D-129). Sempre com combate:
// - caçar N de um preset (numa região ou em qualquer uma);
// - entregar N de um material (os de bicho só caem dos monstros: `reino.materiais`);
// - derrubar o chefe de um covil (com a contribuição mínima do loot);
// - concluir uma masmorra.
// Cada vila oferece, por dia, algumas das missões que a listam (sorteio pela semente da vila e do dia, igual para
// todos). A missão aceita guarda o progresso na ficha; a entregue fica marcada no dia e volta a valer no seguinte.
// A recompensa (ouro, XP e itens) quem dá é a sala. Puro.

import { aleatorio, criarRng, hashTexto } from '../core/rng';
import type { Leitor, Objeto } from '../core/validar';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import type { MotivoDoMundo } from './avisos';
import type { FichaDoMundo, MissaoAtiva } from './ficha-mundo';
import type { Reino } from './reino';

export type AlvoDeMissao =
  | { tipo: 'cacar'; preset: string; regiao: string | null; qtd: number; somenteChefe?: boolean }
  | { tipo: 'entregar'; itemId: string; qtd: number; comprador?: string }
  | { tipo: 'dimensao'; dimensao: string; qtd: number }
  | { tipo: 'covil'; covil: string }
  | { tipo: 'masmorra'; masmorra: string }
  /** Marco 38 (08/11/2026, D-142): levar o protegido (um preset que segue o jogador) até a porta da estrutura. */
  | { tipo: 'escoltar'; protegido: string; estrutura: string };

export interface MissaoDoMundo {
  id: string;
  nome: string;
  texto: string;
  /** As vilas (ids das regiões) cujo quadro oferece a missão. */
  vilas: readonly string[];
  alvo: AlvoDeMissao;
  /** Local indicado no contrato, mesmo quando o objetivo pode ser cumprido em outro lugar. */
  destinoSugerido?: string;
  recompensa: { ouro: number; xp: number; itens: readonly string[] };
  /** Marco 44 (15/11/2026, D-178): a missão que só aparece no quadro à noite (a taverna cheia). */
  hora?: 'noite';
  amostra?: { itemId: string; qtd: number };
  experiencia?: 'fixa' | 'nivel' | 'desempenho';
}

/** O que aconteceu no jogo e pode andar uma missão. */
export type FatoDeMissao =
  | { tipo: 'abate'; preset: string; regiao: string | null; dimensao?: string; chefe?: boolean }
  | { tipo: 'covil'; covil: string }
  | { tipo: 'masmorra'; masmorra: string }
  | { tipo: 'escolta'; missao: string };

const DIA_MS = 86_400_000;

/** O dia (desde a época, em UTC) de uma hora do relógio do servidor. */
export const diaDe = (agoraMs: number): number => Math.floor(agoraMs / DIA_MS);

export function metaDa(m: MissaoDoMundo): number {
  return m.alvo.tipo === 'cacar' || m.alvo.tipo === 'entregar' || m.alvo.tipo === 'dimensao' ? m.alvo.qtd : 1;
}

// Antes de gravar destinoSugerido, estes contratos só guardavam o local na frase da oferta.
// Só recupera referências explícitas e inequívocas, sem escolher um chefe ou uma região ao acaso.
function sugestaoDoContrato(reino: Reino, m: MissaoDoMundo): string | null {
  if (m.destinoSugerido) return m.destinoSugerido;
  if (!m.id.startsWith('contrato_')) return null;
  const destinos = [
    ...reino.regioes.filter(r => m.texto.startsWith(`Siga os rastros em ${r.nome} e derrote `)).map(r => 'regiao:' + r.id),
    ...reino.covis.filter(d => citado(d.nome)).map(d => 'covil:' + d.id),
    ...reino.masmorras.filter(d => citado(d.nome)).map(d => 'masmorra:' + d.id),
  ];
  return destinos.length === 1 ? destinos[0] ?? null : null;

  function citado(nome: string) {
    return m.texto.includes(`visto em ${nome}. Derrote `) || m.texto.includes(`A entrada de ${nome} é um bom lugar`);
  }
}

export function destinoDaMissao(reino: Reino, m: MissaoDoMundo): string | null {
  const a = m.alvo;
  switch (a.tipo) {
    case 'masmorra': return 'masmorra:' + a.masmorra;
    case 'covil': return 'covil:' + a.covil;
    case 'cacar': return a.regiao ? 'regiao:' + a.regiao : sugestaoDoContrato(reino, m);
    case 'dimensao': return sugestaoDoContrato(reino, m);
    case 'escoltar': {
      const porta = reino.regioes.flatMap(r => r.estruturas).find(e => e.id === a.estrutura);
      return porta ? porta.destino.tipo + ':' + porta.destino.id : null;
    }
    case 'entregar': {
      if (!a.comprador) return null;
      const regiao = reino.regioes.find(r => r.id === a.comprador || r.andarilhos?.some(n => 'npc:' + n.id === a.comprador));
      return regiao ? 'regiao:' + regiao.id : null;
    }
  }
}

export function lerMissaoDoMundo(l: Leitor, v: unknown): MissaoDoMundo {
  const o: Objeto = l.objeto(v, 'missao');
  const id = l.texto(o, 'id');
  const a = l.objeto(o.alvo, `${id}.alvo`);
  const tipo = l.opcao(a, 'tipo', ['cacar', 'entregar', 'covil', 'masmorra', 'escoltar', 'dimensao'] as const);
  const qtd = () => l.numero(a, 'qtd', { min: 1, max: 999, inteiro: true });
  const alvo: AlvoDeMissao =
    tipo === 'cacar'
      ? { tipo, ...(a.somenteChefe !== undefined && { somenteChefe: l.booleano(a, 'somenteChefe') }), preset: l.texto(a, 'preset'), regiao: a.regiao === undefined || a.regiao === null ? null : l.texto(a, 'regiao'), qtd: qtd() }
      : tipo === 'entregar'
        ? { tipo, itemId: l.texto(a, 'itemId'), qtd: qtd(), ...(a.comprador !== undefined && { comprador: l.texto(a, 'comprador') }) }
        : tipo === 'dimensao' ? { tipo, dimensao: l.texto(a, 'dimensao'), qtd: qtd() }
        : tipo === 'covil'
          ? { tipo, covil: l.texto(a, 'covil') }
          : tipo === 'escoltar'
            ? { tipo, protegido: l.texto(a, 'protegido'), estrutura: l.texto(a, 'estrutura') }
            : { tipo, masmorra: l.texto(a, 'masmorra') };
  const amostra = o.amostra === undefined ? null : l.objeto(o.amostra, 'amostra');
  const r = l.objeto(o.recompensa, `${id}.recompensa`);
  return {
    id,
    nome: l.texto(o, 'nome'),
    texto: l.texto(o, 'texto'),
    vilas: l.listaDeTextos(o, 'vilas'),
    alvo,
    ...(typeof o.destinoSugerido === 'string' && { destinoSugerido: o.destinoSugerido }),
    ...(amostra && { amostra: { itemId: l.texto(amostra, 'itemId'), qtd: l.numero(amostra, 'qtd', { min: 1, max: 99, inteiro: true }) } }),
    ...(o.experiencia !== undefined && { experiencia: l.opcao(o, 'experiencia', ['fixa', 'nivel', 'desempenho'] as const) }),
    ...(o.hora !== undefined && { hora: l.opcao(o, 'hora', ['noite'] as const) }),
    recompensa: {
      ouro: l.numero(r, 'ouro', { min: 0, max: 1_000_000, inteiro: true }),
      xp: l.numero(r, 'xp', { min: 0, max: 10_000_000, inteiro: true }),
      itens: r.itens === undefined ? [] : l.listaDeTextos(r, 'itens'),
    },
  };
}

/** As ofertas do quadro da vila no dia: um sorteio estável entre as missões que listam a vila. */
export function ofertasDoQuadro(missoes: readonly MissaoDoMundo[], vila: string, dia: number, quantas: number, noturnas = 0): string[] {
  const doDia = sortearDoDia(missoes.filter((m) => !m.id.startsWith('expedicao_') && m.vilas.includes(vila) && !m.hora).map((m) => m.id), `quadro:${vila}:${String(dia)}`).slice(0, quantas);
  // Marco 44 (15/11/2026, D-178): à noite (`noturnas` > 0), o quadro ganha as missões que só existem à noite.
  if (noturnas <= 0) return doDia;
  return [...doDia, ...sortearDoDia(missoes.filter((m) => !m.id.startsWith('expedicao_') && m.vilas.includes(vila) && m.hora === 'noite').map((m) => m.id), `noite:${vila}:${String(dia)}`).slice(0, noturnas)];
}

function sortearDoDia(candidatas: string[], semente: string): string[] {
  const rng = criarRng(hashTexto(semente));
  // Fisher-Yates com o RNG do dia.
  for (let i = candidatas.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio(rng) * (i + 1));
    const t = candidatas[i] ?? '';
    candidatas[i] = candidatas[j] ?? '';
    candidatas[j] = t;
  }
  return candidatas;
}

/** As missões entregues no dia (para o quadro mostrar "feita hoje"). */
export function feitasNoDia(ficha: FichaDoMundo, dia: number): string[] {
  return Object.entries(ficha.missoes.feitas)
    .filter(([, d]) => d === dia)
    .map(([id]) => id);
}

/** Aceita uma oferta do quadro (null = aceitou; senão, o motivo). */
export function aceitarMissao(ficha: FichaDoMundo, ofertas: readonly string[], id: string, dia: number, ativasMax: number): MotivoDoMundo | null {
  if (!ofertas.includes(id) || ficha.missoes.ativas.some((a) => a.id === id)) return 'missao_invalida';
  if (ficha.missoes.feitas[id] === dia) return 'missao_feita_hoje';
  if (ficha.missoes.ativas.length >= ativasMax) return 'missoes_cheias';
  ficha.missoes.ativas.push({ id, progresso: 0, dia });
  return null;
}

export function abandonarMissao(ficha: FichaDoMundo, id: string): MotivoDoMundo | null {
  const i = ficha.missoes.ativas.findIndex((a) => a.id === id);
  if (i < 0) return 'missao_invalida';
  ficha.missoes.ativas.splice(i, 1);
  return null;
}

function anda(m: MissaoDoMundo, fato: FatoDeMissao): boolean {
  const a = m.alvo;
  if (fato.tipo === 'abate' && a.tipo === 'dimensao') return a.dimensao === fato.dimensao;
  if (fato.tipo === 'abate') return a.tipo === 'cacar' && a.preset === fato.preset && (!a.somenteChefe || fato.chefe === true) && (a.regiao === null || a.regiao === fato.regiao);
  if (fato.tipo === 'covil') return a.tipo === 'covil' && a.covil === fato.covil;
  if (fato.tipo === 'escolta') return a.tipo === 'escoltar' && m.id === fato.missao;
  return a.tipo === 'masmorra' && a.masmorra === fato.masmorra;
}

/** Anda as missões aceitas com o fato; devolve as que mudaram (para o aviso). */
export function progredirMissoes(ficha: FichaDoMundo, missoes: ReadonlyMap<string, MissaoDoMundo>, fato: FatoDeMissao): { ativa: MissaoAtiva; meta: number }[] {
  const mudaram: { ativa: MissaoAtiva; meta: number }[] = [];
  for (const ativa of ficha.missoes.ativas) {
    const m = ativa.contrato ?? missoes.get(ativa.id);
    if (!m || !anda(m, fato)) continue;
    const meta = metaDa(m);
    if (ativa.progresso >= meta) continue;
    ativa.progresso++;
    mudaram.push({ ativa, meta });
  }
  return mudaram;
}

const quantidadeNa = (mochila: readonly ItemNaMochila[], itemId: string): number => mochila.filter((i) => i.itemId === itemId).reduce((s, i) => s + i.qtd, 0);

/**
 * Entrega a missão no quadro: a de material gasta os itens da mochila; as outras precisam do progresso completo.
 * Devolve a missão (a sala dá a recompensa) ou o motivo da recusa.
 */
export function entregarMissao(ficha: FichaDoMundo, missoes: ReadonlyMap<string, MissaoDoMundo>, mochila: ItemNaMochila[], id: string, dia: number, comprador?: string | null, agora = 0): MissaoDoMundo | MotivoDoMundo {
  const i = ficha.missoes.ativas.findIndex((a) => a.id === id);
  const ativa = ficha.missoes.ativas[i];
  const m = ativa?.contrato ?? missoes.get(id);
  if (!ativa || !m) return 'missao_invalida';
  const a = m.alvo;
  if (a.tipo === 'entregar' && a.comprador && comprador !== a.comprador) return 'longe';
  if (a.tipo !== 'entregar' && ativa.progresso < metaDa(m)) return 'missao_incompleta';
  const custos = new Map<string, number>();
  if (m.amostra) custos.set(m.amostra.itemId, m.amostra.qtd);
  if (a.tipo === 'entregar') custos.set(a.itemId, (custos.get(a.itemId) ?? 0) + a.qtd);
  for (const [id, qtd] of custos) if (quantidadeNa(mochila, id) < qtd) return 'missao_incompleta';
  for (const [itemId, qtd] of custos) {
    let resta = qtd;
    for (const x of mochila) {
      if (x.itemId !== itemId || resta === 0) continue;
      const tira = Math.min(resta, x.qtd);
      x.qtd -= tira;
      resta -= tira;
    }
    for (let k = mochila.length - 1; k >= 0; k--) if ((mochila[k]?.qtd ?? 0) <= 0) mochila.splice(k, 1);
  }
  ficha.missoes.ativas.splice(i, 1);
  ficha.missoes.feitas[id] = dia;
  if (m.experiencia === 'desempenho') {
    const duracao = Math.max(0, (ativa.concluidaEm ?? agora) - (ativa.inicio ?? agora));
    const bonus = Math.max(0, 1 - duracao / 1_800_000) / (1 + (ativa.quedas ?? 0));
    return { ...m, recompensa: { ...m.recompensa, xp: Math.round(m.recompensa.xp * (1 + bonus)) } };
  }
  return m;
}

/** Confere os ids das missões contra o reino e o catálogo. */
export function conferirMissoes(
  missoes: readonly MissaoDoMundo[],
  existe: { preset: (id: string) => boolean; item: (id: string) => boolean; regiao: (id: string) => boolean; vila: (id: string) => boolean; covil: (id: string) => boolean; masmorra: (id: string) => boolean; estrutura: (id: string) => boolean; protegido: (id: string) => boolean },
): string[] {
  const erros: string[] = [];
  const ids = new Set<string>();
  for (const m of missoes) {
    if (ids.has(m.id)) erros.push(`missão repetida "${m.id}"`);
    ids.add(m.id);
    if (m.vilas.length === 0) erros.push(`missão ${m.id}: sem vila`);
    for (const v of m.vilas) if (!existe.vila(v)) erros.push(`missão ${m.id}: vila desconhecida "${v}"`);
    for (const it of m.recompensa.itens) if (!existe.item(it)) erros.push(`missão ${m.id}: item desconhecido "${it}"`);
    const a = m.alvo;
    if (a.tipo === 'cacar' && !existe.preset(a.preset)) erros.push(`missão ${m.id}: preset desconhecido "${a.preset}"`);
    if (a.tipo === 'cacar' && a.regiao !== null && !existe.regiao(a.regiao)) erros.push(`missão ${m.id}: região desconhecida "${a.regiao}"`);
    if (a.tipo === 'entregar' && !existe.item(a.itemId)) erros.push(`missão ${m.id}: item desconhecido "${a.itemId}"`);
    if (a.tipo === 'covil' && !existe.covil(a.covil)) erros.push(`missão ${m.id}: covil desconhecido "${a.covil}"`);
    if (a.tipo === 'masmorra' && !existe.masmorra(a.masmorra)) erros.push(`missão ${m.id}: masmorra desconhecida "${a.masmorra}"`);
    if (a.tipo === 'escoltar' && !existe.protegido(a.protegido)) erros.push(`missão ${m.id}: protegido desconhecido "${a.protegido}"`);
    if (a.tipo === 'escoltar' && !existe.estrutura(a.estrutura)) erros.push(`missão ${m.id}: estrutura desconhecida "${a.estrutura}"`);
  }
  return erros;
}

export function abateDeMissao(estado: EstadoJogo, ctx: ContextoSimulacao, id: string, porId: string | null, presetDoAbate: string | undefined, regiaoDe: (e: Entidade) => string | null) {
  const e = buscarEntidade(estado, id);
  const preset = presetDoAbate ?? (e && !e.bolsa && !e.invocacao && e.equipe === 'inimigos' ? e.preset : estado.respawns.find((r) => r.id === id)?.preset);
  const matador = porId ? buscarEntidade(estado, porId) : undefined;
  const dono = matador?.invocacao ? buscarEntidade(estado, matador.invocacao.donoId) : matador;
  if (!preset || !dono?.bolsa) return null;
  const dimensao = ctx.conteudo.presets.get(preset)?.dimensao;
  const indice = ctx.fase.portaSaida?.bossIndice;
  const chefe = indice !== undefined && id === idDoInimigo(indice) || ctx.conteudo.presets.get(preset)?.arquetipo === 'boss';
  const fato: FatoDeMissao = { tipo: 'abate', preset, chefe, ...(dimensao && { dimensao }), regiao: regiaoDe(dono) };
  return { fato, dono };
}
