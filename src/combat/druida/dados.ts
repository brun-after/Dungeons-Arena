// Marco 61 (12/12/2026, D-223): os dados das formas do Druida (data/druida.json). O Druida (o id técnico continua
// `aventureiro`) se transforma num de sete animais pela skill de classe daquele animal; a segunda ativação desfaz e a
// outra skill, sem desfazer, faz a quimera (o 1º animal é o corpo, o 2º doa uma peça). Aqui ficam os tipos e o leitor;
// as regras, em formas.ts. Puro.

import { Leitor, type Objeto } from '../../core/validar';
import { normalizarEfeitos } from '../normalizar-efeito';
import type { EfeitoCanonico } from '../registro-efeitos';

export const ANIMAIS = ['falcao', 'lobo', 'urso', 'sapo', 'tatu', 'revoada', 'cervo'] as const;
export type Animal = (typeof ANIMAIS)[number];
export const ehAnimal = (v: unknown): v is Animal => typeof v === 'string' && (ANIMAIS as readonly string[]).includes(v);

/** Onde a quimera leva o apetrecho de garras: pela pegada do animal do corpo (só apresentação e o nome do golpe). */
export const PEGADAS = ['boca', 'maos', 'pes', 'lingua', 'carapaca', 'corvos', 'galhada'] as const;
export type Pegada = (typeof PEGADAS)[number];

/** Os três movimentos do Druida (data/movimentos.json); a forma muda a animação e, no máximo, um ajuste. */
export const MOVIMENTOS_DRUIDA = ['disparada', 'salto', 'esquiva'] as const;
export type MovimentoDruida = (typeof MOVIMENTOS_DRUIDA)[number];
export const AJUSTES_DE_MOVIMENTO = [
  'semColisao', 'plana', 'maisRapida', 'bote', 'firme', 'tremor', 'encolhe', 'agua', 'alto', 'bola', 'quica', 'fecha', 'refaz',
  'aliados', 'flores',
] as const;
export type AjusteDeMovimento = (typeof AJUSTES_DE_MOVIMENTO)[number];

export interface AjustesDaForma {
  /** Anda mais rápido (ou mais devagar), em %. */
  velocidadePct: number;
  /** A defesa da ficha, em % (o urso e o tatu aguentam mais). */
  defesaPct: number;
  /** O dano que chega, em % (negativo: menos). */
  danoRecebidoPct: number;
}

/** D-223: um pulso da Forma Primordial: a cada `intervaloMs`, os efeitos em quem está a até `raio` (hostis ou aliados). */
export interface PulsoGigante {
  intervaloMs: number;
  raio: number;
  alvo: 'hostil' | 'aliados';
  efeitos: readonly EfeitoCanonico[];
}

/** D-223: o animal gigante (a ultimate): mais dano, os pulsos em volta e o que cada golpe do básico faz a mais. */
export interface GiganteDoAnimal {
  danoPct: number;
  pulsos: readonly PulsoGigante[];
  aoGolpe: readonly EfeitoCanonico[];
}

/**
 * D-223: o que a forma muda nos três movimentos do Druida (no máximo um ajuste por movimento; `ajuste` dá o nome e a
 * animação). Disparada: bônus a mais, atravessar corpos, efeitos em si ao começar, no que encosta e nos aliados perto.
 * Salto: alcance a mais, passar o desnível alto, virar teleporte, raio e efeitos a mais na queda (e nos aliados).
 * Esquiva: o instante sem dano a mais.
 */
export interface MovimentoDaForma {
  disparada: { ajuste: AjusteDeMovimento | null; viagemPct: number; viagemNaAguaPct: number; atravessa: boolean; emSi: readonly EfeitoCanonico[]; contato: readonly EfeitoCanonico[]; aliados: readonly EfeitoCanonico[] };
  salto: { ajuste: AjusteDeMovimento | null; alcancePct: number; voa: boolean; teleporte: boolean; raioQueda: number; queda: readonly EfeitoCanonico[]; quedaAliados: readonly EfeitoCanonico[] };
  esquiva: { ajuste: AjusteDeMovimento | null; imuneMs: number };
}

export interface DefinicaoAnimal {
  id: Animal;
  /** A skill de classe que transforma neste animal. */
  skill: string;
  /** Os três golpes do básico do animal, alternados (o 1º também é o golpe natural da quimera com este corpo). */
  golpes: readonly [string, string, string];
  /** O golpe da peça que este animal doa à quimera (o 3º golpe dela). */
  peca: string;
  pegada: Pegada;
  /** Voa (o falcão): passa por cima do desnível e da água. */
  voa: boolean;
  /** Nada sem perder a luta (o sapo). */
  nada: boolean;
  ajustes: AjustesDaForma;
  movimento: MovimentoDaForma;
  gigante: GiganteDoAnimal;
}

export interface DadosDruida {
  animais: ReadonlyMap<Animal, DefinicaoAnimal>;
  /** D-223: o tamanho do gigante e quanto mais devagar pulsa o doador da quimera. */
  /** 13/12/2026: o gigante cresce `escalaMin` no nível 1 e chega a `escala` no `nivelEscalaMax`. */
  primordial: { escala: number; escalaMin: number; nivelEscalaMax: number; doadorIntervaloMult: number };
  /** A skill de classe -> o animal dela. */
  porSkill: ReadonlyMap<string, Animal>;
  /** Todos os golpes de forma (para o básico reconhecer). */
  golpes: ReadonlySet<string>;
}

function lerAjustes(l: Leitor, o: Objeto): AjustesDaForma {
  const a = l.objeto(o.ajustes, 'ajustes');
  return {
    velocidadePct: l.numero(a, 'velocidadePct', { min: -50, max: 100 }),
    defesaPct: l.numero(a, 'defesaPct', { min: -50, max: 200 }),
    danoRecebidoPct: l.numero(a, 'danoRecebidoPct', { min: -60, max: 60 }),
  };
}

function lerMovimento(l: Leitor, o: Objeto): MovimentoDaForma {
  const m = l.objeto(o.movimento, 'movimento');
  const bloco = (id: MovimentoDruida) => l.objeto(m[id], `movimento.${id}`);
  const ajuste = (x: Objeto) => (x.ajuste === undefined ? null : l.opcao(x, 'ajuste', AJUSTES_DE_MOVIMENTO));
  const num = (x: Objeto, k: string, max: number) => (x[k] === undefined ? 0 : l.numero(x, k, { min: 0, max }));
  const efeitos = (x: Objeto, k: string) => (x[k] === undefined ? [] : normalizarEfeitos(l.lista(x, k), l));
  const d = bloco('disparada');
  const s = bloco('salto');
  const e = bloco('esquiva');
  return {
    disparada: { ajuste: ajuste(d), viagemPct: num(d, 'viagemPct', 100), viagemNaAguaPct: num(d, 'viagemNaAguaPct', 100), atravessa: d.atravessa === true, emSi: efeitos(d, 'emSi'), contato: efeitos(d, 'contato'), aliados: efeitos(d, 'aliados') },
    salto: { ajuste: ajuste(s), alcancePct: num(s, 'alcancePct', 200), voa: s.voa === true, teleporte: s.teleporte === true, raioQueda: num(s, 'raioQueda', 3), queda: efeitos(s, 'queda'), quedaAliados: efeitos(s, 'quedaAliados') },
    esquiva: { ajuste: ajuste(e), imuneMs: num(e, 'imuneMs', 2000) },
  };
}

function lerGigante(l: Leitor, o: Objeto): GiganteDoAnimal {
  const g = l.objeto(o.gigante, 'gigante');
  return {
    danoPct: l.numero(g, 'danoPct', { min: 0, max: 200 }),
    pulsos: l.lista(g, 'pulsos').map((v, i) => {
      const p = l.objeto(v, `gigante.pulsos[${String(i)}]`);
      return {
        intervaloMs: l.numero(p, 'intervaloMs', { min: 100, max: 10_000 }),
        raio: l.numero(p, 'raio', { min: 0, max: 6, inteiro: true }),
        alvo: l.opcao(p, 'alvo', ['hostil', 'aliados'] as const),
        efeitos: normalizarEfeitos(l.lista(p, 'efeitos'), l),
      };
    }),
    aoGolpe: g.aoGolpe === undefined ? [] : normalizarEfeitos(l.lista(g, 'aoGolpe'), l),
  };
}

export function lerDruida(json: unknown): { druida: DadosDruida; erros: string[] } {
  const l = new Leitor('druida.json');
  const raiz = l.objeto(json, 'raiz');
  const animais = new Map<Animal, DefinicaoAnimal>();
  const porSkill = new Map<string, Animal>();
  const golpes = new Set<string>();
  const lidos = l.objeto(raiz.animais, 'animais');
  for (const id of ANIMAIS) {
    const la = new Leitor(`druida.json: ${id}`);
    const o = la.objeto(lidos[id], id);
    const g = la.listaDeTextos(o, 'golpes');
    if (g.length !== 3) la.erro('golpes: são três');
    const def: DefinicaoAnimal = {
      id,
      skill: la.texto(o, 'skill'),
      golpes: [g[0] ?? '', g[1] ?? '', g[2] ?? ''],
      peca: la.texto(o, 'peca'),
      pegada: la.opcao(o, 'pegada', PEGADAS),
      voa: o.voa === undefined ? false : la.booleano(o, 'voa'),
      nada: o.nada === undefined ? false : la.booleano(o, 'nada'),
      ajustes: lerAjustes(la, o),
      movimento: lerMovimento(la, o),
      gigante: lerGigante(la, o),
    };
    l.erros.push(...la.erros);
    animais.set(id, def);
    if (porSkill.has(def.skill)) l.erro(`a skill "${def.skill}" é de dois animais`);
    porSkill.set(def.skill, id);
    for (const x of [...def.golpes, def.peca]) golpes.add(x);
  }
  for (const k of Object.keys(lidos)) if (!ehAnimal(k)) l.erro(`animal desconhecido "${k}"`);
  const pr = l.objeto(raiz.primordial, 'primordial');
  const primordial = { escala: l.numero(pr, 'escala', { min: 1, max: 4 }), escalaMin: l.numero(pr, 'escalaMin', { min: 1, max: 4 }), nivelEscalaMax: l.numero(pr, 'nivelEscalaMax', { min: 2, max: 200 }), doadorIntervaloMult: l.numero(pr, 'doadorIntervaloMult', { min: 1, max: 5 }) };
  return { druida: { animais, porSkill, golpes, primordial }, erros: l.erros };
}

/** Confere que as skills e os golpes citados existem no catálogo. */
export function conferirDruida(d: DadosDruida, existe: (id: string) => boolean): string[] {
  const erros: string[] = [];
  for (const a of d.animais.values()) {
    for (const id of [a.skill, ...a.golpes, a.peca]) if (!existe(id)) erros.push(`druida.json: ${a.id} cita "${id}", que não existe`);
  }
  return erros;
}
