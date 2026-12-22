// Marco 50 (21/11/2026, D-196): a receita de uma fusão aberta. A fusão não guarda nada na ficha além do id: o id É a
// receita (como o `g_` das skills geradas), e qualquer lado (cliente, servidor, certificado) refaz a definição dele.
//   f__<parte1>__<parte2>[__<parte3>][__rr_<el>_<el>][__mm_<material>]
// As partes são sempre skills de base (a fusão de fusão é achatada: (A+B)+C vira A+B+C), na ordem núcleo, forma e eco.
// 22/12/2026: até três segmentos __mm_, inclusive repetidos. Zero ou um mantêm o id antigo.
// Marco 52 (21/11/2026, D-198): a raridade da fusão fecha o id, `__g2` ou `__g1` (o 2º e o 1º nível); sem ela, a fusão
// é do 3º nível, o comum (as fusões de antes continuam valendo). Puro.

import { ehElemento, type Elemento } from '../elementos';

export const PREFIXO_FUSAO = 'f__';
const SEP = '__';
const RUNAS = 'rr_';
const MATERIAL = 'mm_';
export const MAX_MATERIAIS_FUSAO = 3;
const RARIDADE = /^g([12])$/;

/** O nível de raridade da fusão: 3 é o comum, 1 o mais raro. */
export type RaridadeFusao = 1 | 2 | 3;
export const RARIDADES_FUSAO: readonly RaridadeFusao[] = [3, 2, 1];

export interface Receita {
  /** 1 a 3 skills de base, na ordem: núcleo, forma e eco. */
  partes: readonly string[];
  runas: readonly Elemento[];
  /** Primeiro material, para receitas gravadas antes da bancada com três encaixes. */
  material: string | null;
  materiais?: readonly string[];
  /** Ausente = 3º nível. */
  raridade?: RaridadeFusao;
}

export const ehFusao = (id: string): boolean => id.startsWith(PREFIXO_FUSAO);

/** Quando presente, a lista completa prevalece sobre o campo antigo, inclusive se vazia. */
export function materiaisDaReceita(r: Pick<Receita, 'material' | 'materiais'>): readonly string[] {
  return r.materiais ?? (r.material === null ? [] : [r.material]);
}

/** A parte cabe numa receita? (id de skill sem os separadores da receita) */
const parteValida = (id: string): boolean => /^[a-z0-9_]+$/.test(id) && !id.includes(SEP) && !id.startsWith('_') && !id.endsWith('_') && !id.startsWith(RUNAS) && !id.startsWith(MATERIAL) && !RARIDADE.test(id);

/** Trocar a ordem das runas ou dos materiais não cria uma nova fórmula. */
export function idDaFusao(r: Receita): string {
  let s = PREFIXO_FUSAO + r.partes.join(SEP);
  if (r.runas.length > 0) s += `${SEP}${RUNAS}${[...r.runas].sort().join('_')}`;
  for (const item of [...materiaisDaReceita(r)].sort()) s += `${SEP}${MATERIAL}${item}`;
  if (r.raridade !== undefined && r.raridade !== 3) s += `${SEP}g${String(r.raridade)}`;
  return s;
}

/** A receita lida do id (null quando o id não é de fusão ou não fecha). */
export function lerIdDaFusao(id: string): Receita | null {
  if (!ehFusao(id)) return null;
  const pedacos = id.slice(PREFIXO_FUSAO.length).split(SEP);
  const partes: string[] = [];
  let runas: Elemento[] = [];
  const materiais: string[] = [];
  let raridade: RaridadeFusao | null = null;
  for (const p of pedacos) {
    // A raridade é sempre o último pedaço.
    if (raridade !== null) return null;
    const g = RARIDADE.exec(p);
    if (g) {
      raridade = g[1] === '1' ? 1 : 2;
    } else if (p.startsWith(RUNAS)) {
      if (runas.length > 0 || materiais.length > 0) return null;
      const els = p.slice(RUNAS.length).split('_');
      if (!els.every(ehElemento) || els.length === 0 || els.length > 2) return null;
      runas = els;
    } else if (p.startsWith(MATERIAL)) {
      if (materiais.length >= MAX_MATERIAIS_FUSAO) return null;
      const material = p.slice(MATERIAL.length);
      if (!/^[a-z0-9_]+$/.test(material)) return null;
      materiais.push(material);
    } else {
      if (runas.length > 0 || materiais.length > 0 || !parteValida(p)) return null;
      partes.push(p);
    }
  }
  if (partes.length === 0 || (partes.length === 1 && materiais.length === 0) || partes.length > 3) return null;
  return { partes, runas, material: materiais[0] ?? null, ...(materiais.length > 1 && { materiais }), ...(raridade !== null && { raridade }) };
}

/** O nível de raridade de uma fusão pelo id (3 para a comum, ou para o que não é fusão). */
export const raridadeDaFusao = (id: string): RaridadeFusao => lerIdDaFusao(id)?.raridade ?? 3;

/** O id da mesma receita sem a raridade (duas fusões são a mesma fórmula quando isto bate). */
export function formulaDaFusao(id: string): string | null {
  const r = lerIdDaFusao(id);
  return r ? idDaFusao({ ...r, raridade: 3 }) : null;
}

/**
 * As partes de uma mistura, achatadas: uma fusão entra com as partes dela (a fusão de fusão). Devolve null quando
 * passa de 3 skills.
 */
export function achatar(ids: readonly string[]): string[] | null {
  const partes: string[] = [];
  for (const id of ids) {
    const r = lerIdDaFusao(id);
    if (r) partes.push(...r.partes);
    else partes.push(id);
  }
  return partes.length >= 1 && partes.length <= 3 ? partes : null;
}

/** As runas e os materiais das fusões anteriores também ocupam encaixes. */
export function herancaDasFusoes(ids: readonly string[]): { runas: Elemento[]; material: string | null; materiais: string[] } {
  const runas: Elemento[] = [];
  const materiais: string[] = [];
  for (const id of ids) {
    const r = lerIdDaFusao(id);
    if (!r) continue;
    runas.push(...r.runas);
    materiais.push(...materiaisDaReceita(r));
  }
  return { runas, material: materiais[0] ?? null, materiais };
}
