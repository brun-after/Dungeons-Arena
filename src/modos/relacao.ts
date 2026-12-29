// Hostilidade é por equipe, nunca por tipo (§2.5). Uma única função decide; mira, auto-alvo,
// IA, colisão configurável, efeitos, dano em área e XP passam por ela. Critério de aceite 7.

import { pvpEm } from './regras-por-zona';
import type { EntidadeId } from '../core/comandos';
import { buscarEntidade, DONO_FASE, type EstadoJogo } from '../core/estado';
import type { ArvoreViva } from '../entities/arvore';
import type { TipoControlador } from '../entities/entidade';
import type { ModoDeJogo } from './modo';

export type Relacao = 'proprio' | 'aliado' | 'neutro' | 'hostil';

/** O mínimo que a relação precisa saber de cada lado. */
export interface Lado {
  id: EntidadeId;
  equipe: string;
  controlador?: TipoControlador;
  arvore?: ArvoreViva;
  /** Vínculo com o invocador, independente do fogo amigo da região. */
  invocacao?: { donoId: EntidadeId } | null;
  /** Marco 30 (D-129): o grupo do Mundo; quem é do mesmo grupo nunca se fere, nem com fogo amigo. */
  grupo?: string | null;
  /** O ataque continua após a saída do dono, mas já não há como conferir a party dele. */
  semDono?: boolean;
  expedicaoSino?: string;
  /** Marco 54 (D-207): onde está (no Mundo contínuo, o PvP é da zona dos dois). */
  x?: number;
  y?: number;
  /** Marco 49 (D-195): os estados ativos (o enfeitiçado vira a relação). */
  efeitos?: readonly { tipo: string }[];
}

/** O dano fica definido no lançamento. Grupo, invocador e zona são os da hora do impacto. */
export function ladoDoDono(estado: EstadoJogo, ataque: { donoId: EntidadeId; equipeDono: string }): Lado {
  const dono = ataque.donoId === DONO_FASE ? undefined : buscarEntidade(estado, ataque.donoId);
  return dono ?? { id: ataque.donoId, equipe: ataque.equipeDono, semDono: true };
}

export function mesmoGrupo(a: Lado, b: Lado): boolean {
  return !!a.grupo && a.grupo === b.grupo;
}

/** Marco 49 (21/11/2026, D-195): a mente tomada pelo psíquico. */
const enfeiticado = (l: Lado): boolean => !!l.efeitos?.some((f) => f.tipo === 'enfeiticado');

/** 20/12/2026. A resposta de cada árvore limita tanto a perseguição quanto os atingidos pelo cone. */
function reacaoDaArvore(a: ArvoreViva, outro: Lado): Relacao {
  if (a.modo !== 'perseguindo') return 'neutro';
  switch (a.tipo) {
    case 'raivosa': return 'hostil';
    case 'cacadora': return outro.controlador && outro.controlador !== 'ia' ? 'hostil' : 'neutro';
    case 'pacifica': return outro.id === a.alvoId ? 'hostil' : 'neutro';
    case 'fujona': return 'neutro';
  }
}

/**
 * - `todos_hostis` (Livre): todos contra todos, exceto o próprio jogador e seus subordinados, que
 *   compartilham a equipe dele; cada jogador entra com a própria equipe (D-028).
 * - `por_equipe` (Equipes, campanha): mesma equipe é aliado.
 * - `todos_aliados` (Horda): ninguém é hostil.
 */
export function relacao(a: Lado, b: Lado, modo: Pick<ModoDeJogo, 'politicaRelacao'>): Relacao {
  if (a.id === b.id) return 'proprio';
  if ((a.id.startsWith('sino-') || b.id.startsWith('sino-')) && a.expedicaoSino!==b.expedicaoSino) return 'neutro';
  if (a.arvore && !a.invocacao) return reacaoDaArvore(a.arvore, b);
  if (b.arvore && !b.invocacao) return reacaoDaArvore(b.arvore, a);
  const r = relacaoDaEquipe(a, b, modo);
  // Marco 49 (D-195): o enfeitiçado (só um dos lados) vira contra os seus e deixa de ver os de fora como inimigos.
  if (enfeiticado(a) !== enfeiticado(b)) return r === 'aliado' ? 'hostil' : 'neutro';
  return r;
}

function relacaoDaEquipe(a: Lado, b: Lado, modo: Pick<ModoDeJogo, 'politicaRelacao'>): Relacao {
  switch (modo.politicaRelacao) {
    case 'todos_aliados':
      return 'aliado';
    case 'todos_hostis':
    case 'por_equipe':
      return a.equipe === b.equipe ? 'aliado' : 'hostil';
  }
}

/** Pode causar dano em `b`? Fogo amigo é parâmetro do modo (§2.5). */
export function podeFerir(a: Lado, b: Lado, modo: Pick<ModoDeJogo, 'politicaRelacao' | 'fogoAmigo' | 'zonas'>): boolean {
  // Correção de 02/11/2026: PvP não torna o dono e seu próprio exército alvos entre si.
  const donoA = a.invocacao?.donoId;
  const donoB = b.invocacao?.donoId;
  if (donoA === b.id || donoB === a.id || (donoA !== undefined && donoA === donoB)) return false;
  if (mesmoGrupo(a, b)) return false;
  const r = relacao(a, b, modo);
  // Marco 54 (26/11/2026, D-207): no Mundo contínuo, o fogo amigo só vale com os dois numa zona de PvP.
  return r === 'hostil' || (r === 'aliado' && !a.semDono && pvpEm(modo, a) && pvpEm(modo, b));
}

/** A mira explícita, o projétil ou a área podem pegar o tronco sem que a IA e o auto-alvo o detectem. */
export function podeAtingir(a: Lado, b: Lado, modo: Parameters<typeof podeFerir>[2]): boolean {
  return (!!b.arvore && !b.invocacao && !b.arvore.plantada && !a.arvore && a.id !== b.id) || podeFerir(a, b, modo);
}

/** Marco 14: pode ajudar `b` (curar, proteger, fortalecer)? O próprio e os aliados, pela relação do modo. */
export function podeAjudar(a: Lado, b: Lado, modo: Pick<ModoDeJogo, 'politicaRelacao'>): boolean {
  const r = relacao(a, b, modo);
  return r === 'proprio' || r === 'aliado';
}
