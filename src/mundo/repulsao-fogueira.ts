import type { ContextoSimulacao } from '../core/contexto';
import { monstroDoErmo, type MagiaDaFogueira } from './magias-fogueira';
import { hashTexto } from '../core/rng';
import type { ObjetoNoMundo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { ehDeAcampamento, fogoAceso } from '../world/fogo-aceso';

export const ALCANCE_DA_FOGUEIRA = 15;

export function chanceDeAfastar(nivelAcampamento: number, nivelMonstro: number, magia?: MagiaDaFogueira): number {
  if (magia === 'afastar') return 100;
  if (magia === 'atrair') return 0;
  return Math.max(0, 70 - 5 * Math.max(0, nivelMonstro - nivelAcampamento));
}

export function recuaDaFogueira(e: Entidade, fogo: ObjetoNoMundo, tick: number, ctx?: ContextoSimulacao): boolean {
  if (e.arquetipo === 'boss' || e.controlador !== 'ia' || e.bolsa || e.invocacao || e.criatura?.donoId || !ehDeAcampamento(fogo) || !fogoAceso(fogo, tick)) return false;
  if (Math.hypot(e.px - fogo.x, e.py - fogo.y) > ALCANCE_DA_FOGUEIRA) return false;
  if (ctx && !monstroDoErmo(e, ctx)) return false;
  // A mesma criatura conserva a reação ao encontrar de novo a fogueira.
  const sorte = hashTexto(`${fogo.ref}/${fogo.x}/${fogo.y}/${e.id}/${e.geracao}`) % 10000;
  return sorte / 100 < chanceDeAfastar(fogo.nivelFogueira ?? 1, e.nivel, fogo.magiaFogueira);
}
