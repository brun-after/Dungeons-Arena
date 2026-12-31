// Marco 45 (16/11/2026, D-182): as dimensões (data/dimensoes.json) e a faixa de nível das criaturas. A fenda de uma
// região só traz quem cabe no nível sorteado: acima do pico, a vez passa a outra criatura da mesma dimensão que caiba
// (ou, sem nenhuma, a qualquer uma da lista da região que caiba). Puro.

import { ehObjeto, Leitor } from '../../core/validar';
import { MECANICAS_DE_CHEFE } from './tipos';
import { FUNCOES_DE_APOIO, type PresetInimigo } from '../presets';

export interface Fenda {
  cor: string;
  borda: string;
  jeito: string;
}

export interface Dimensao {
  id: string;
  nome: string;
  sotaque: string;
  cor: string;
  fenda: Fenda;
  regioes: readonly string[];
}

export function lerDimensoes(json: unknown): { dimensoes: Map<string, Dimensao>; erros: string[] } {
  const l = new Leitor('dimensoes.json');
  const dimensoes = new Map<string, Dimensao>();
  if (!ehObjeto(json)) return { dimensoes, erros: ['dimensoes.json: precisa ser um objeto'] };
  for (const item of l.lista(json, 'dimensoes')) {
    const o = l.objeto(item, 'dimensao');
    const f = l.objeto(o.fenda, 'fenda');
    const d: Dimensao = {
      id: l.texto(o, 'id'),
      nome: l.texto(o, 'nome'),
      sotaque: l.texto(o, 'sotaque'),
      cor: l.texto(o, 'cor'),
      fenda: { cor: l.texto(f, 'cor'), borda: l.texto(f, 'borda'), jeito: l.texto(f, 'jeito') },
      regioes: l.listaDeTextos(o, 'regioes'),
    };
    if (dimensoes.has(d.id)) l.erro(`id repetido "${d.id}"`);
    dimensoes.set(d.id, d);
  }
  return { dimensoes, erros: l.erros };
}

/** O apoio entra na composição do grupo, nunca como substituição aleatória de um comum. */
export function criaturasDaDimensao(presets: ReadonlyMap<string, PresetInimigo>, dimensao: string) {
  const todos = [...presets.values()].filter((p) => p.dimensao === dimensao && p.invocacao === null && p.arquetipo !== 'boneco');
  return {
    comuns: todos.filter(p => p.arquetipo !== 'boss' && !p.apoio && !p.id.startsWith('bruxo_')),
    bruxos: todos.filter(p => p.id.startsWith('bruxo_')),
    apoios: todos.filter(p => p.arquetipo !== 'boss' && p.apoio),
    chefes: todos.filter(p => p.arquetipo === 'boss'),
  };
}

export const cabeNoNivel = (p: Pick<PresetInimigo, 'nivelMin' | 'nivelPico'>, nivel: number): boolean =>
  nivel >= p.nivelMin && (p.nivelPico === null || nivel <= p.nivelPico);

/**
 * O preset que a fenda traz no nível: o pedido, se cabe; senão o primeiro da mesma dimensão que caiba, escolhido pela
 * sorte `s` (0 a 1); senão o primeiro da lista da região que caiba; senão o pedido mesmo (a região mal configurada
 * continua povoada).
 */
export function presetNoNivel(presets: ReadonlyMap<string, PresetInimigo>, pedido: string, nivel: number, lista: readonly string[], s: number): string {
  const p = presets.get(pedido);
  if (!p || cabeNoNivel(p, nivel)) return pedido;
  const irmaos = p.dimensao ? criaturasDaDimensao(presets, p.dimensao).comuns.filter((x) => cabeNoNivel(x, nivel)) : [];
  const escolhido = irmaos[Math.min(irmaos.length - 1, Math.floor(s * irmaos.length))];
  if (escolhido) return escolhido.id;
  const daRegiao = lista.find((id) => { const x = presets.get(id); return !!x && cabeNoNivel(x, nivel); });
  return daRegiao ?? pedido;
}

/**
 * Marco 57 (29/11/2026, D-211): os monstros de uma dungeon dominada pela dimensão, no nível do andar: os comuns dela que
 * cabem no nível; se couberem menos de `minimo`, completa com os mais perto da faixa (a dungeon de nível baixo de uma
 * dimensão de criaturas fortes não fica com um monstro só).
 */
export function comunsDaDimensaoNoNivel(presets: ReadonlyMap<string, PresetInimigo>, dimensao: string, nivel: number, minimo = 3): string[] {
  const todos = criaturasDaDimensao(presets, dimensao).comuns;
  const cabem = todos.filter((p) => cabeNoNivel(p, nivel));
  if (cabem.length >= minimo) return cabem.map((p) => p.id);
  const distancia = (p: PresetInimigo) => (nivel < p.nivelMin ? p.nivelMin - nivel : p.nivelPico !== null && nivel > p.nivelPico ? nivel - p.nivelPico : 0);
  const resto = todos.filter((p) => !cabem.includes(p)).sort((a, b) => distancia(a) - distancia(b));
  return [...cabem, ...resto.slice(0, Math.max(0, minimo - cabem.length))].map((p) => p.id);
}

/** Cada dimensão traz 4 comuns, um apoio de cada função, um bruxo de reforço e 2 chefes. */
export function conferirDimensoes(dimensoes: ReadonlyMap<string, Dimensao>, presets: ReadonlyMap<string, PresetInimigo>): string[] {
  const erros: string[] = [];
  for (const p of presets.values()) if (p.dimensao !== null && !dimensoes.has(p.dimensao)) erros.push(`preset ${p.id}: dimensão desconhecida "${p.dimensao}"`);
  // Marco 45 (D-182): a mecânica do chefe existe e o objeto de arena dela também.
  for (const p of presets.values()) {
    if (!p.chefe) continue;
    if (!(MECANICAS_DE_CHEFE as readonly string[]).includes(p.chefe.mecanica)) erros.push(`preset ${p.id}: mecânica de chefe desconhecida "${p.chefe.mecanica}"`);
    if (p.chefe.ref && !presets.has(p.chefe.ref)) erros.push(`preset ${p.id}: objeto de arena desconhecido "${p.chefe.ref}"`);
  }
  // Os conteúdos de teste sem criaturas de Filo não precisam das nove dimensões completas.
  if (dimensoes.size === 0 || ![...presets.values()].some((p) => p.dimensao !== null)) return erros;
  for (const d of dimensoes.values()) {
    const { comuns, chefes, apoios, bruxos } = criaturasDaDimensao(presets, d.id);
    if (bruxos.length !== 1 || bruxos[0]?.id !== 'bruxo_' + d.id) erros.push(`dimensão ${d.id}: falta o bruxo de reforço`);
    for (const papel of FUNCOES_DE_APOIO) {
      if (apoios.filter(p => p.apoio === papel).length !== 1) erros.push(`dimensão ${d.id}: precisa de um ${papel}`);
    }
    if (comuns.length !== 4) erros.push(`dimensão ${d.id}: são 4 comuns (há ${String(comuns.length)})`);
    if (chefes.length !== 2) erros.push(`dimensão ${d.id}: são 2 chefes (há ${String(chefes.length)})`);
    if (!comuns.some((c) => c.nivelPico !== null && c.nivelPico <= 30)) erros.push(`dimensão ${d.id}: falta o fofo (pico até 30)`);
  }
  return erros;
}
