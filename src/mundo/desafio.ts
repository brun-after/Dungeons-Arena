// 16/12/2026. Contrato público do desafio. Os identificadores são os da sala, nunca os da conta.
import { ehObjeto } from '../core/validar';
import { BALANCE_PADRAO } from '../core/contexto';

export const MODALIDADES = ['abates', 'tempo', 'baus', 'caca', 'duelo', 'times', 'npc', 'acampamento'] as const;
export type Modalidade = typeof MODALIDADES[number];
export type RegrasDesafio =
  | { modo: 'abates'; meta: number }
  | { modo: 'tempo'; segundos: number }
  | { modo: 'baus'; meta: number; total: number }
  | { modo: 'caca'; preset: string }
  | { modo: 'duelo' | 'npc' | 'acampamento' }
  | { modo: 'times'; timeB: string[] };

export type AcaoDesafio =
  | { a: 'desafio'; op: 'convidar'; convidados: string[]; regras: RegrasDesafio }
  | { a: 'desafio'; op: 'aceitar' | 'sair' | 'renovar'; id: number };

export type FimDesafio = 'vitoria' | 'empate' | 'cancelado' | 'distancia' | 'expirou' | 'derrota' | 'regiao' | 'espaco' | 'ocupado';
export type ErroDesafio = 'indisponivel' | 'distancia' | 'longe' | 'ocupado' | 'espaco';
export interface PlacarDesafio {
  id: number;
  regras: RegrasDesafio;
  regiao: string;
  fase: 'convite' | 'jogando' | 'fim';
  membros: { id: string; nome: string; pontos: number; aceitou: boolean; vivo: boolean }[];
  segundos?: number;
  fim?: FimDesafio;
  vencedores: string[];
  defesa?: { hp: number; max: number; movel: boolean; escudoS: number; perto: boolean; onda: number };
  pista?: { dx: number; dy: number };
}

export const pvp = (r: RegrasDesafio) => r.modo === 'duelo' || r.modo === 'times';
export const isolado = (r: RegrasDesafio) => r.modo !== 'abates' && r.modo !== 'tempo';
export const timeDe = (r: RegrasDesafio, id: string, autor: string) =>
  r.modo === 'times' ? (r.timeB.includes(id) ? 'B' : 'A') : r.modo === 'duelo' ? (id === autor ? 'A' : 'B') : '';

const limites = BALANCE_PADRAO.mundo;
const numero = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const lista = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.length < limites.grupo.max &&
  v.every((x: unknown) => typeof x === 'string' && x.length > 0 && x.length <= 64) && new Set(v).size === v.length;

function lerRegras(v: unknown, outros: string[]): RegrasDesafio | null {
  if (!ehObjeto(v)) return null;
  const b = limites.desafios;
  switch (v.modo) {
    case 'abates': return numero(v.meta, 1, b.abatesMax) ? { modo: v.modo, meta: v.meta } : null;
    case 'tempo': return numero(v.segundos, b.tempoMinS, b.tempoMaxS) ? { modo: v.modo, segundos: v.segundos } : null;
    case 'baus': return numero(v.total, 1, b.bausMax) && numero(v.meta, 1, v.total) ? { modo: v.modo, meta: v.meta, total: v.total } : null;
    case 'caca': return typeof v.preset === 'string' && b.caca.includes(v.preset) ? { modo: v.modo, preset: v.preset } : null;
    case 'duelo': return outros.length === 1 ? { modo: v.modo } : null;
    case 'times':
      return lista(v.timeB) && v.timeB.length >= 2 && v.timeB.length * 2 === outros.length + 1 &&
        v.timeB.every(id => outros.includes(id)) ? { modo: v.modo, timeB: v.timeB } : null;
    case 'npc': case 'acampamento': return { modo: v.modo };
    default: return null;
  }
}

export function lerDesafio(v: Record<string, unknown>): AcaoDesafio | null {
  if (v.op === 'convidar' && lista(v.convidados)) {
    const regras = lerRegras(v.regras, v.convidados);
    return regras && { a: 'desafio', op: 'convidar', convidados: v.convidados, regras };
  }
  return (v.op === 'aceitar' || v.op === 'sair' || v.op === 'renovar') && numero(v.id, 1, Number.MAX_SAFE_INTEGER)
    ? { a: 'desafio', op: v.op, id: v.id } : null;
}
