// Marco 61 (12/12/2026, D-223): o modelo em tempo real do Druida pela forma em que ele está: o animal puro
// (`forma:<animal>`, de geometria, sem equipamento), a quimera humanoide (`quimera:<corpo>:<doador>`) e, na Forma
// Primordial, a forma humanoide e gigante (a quimera sem doador, ou com ele, maior). Só lê o estado.

import type { Entidade } from '../../../entities/entidade';
import { chaveDaSkin } from '../classes-vivas';
import { SKIN_MAGICO, SUFIXO_MAGICO } from './cartola';
import { SKIN_ORANGO, SUFIXO_ORANGO } from './orango/skin';
import { chaveDaQuimera } from './quimera';

/** Gigante agora (a Forma Primordial ligada)? */
export const giganteAgora = (e: Entidade, tick: number): boolean => !!e.formaCorpo && (e.giganteAteTick ?? 0) > tick;

/** A chave do modelo da forma (null: humano, o modelo da classe ou da skin). */
export function modeloDaForma(e: Entidade, tick: number): string | null {
  if (e.formaPocao && tick < e.formaPocao.ateTick) return 'forma:' + e.formaPocao.animal;
  const corpo = e.formaCorpo;
  if (!corpo) return null;
  const doador = e.formaDoador ?? null;
  // 26/12/2026 (D-248): o Orango na aura do animal. A Revoada pura é o bando; com doador ou gigante, é o Homem-corvo.
  if (comSkinOrango(e)) return (doador || giganteAgora(e, tick) ? chaveDaQuimera(corpo, doador) : `forma:${corpo}`) + SUFIXO_ORANGO;
  if (corpo === 'revoada') return 'forma:revoada';
  const magico = comSkinMagico(e) ? SUFIXO_MAGICO : '';
  if (doador || giganteAgora(e, tick)) return chaveDaQuimera(corpo, doador) + magico;
  return `forma:${corpo}${magico}`;
}

/** A forma pura (o animal): sem armadura nem arma à mostra (os efeitos ficam). */
export const ehAnimalPuro = (modelo: string): boolean => modelo.startsWith('forma:');

/** A quimera ou o gigante: a armadura fica onde o corpo é humano; a cabeça é a do animal. */
export const ehQuimera = (modelo: string): boolean => modelo.startsWith('quimera:');

/** Veste a skin Orango, ou a Mágico? (também pelo `&skin=` de revisão no servidor de desenvolvimento, como `chaveDaSkin`). */
export const comSkinOrango = (e: Entidade): boolean => chaveDaSkin(e.aparencia?.skin, 'aventureiro') === `skin:${SKIN_ORANGO}`;
export const comSkinMagico = (e: Entidade): boolean => chaveDaSkin(e.aparencia?.skin, 'aventureiro') === `skin:${SKIN_MAGICO}`;
