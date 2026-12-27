// O canal privado (marco 15; o corte de custo é de 27/12/2026, D-257): a cada estado transmitido, cada sessão com ficha
// recebe a própria bolsa e as armadilhas que pode ver, mas só quando algo muda. Virar texto a mochila inteira e filtrar as
// milhares de armadilhas do atlas, sessão por sessão e 20 vezes por segundo, só para descobrir que nada mudou, era um dos
// maiores custos do tique. Aqui a comparação é com a cópia do que foi mandado por último, e o que é igual para todas as
// sessões se calcula uma vez por transmissão. Puro.

import { teiaNaLuz } from '../combat/visibilidade-teia';
import type { ContextoSimulacao } from '../core/contexto';
import type { Armadilha, EstadoJogo } from '../core/estado';
import type { Bolsa, Entidade } from '../entities/entidade';

/** O mesmo conteúdo, campo a campo (só dados: objetos simples, listas e valores). */
export function mesmosDados(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!mesmosDados(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const chaves = Object.keys(x);
  if (chaves.length !== Object.keys(y).length) return false;
  for (const k of chaves) if (!(k in y) || !mesmosDados(x[k], y[k])) return false;
  return true;
}

/** Cópia de verdade, até o fundo: um campo dividido com o original esconderia a mudança. */
function copiarDados<T>(v: T): T {
  if (typeof v !== 'object' || v === null) return v;
  if (Array.isArray(v)) return v.map(copiarDados) as T;
  const r: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) r[k] = copiarDados(x as unknown);
  return r as T;
}

interface Mandado {
  bolsa: Bolsa;
  armadilhas: Armadilha[] | undefined;
  anfitriao: object;
}

/** O que cada sessão já recebeu. */
export class CanalPrivado {
  private readonly mandados = new Map<string, Mandado>();

  esquecer(sessaoId: string): void {
    this.mandados.delete(sessaoId);
  }

  /** O texto a mandar, ou null se a sessão já tem exatamente isto. */
  mudou(sessaoId: string, bolsa: Bolsa, armadilhas: Armadilha[] | undefined, anfitriao: object): string | null {
    const antes = this.mandados.get(sessaoId);
    if (antes && mesmosDados(antes.bolsa, bolsa) && mesmosDados(antes.armadilhas, armadilhas) && mesmosDados(antes.anfitriao, anfitriao)) return null;
    this.mandados.set(sessaoId, copiarDados({ bolsa, armadilhas, anfitriao }));
    return JSON.stringify({ t: 'privado', bolsa, ...(armadilhas && { armadilhas }), ...anfitriao });
  }
}

/**
 * As armadilhas que cada personagem vê (17/10/2026: só as descobertas ou aliadas; o público continua sem nenhuma). As que
 * todos veem e as que ninguém ali poderia ver saem numa volta só; por personagem resta a lista curta.
 */
export function armadilhasVisiveis(estado: EstadoJogo, ctx: ContextoSimulacao, donos: readonly Entidade[]): (e: Entidade) => Armadilha[] {
  const ids = new Set(donos.map((e) => e.id));
  const equipes = new Set(donos.map((e) => e.equipe));
  const deTodos = new Set<Armadilha>();
  const candidatas = estado.armadilhas.filter((a) => {
    if (a.runa || a.habilidadeId === 'runa_do_medroso' || (a.habilidadeId === 'armar_teia' && teiaNaLuz(estado, ctx, a))) {
      deTodos.add(a);
      return true;
    }
    return equipes.has(a.equipeDono) || ids.has(a.donoId) || a.reveladaPara.length > 0;
  });
  return (e) => candidatas.filter((a) => deTodos.has(a) || a.donoId === e.id || a.equipeDono === e.equipe || a.reveladaPara.includes(e.id));
}
