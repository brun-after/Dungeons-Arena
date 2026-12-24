// Marco 24 (24/10/2026, D-094): conferências do conteúdo das skills de classe e das ultimates — cada skill de classe é
// exclusiva de uma classe, o livro de classe aponta para a dona e toda referência de efeito (etapa, resposta, invocação)
// existe. Chamado por lerConteudo (conteudo.ts). Marco 59 (05/12/2026, D-214): cada par de skills de classe tem a sua
// ultimate, com uma leitura para cada estilo da classe e a duração mínima.

import type { DefinicaoHabilidade } from '../combat/habilidades';
import type { EfeitoCanonico } from '../combat/registro-efeitos';
import { chaveDoPar, duracaoDaUltimate, type Ultimate } from '../combat/ultimates';
import type { ClasseJogador, PresetInimigo } from '../entities/presets';
import type { Item } from '../progression/itens';

/** Os efeitos que apontam para outra habilidade pelo `ref`. */
const REF_HABILIDADE = new Set(['fase', 'contragolpe', 'zerar_recarga']);
/** Os efeitos que apontam para um preset pelo `ref` (a invocação temporária exige um preset de invocação). */
const REF_PRESET = new Set(['invocar', 'invocar_temporario']);

function todosOsEfeitos(def: DefinicaoHabilidade): EfeitoCanonico[] {
  const lista: EfeitoCanonico[] = [...def.base.efeitos];
  for (const m of Object.values(def.marcos)) lista.push(...m.efeitos);
  for (const v of Object.values(def.variantes)) lista.push(...v.efeitos, ...v.trocar);
  return lista.flatMap((e) => (e.interno ? [e, e.interno] : [e]));
}

export function conferirClassesEUltimates(
  definicoes: ReadonlyMap<string, DefinicaoHabilidade>,
  classes: ReadonlyMap<string, ClasseJogador>,
  ultimates: ReadonlyMap<string, Ultimate>,
  presets: ReadonlyMap<string, PresetInimigo>,
  itens: ReadonlyMap<string, Item>,
  estilos: ReadonlyMap<string, readonly { id: string }[]> = new Map(),
  duracaoMinMs = 0,
): string[] {
  const erros: string[] = [];
  const dona = new Map<string, string>();
  for (const c of classes.values()) {
    for (const id of c.exclusivas) {
      if (!definicoes.has(id)) erros.push(`classe ${c.id}: skill exclusiva desconhecida "${id}"`);
      const outra = dona.get(id);
      if (outra) erros.push(`skill "${id}" exclusiva de ${outra} e de ${c.id}`);
      dona.set(id, c.id);
    }
    // Marco 40 (D-158): a geral inicial é uma skill comum de núcleo. Marco 63 (D-236): ou de telecinese, que também é comum
    // (o Artífice começa com o Arremesso em Massa, que joga os destroços dos construtos).
    const geral = c.geralInicial === null ? null : definicoes.get(c.geralInicial);
    if (c.geralInicial !== null && !geral?.nucleo && !geral?.base.tags.includes('telecinese')) {
      erros.push(`classe ${c.id}: a geral inicial "${c.geralInicial}" precisa ser uma skill comum de núcleo`);
    }
  }
  for (const it of itens.values()) {
    if (it.classe === undefined || it.ensina === null) continue;
    if (dona.get(it.ensina) !== it.classe) erros.push(`item ${it.id}: livro de ${it.classe} ensina "${it.ensina}", que não é exclusiva dela`);
  }
  if (ultimates.size > 0) erros.push(...conferirUltimates(definicoes, classes, ultimates, estilos, duracaoMinMs));
  for (const def of definicoes.values()) {
    for (const id of def.fusao ?? []) if (!definicoes.has(id)) erros.push(`habilidade ${def.base.id}: fusão com a habilidade desconhecida "${id}"`);
    for (const e of todosOsEfeitos(def)) {
      if (e.ref === null) continue;
      if (REF_HABILIDADE.has(e.tipo) && !definicoes.has(e.ref)) erros.push(`habilidade ${def.base.id}: ${e.tipo} aponta para a habilidade desconhecida "${e.ref}"`);
      if (REF_PRESET.has(e.tipo) && !presets.has(e.ref)) erros.push(`habilidade ${def.base.id}: ${e.tipo} aponta para o preset desconhecido "${e.ref}"`);
      if (e.tipo === 'invocar_temporario' && !presets.get(e.ref)?.invocacao) erros.push(`habilidade ${def.base.id}: "${e.ref}" não é preset de invocação`);
    }
  }
  return erros;
}

/**
 * Marco 59 (05/12/2026, D-214): cada par das skills de classe ativas tem uma ultimate da própria classe; o par é de
 * skills da classe; a ultimate lê todos os estilos da classe; dura ao menos `duracaoMinMs`; e as etapas dela são
 * internas e não agendam outras etapas.
 */
function conferirUltimates(
  definicoes: ReadonlyMap<string, DefinicaoHabilidade>,
  classes: ReadonlyMap<string, ClasseJogador>,
  ultimates: ReadonlyMap<string, Ultimate>,
  estilos: ReadonlyMap<string, readonly { id: string }[]>,
  duracaoMinMs: number,
): string[] {
  const erros: string[] = [];
  const pares = new Set([...ultimates.values()].map((u) => (u.par ? `${u.classe}:${chaveDoPar(u.par[0], u.par[1])}` : '')));
  // Marco 61 (D-223): a classe com ultimate única (o Druida) não precisa de uma por par.
  const unicas = new Set([...ultimates.values()].filter((u) => !u.par).map((u) => u.classe));
  for (const c of classes.values()) {
    if (unicas.has(c.id)) continue;
    const ativas = c.exclusivas.filter((id) => !c.saidas.includes(id) && !definicoes.get(id)?.base.passiva);
    for (let i = 0; i < ativas.length; i++) {
      for (let j = i + 1; j < ativas.length; j++) {
        const a = ativas[i] ?? '';
        const b = ativas[j] ?? '';
        if (!pares.has(`${c.id}:${chaveDoPar(a, b)}`)) erros.push(`ultimates.json: a classe ${c.id} não tem ultimate para ${a} + ${b}`);
      }
    }
  }
  for (const u of ultimates.values()) {
    const classe = classes.get(u.classe);
    if (!classe) {
      erros.push(`ultimates.json: ${u.id} de classe desconhecida "${u.classe}"`);
      continue;
    }
    for (const id of u.par ?? []) if (!classe.exclusivas.includes(id)) erros.push(`ultimates.json: ${u.id}: "${id}" não é skill de ${u.classe}`);
    const def = definicoes.get(u.id);
    if (!def) continue;
    for (const e of estilos.get(u.classe) ?? []) if (!def.leituras?.[e.id]) erros.push(`ultimates.json: ${u.id} sem a leitura do estilo ${e.id}`);
    for (const estilo of Object.keys(def.leituras ?? {})) {
      if (!(estilos.get(u.classe) ?? []).some((e) => e.id === estilo)) erros.push(`ultimates.json: ${u.id} lê o estilo "${estilo}", que não é de ${u.classe}`);
    }
    const dura = duracaoDaUltimate(def);
    if (dura < duracaoMinMs) erros.push(`ultimates.json: ${u.id} dura ${String(dura)} ms (mínimo ${String(duracaoMinMs)})`);
    for (const e of def.base.efeitos) {
      if (e.tipo !== 'fase' || e.ref === null) continue;
      const etapa = definicoes.get(e.ref);
      if (etapa && !etapa.interna) erros.push(`ultimates.json: a etapa ${e.ref} de ${u.id} precisa ser interna`);
      if (etapa?.base.efeitos.some((x) => x.tipo === 'fase')) erros.push(`ultimates.json: a etapa ${e.ref} de ${u.id} não agenda outras etapas`);
    }
  }
  return erros;
}
