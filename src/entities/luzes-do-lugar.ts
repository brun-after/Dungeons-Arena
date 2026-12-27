// Onde estão os fogos e as Candelinhas do estado (27/12/2026, D-257). Quem pergunta "está iluminado?" pergunta por muita
// gente no mesmo tique (a IA, por alvo; a tela, por inimigo), e cada pergunta varria todos os objetos e todas as entidades.
// Aqui fica guardado só quem pode iluminar, por lista e por tique; se está aceso e a que distância, quem pergunta confere na
// hora, então a resposta é a mesma. Puro: é só memória do cálculo.

import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { Entidade } from './entidade';

interface Guardada<T> {
  tick: number;
  tamanho: number;
  quem: readonly T[];
}

const FOGOS = new WeakMap<readonly ObjetoNoMundo[], Guardada<ObjetoNoMundo>>();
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

/** As Candelinhas, que deixam a trilha de luz (vivas ou não). */
export const candelinhasDe = (estado: EstadoJogo): readonly Entidade[] =>
  guardar(CANDELINHAS, estado.entidades, estado.tick, (e) => e.preset === 'candelinha');
