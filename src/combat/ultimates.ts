// Marco 24 (24/10/2026, D-094): as ultimates, liberadas pelo medidor de carga (carga-ultimate.ts). As definições são
// habilidades comuns (data/ultimates.json, etiqueta `ultimate`); as etapas (`<id>_N`) são internas, lançadas por fases.
// Marco 59 (05/12/2026, D-214): no lugar das 21 famílias por papel (marco 40), cada classe tem a sua ultimate para cada
// par das skills dela (sem ordem): 15 por classe, 21 no Aventureiro. Cada uma nasce de um círculo de conjuração (no chão
// ou em pé), dura ao menos `balance.ultimate.duracaoMinMs` e lê o estilo de quem usa pelas `leituras` da definição;
// o nível dá o rank (`balance.ultimate.nivelPorRank`), e os `marcos` de cada rank aumentam o tamanho e as etapas.

import { Leitor } from '../core/validar';
import { lerHabilidades, type DefinicaoHabilidade } from './habilidades';

/** Onde o círculo de conjuração nasce e em que plano (o chão ou de pé, como um portal). */
export const PLANOS_CIRCULO = ['chao', 'vertical'] as const;
export type PlanoCirculo = (typeof PLANOS_CIRCULO)[number];
export const LUGARES_CIRCULO = ['conjurador', 'mira', 'frente', 'alto'] as const;
export type LugarCirculo = (typeof LUGARES_CIRCULO)[number];

export interface CirculoUltimate {
  plano: PlanoCirculo;
  onde: LugarCirculo;
}

export interface Ultimate {
  id: string;
  classe: string;
  /**
   * As duas skills de classe do par, na ordem do catálogo (a barra pode ter as duas em qualquer ordem). Marco 61
   * (12/12/2026, D-222): null na ultimate única da classe (a Forma Primordial do Druida), que vale com qualquer par.
   */
  par: readonly [string, string] | null;
  nome: string;
  /** O que a ultimate faz, na língua do jogo. */
  texto: string;
  circulo: CirculoUltimate;
}

/**
 * O que toda ultimate de uma classe faz além da própria (marco 59, 06/12/2026, D-214): no Alquimista (D-215), ela
 * libera os círculos dele duas vezes e abre o Círculo Maior por `maiorMs` (`combat/circulos`).
 */
export interface RegraDaClasse {
  circulos?: { maiorMs: number };
}

export interface UltimatesLidas {
  ultimates: Map<string, Ultimate>;
  /** A regra de cada classe (`classes` do ultimates.json). */
  classes: Map<string, RegraDaClasse>;
  definicoes: Map<string, DefinicaoHabilidade>;
  erros: string[];
}

/** A chave do par: as duas skills em ordem alfabética, juntas por `+`. */
export function chaveDoPar(a: string, b: string): string {
  return a <= b ? `${a}+${b}` : `${b}+${a}`;
}

export function lerUltimates(json: unknown): UltimatesLidas {
  const l = new Leitor('ultimates.json');
  const raiz = l.objeto(json, 'raiz');
  const ultimates = new Map<string, Ultimate>();
  const porPar = new Set<string>();
  for (const bruto of l.lista(raiz, 'ultimates')) {
    const o = l.objeto(bruto, 'ultimate');
    const id = l.texto(o, 'id');
    const classe = l.texto(o, 'classe');
    const c0 = l.objeto(o.circulo, `${id}.circulo`);
    if (o.unica === true) {
      if (ultimates.has(id)) l.erro(`ultimate "${id}" repetida`);
      const circulo: CirculoUltimate = { plano: l.opcao(c0, 'plano', PLANOS_CIRCULO), onde: l.opcao(c0, 'onde', LUGARES_CIRCULO) };
      ultimates.set(id, { id, classe, par: null, nome: l.texto(o, 'nome'), texto: l.texto(o, 'texto'), circulo });
      continue;
    }
    const [a, b] = l.listaDeTextos(o, 'par');
    if (!a || !b || a === b) {
      l.erro(`${id}: "par" precisa de duas skills diferentes`);
      continue;
    }
    const chave = `${classe}:${chaveDoPar(a, b)}`;
    if (porPar.has(chave)) l.erro(`${id}: o par ${chave} já tem ultimate`);
    porPar.add(chave);
    if (ultimates.has(id)) l.erro(`ultimate "${id}" repetida`);
    const circulo: CirculoUltimate = { plano: l.opcao(c0, 'plano', PLANOS_CIRCULO), onde: l.opcao(c0, 'onde', LUGARES_CIRCULO) };
    ultimates.set(id, { id, classe, par: [a, b], nome: l.texto(o, 'nome'), texto: l.texto(o, 'texto'), circulo });
  }
  const classes = new Map<string, RegraDaClasse>();
  const brutoC = raiz.classes === undefined ? {} : l.objeto(raiz.classes, 'classes');
  for (const [classe, v] of Object.entries(brutoC)) {
    const o = l.objeto(v, `classes.${classe}`);
    const circulos = o.circulos === undefined ? undefined : { maiorMs: l.numero(l.objeto(o.circulos, 'circulos'), 'maiorMs', { min: 0, max: 20_000 }) };
    classes.set(classe, { ...(circulos && { circulos }) });
  }
  const h = lerHabilidades({ versao: raiz.versao, habilidades: raiz.habilidades });
  for (const u of ultimates.values()) {
    const def = h.definicoes.get(u.id);
    if (!def) l.erro(`${u.id}: sem definição em "habilidades"`);
    else if (!def.base.tags.includes('ultimate')) l.erro(`${u.id}: a definição precisa da etiqueta "ultimate"`);
  }
  return { ultimates, classes, definicoes: h.definicoes, erros: [...l.erros, ...h.erros.map((e) => `ultimates.json: ${e}`)] };
}

/** A ultimate de `classe` para o par de skills (em qualquer ordem); null se o par não tem uma. */
export function ultimateDoPar(ultimates: ReadonlyMap<string, Ultimate>, classe: string, a: string, b: string): Ultimate | null {
  const chave = chaveDoPar(a, b);
  for (const u of ultimates.values()) if (u.classe === classe && u.par && chaveDoPar(u.par[0], u.par[1]) === chave) return u;
  return unicaDaClasse(ultimates, classe);
}

/** D-222: a ultimate única da classe (sem par), se ela tem uma. */
export function unicaDaClasse(ultimates: ReadonlyMap<string, Ultimate>, classe: string): Ultimate | null {
  for (const u of ultimates.values()) if (u.classe === classe && !u.par) return u;
  return null;
}

/** O id da ultimate de uma etapa (`<ultimate>_N`), ou o próprio id. */
export function ultimateDaEtapa(ultimates: ReadonlyMap<string, Ultimate>, id: string): string {
  if (ultimates.has(id)) return id;
  const m = /^(.+)_\d+$/.exec(id);
  return m?.[1] && ultimates.has(m[1]) ? m[1] : id;
}

/** Marco 59 (D-214): o rank da ultimate pelo nível de quem usa (o maior cujo nível mínimo foi alcançado). */
export function rankDaUltimate(nivelPorRank: readonly number[], nivel: number): number {
  let rank = 1;
  nivelPorRank.forEach((minimo, i) => {
    if (nivel >= minimo) rank = i + 1;
  });
  return rank;
}

/**
 * Marco 59 (D-214): quanto a ultimate dura, da conjuração à última etapa (ms): a conjuração mais a etapa que sai mais
 * tarde. As etapas saem todas da ultimate principal (uma etapa não agenda outra).
 */
export function duracaoDaUltimate(def: DefinicaoHabilidade): number {
  const etapas = def.base.efeitos.filter((e) => e.tipo === 'fase').map((e) => e.duracaoMs);
  return def.base.conjuracaoMs + Math.max(0, ...etapas);
}
