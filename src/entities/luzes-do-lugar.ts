// Onde estão os fogos e as Candelinhas do estado (27/12/2026, D-257). Quem pergunta "está iluminado?" pergunta por muita
// gente no mesmo tique (a IA, por alvo; a tela, por inimigo), e cada pergunta varria todos os objetos e todas as entidades.
// Aqui fica guardado só quem pode iluminar, por lista e por tique; se está aceso e a que distância, quem pergunta confere na
// hora, então a resposta é a mesma. Puro: é só memória do cálculo.

import type { Celula } from '../core/comandos';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { chebyshev } from '../combat/geometria';
import { fogoAceso } from '../world/fogo-aceso';
import type { Entidade } from './entidade';

interface Guardada<T> {
  tick: number;
  tamanho: number;
  quem: readonly T[];
}

const FOGOS = new WeakMap<readonly ObjetoNoMundo[], Guardada<ObjetoNoMundo>>();
const FOGUEIRAS = new WeakMap<readonly ObjetoNoMundo[], Guardada<ObjetoNoMundo>>();
const CHEFES = new WeakMap<readonly Entidade[], Guardada<Entidade>>();
export const chefesDe = (estado: EstadoJogo): readonly Entidade[] =>
  guardar(CHEFES, estado.entidades, estado.tick, e => e.arquetipo === 'boss');

const PORTADORES = new WeakMap<readonly Entidade[], Guardada<Entidade>>();
export const portadores = (estado: EstadoJogo): readonly Entidade[] =>
  guardar(PORTADORES, estado.entidades, estado.tick, e => e.controlador !== 'ia' && !e.morto);

const CANDELINHAS = new WeakMap<readonly Entidade[], Guardada<Entidade>>();

function guardar<T extends object>(memoria: WeakMap<readonly T[], Guardada<T>>, lista: readonly T[], tick: number, serve: (x: T) => boolean): readonly T[] {
  const g = memoria.get(lista);
  if (g && g.tick === tick && g.tamanho === lista.length) return g.quem;
  const quem = lista.filter(serve);
  memoria.set(lista, { tick, tamanho: lista.length, quem });
  return quem;
}

/** Os postes e as fogueiras, acesos ou não (quem chama confere com `fogoAceso`). */
export const fogosDe = (estado: EstadoJogo): readonly ObjetoNoMundo[] =>
  guardar(FOGOS, estado.objetos, estado.tick, (o) => o.tipo === 'poste_tocha' || o.tipo === 'fogueira');

/**
 * 28/12/2026 (D-258): só as fogueiras, que são poucas entre centenas de postes (a magia é só delas). A magia muda no meio
 * do tique, então quem pergunta a confere na hora.
 */
export const fogueirasDe = (estado: EstadoJogo): readonly ObjetoNoMundo[] =>
  guardar(FOGUEIRAS, estado.objetos, estado.tick, (o) => o.tipo === 'fogueira');

/** O lado (células) do quadrado do índice dos fogos. */
const LADO = 16;
const POR_LUGAR = new WeakMap<readonly ObjetoNoMundo[], Map<number, ObjetoNoMundo[]>>();
const chaveDoLugar = (qx: number, qy: number): number => (qy + 4096) * 16_384 + qx + 4096;

/** Há fogo aceso a até `raio` células do ponto? Uma região tem centenas de postes: só se olham os quadrados em volta. */
export function haFogoPerto(estado: EstadoJogo, ponto: Celula, raio: number): boolean {
  const fogos = fogosDe(estado);
  let lugares = POR_LUGAR.get(fogos);
  if (!lugares) {
    POR_LUGAR.set(fogos, (lugares = new Map<number, ObjetoNoMundo[]>()));
    for (const o of fogos) {
      const k = chaveDoLugar(Math.floor(o.x / LADO), Math.floor(o.y / LADO)), aqui = lugares.get(k);
      if (aqui) aqui.push(o);
      else lugares.set(k, [o]);
    }
  }
  const x1 = Math.floor((ponto.x + raio) / LADO), y1 = Math.floor((ponto.y + raio) / LADO);
  for (let qy = Math.floor((ponto.y - raio) / LADO); qy <= y1; qy++) {
    for (let qx = Math.floor((ponto.x - raio) / LADO); qx <= x1; qx++) {
      for (const o of lugares.get(chaveDoLugar(qx, qy)) ?? []) if (chebyshev(o, ponto) <= raio && fogoAceso(o, estado.tick)) return true;
    }
  }
  return false;
}

/** As Candelinhas, que deixam a trilha de luz (vivas ou não). */
export const candelinhasDe = (estado: EstadoJogo): readonly Entidade[] =>
  guardar(CANDELINHAS, estado.entidades, estado.tick, (e) => e.preset === 'candelinha');
