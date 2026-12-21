// Os eventos de mundo por região (marco 30, 30/10/2026, D-129): a lua sangrenta (mais loot dos monstros) e o
// mercador errante (uma loja que aparece na região por um tempo). O sorteio é por janela de tempo, pela semente da
// região e da janela: igual em todos os canais e em todo processo, sem estado guardado. Dentro da janela, o evento
// começa num deslocamento sorteado (as regiões não viram todas juntas) e dura `duracaoMin`. Puro.

import balance from '../data/balance.json';
import { hashTexto } from '../core/rng';
import type { Perigo } from './reino';

export type EventoDaRegiao = 'lua_sangrenta' | 'mercador_errante';

export interface RegrasDeEventos {
  janelaMin: number;
  duracaoMin: number;
  chancePct: number;
  /** O loot dos monstros na lua sangrenta (% do normal). */
  luaLootPct: number;
  /** Os perigos onde a lua sangrenta pode cair (a vila segura não tem). */
  perigosComLua: readonly string[];
}

export interface EventoAtivo {
  evento: EventoDaRegiao;
  /** Posição local da loja confirmada pela sala. */
  mercador?: { x: number; y: number };
  /** Hora (ms) em que o evento acaba. */
  fim: number;
}

/** O evento da região agora, ou null. */
export function eventoDaRegiao(regiaoId: string, perigo: Perigo, agoraMs: number, r: RegrasDeEventos): EventoAtivo | null {
  const janelaMs = r.janelaMin * 60_000;
  const janela = Math.floor(agoraMs / janelaMs);
  const semente = hashTexto(`${regiaoId}/${String(janela)}`);
  const evento = r.perigosComLua.includes(perigo) && Math.floor(semente/100)%6 === 0 ? 'lua_sangrenta' : 'mercador_errante';
  const { dia,noite } = balance.mundo.ciclo.minutos;
  const minutos = evento === 'mercador_errante' ? (semente%2 ? dia : noite) : r.duracaoMin;
  const duracaoMs = Math.min(minutos * 60_000, janelaMs);
  if (janelaMs <= 0 || duracaoMs <= 0) return null;
  if (semente % 100 >= r.chancePct) return null;
  const folga = janelaMs - duracaoMs;
  const inicio = janela * janelaMs + (folga > 0 ? hashTexto(`${regiaoId}/${String(janela)}/inicio`) % folga : 0);
  if (agoraMs < inicio || agoraMs >= inicio + duracaoMs) return null;
  return { evento, fim: inicio + duracaoMs };
}
