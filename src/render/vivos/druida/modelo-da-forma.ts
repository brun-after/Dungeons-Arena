// Marco 61 (12/12/2026, D-222): o modelo em tempo real do Druida pela forma em que ele está: o animal puro
// (`forma:<animal>`, de geometria, sem equipamento), a quimera humanoide (`quimera:<corpo>:<doador>`) e, na Forma
// Primordial, a forma humanoide e gigante (a quimera sem doador, ou com ele, maior). Só lê o estado.

import type { Entidade } from '../../../entities/entidade';
import { chaveDaQuimera } from './quimera';

/** Gigante agora (a Forma Primordial ligada)? */
export const giganteAgora = (e: Entidade, tick: number): boolean => !!e.formaCorpo && (e.giganteAteTick ?? 0) > tick;

/** A chave do modelo da forma (null: humano, o modelo da classe ou da skin). */
export function modeloDaForma(e: Entidade, tick: number): string | null {
  const corpo = e.formaCorpo;
  if (!corpo) return null;
  const doador = e.formaDoador ?? null;
  if (doador || giganteAgora(e, tick)) return chaveDaQuimera(corpo, doador);
  return `forma:${corpo}`;
}

/** A forma pura (o animal): sem armadura nem arma à mostra (os efeitos ficam). */
export const ehAnimalPuro = (modelo: string): boolean => modelo.startsWith('forma:');

/** A quimera ou o gigante: a armadura fica onde o corpo é humano; a cabeça é a do animal. */
export const ehQuimera = (modelo: string): boolean => modelo.startsWith('quimera:');
