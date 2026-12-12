// Marco 61 (12/12/2026, D-222): o Aventureiro virou o Druida. A migração 33 › 34 tira do save o que era das feras: o
// companheiro em campo (a invocação `companheiro`), os campos da fera e da caça na entidade, o `pet` da bolsa e o modo
// montado do movimento. As skills de classe antigas viram as formas pela normalização da classe (`classes.json`, campo
// `renomeadas`, em progression/habilidades-classe.ts), que vale também para as fichas que chegam ao servidor. Armas e
// itens da classe antiga ficam (os livros ensinam as formas). Puro e idempotente.

import { ehObjeto, type Objeto } from '../core/validar';

/** Os campos da entidade que eram das feras do Aventureiro (D-165 a D-204). */
const CAMPOS_DA_FERA = ['petAtivo', 'feras', 'cacaMarcada', 'cacaAteTick', 'hpEspelhado', 'descarga'] as const;
/** Os modos do movimento que saíram com as feras (montado e o arremesso do falcão). */
const MODOS_QUE_SAIRAM = new Set(['montado', 'arremesso', 'contencao']);

function semFera(x: unknown): unknown {
  if (!ehObjeto(x)) return x;
  const e: Objeto = Object.fromEntries(Object.entries(x).filter(([campo]) => !(CAMPOS_DA_FERA as readonly string[]).includes(campo)));
  if (ehObjeto(e.bolsa) && 'pet' in e.bolsa) {
    const bolsa: Objeto = { ...e.bolsa };
    delete bolsa.pet;
    e.bolsa = bolsa;
  }
  if (ehObjeto(e.movimentoClasse) && ehObjeto(e.movimentoClasse.modo) && MODOS_QUE_SAIRAM.has(String(e.movimentoClasse.modo.tipo))) {
    const movimento: Objeto = { ...e.movimentoClasse };
    delete movimento.modo;
    e.movimentoClasse = movimento;
  }
  return e;
}

/** O companheiro do Aventureiro (o falcão, o lobo e o urso em campo) e as cópias dele não existem mais. */
function ehCompanheiro(x: unknown): boolean {
  return ehObjeto(x) && ehObjeto(x.invocacao) && (x.invocacao.comportamento === 'companheiro' || x.invocacao.companheiro === true || x.invocacao.copiaDoPet !== undefined);
}

function migrarEstado(v: unknown): unknown {
  if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
  return { ...v, entidades: v.entidades.filter((x) => !ehCompanheiro(x)).map(semFera) };
}

/** A migração 33 › 34 de um save (a fase atual e as visitadas). */
export function migrarSemFeras(r: Objeto): Objeto {
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrarEstado(fase)])) : r.fasesVisitadas;
  return { ...r, estado: migrarEstado(r.estado), fasesVisitadas };
}
