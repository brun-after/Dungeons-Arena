// Marco 50 (21/11/2026, D-196): o que está na bancada (as skills nos vértices, as runas e o material) e a mistura
// provisória que a prévia e o círculo leem. A mistura ignora a compreensão (a prévia mostra a magia mesmo antes); quem
// diz se dá para transmutar é `montarFusao`, o mesmo que a simulação usa. Só lê.

import { ingredienteDaReceita, definicaoDe } from '../../combat/compilar-habilidade';
import type { Elemento } from '../../combat/elementos';
import { misturar, type Mistura } from '../../combat/fusao/fundir';
import { achatar, herancaDasFusoes, idDaFusao, MAX_MATERIAIS_FUSAO, type Receita } from '../../combat/fusao/receita';
import type { DefinicaoHabilidade } from '../../combat/habilidades';
import type { Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Bolsa } from '../../entities/entidade';
import { elementoDaRuna, encaixesDeRuna, ID_RUNA_CURINGA, ID_RUNA_TRANSMUTACAO, montarFusao } from '../../progression/alquimia';

export interface EstadoBancada {
  /** As skills nos vértices: núcleo, forma e eco (null = vazio). */
  vertices: (string | null)[];
  /** Só os itens novos, por invId. Os herdados já fazem parte das habilidades. */
  runas: string[];
  materiais: string[];
}

export const bancadaVazia = (): EstadoBancada => ({ vertices: [null, null, null], runas: [], materiais: [] });

/** As partes na ordem, sem os vértices vazios. */
export const partesDa = (b: EstadoBancada): string[] => b.vertices.filter((v): v is string => v !== null);

export interface Provisoria {
  /** Partes da bancada, antes de achatar a receita. São elas que determinam o rank. */
  selecionadas: string[];
  receita: Receita;
  id: string;
  mistura: Mistura;
  defs: DefinicaoHabilidade[];
}

/** A mistura do que está na bancada (null quando a receita ainda não fecha). */
export function misturaProvisoria(ctx: ContextoSimulacao, bolsa: Bolsa, b: EstadoBancada): Provisoria | null {
  const ids = partesDa(b);
  const partes = ids.length >= 2 || b.materiais.length > 0 ? achatar(ids) : null;
  if (!partes) return null;
  const defs = partes.map((p) => ingredienteDaReceita(ctx, p));
  if (!defs.every((d): d is DefinicaoHabilidade => !!d)) return null;
  const heranca = herancaDasFusoes(ids);
  const nucleo = defs[0]?.base.elemento ?? defs.map((d) => d.base.elemento).find((x) => !!x) ?? null;
  const runas: Elemento[] = [...heranca.runas];
  for (const invId of b.runas) {
    const item = bolsa.mochila.find((i) => i.invId === invId);
    const el = item ? (item.itemId === ID_RUNA_CURINGA ? nucleo : elementoDaRuna(item.itemId)) : null;
    if (el) runas.push(el);
  }
  const materiais = [...heranca.materiais];
  for (const invId of b.materiais) {
    const item = bolsa.mochila.find(i => i.invId === invId);
    if (!item) return null;
    materiais.push(item.itemId);
  }
  const receita: Receita = { partes, runas, material: materiais[0] ?? null, materiais };
  const id = idDaFusao(receita);
  if (!definicaoDe(ctx, id)) return null;
  return { selecionadas: ids, receita, id, mistura: misturar(ctx, receita, defs), defs };
}

/** 22/12/2026. Os itens herdados têm prioridade. Cada unidade da pilha só ocupa um encaixe. */
export function conferirBancada(ctx: ContextoSimulacao, bolsa: Bolsa, b: EstadoBancada) {
  const disponivel = (id: string) => !bolsa.feridas?.[id] && bolsa.conhecidas.some(c => c.id === id);
  if (b.vertices.some((id) => id !== null && !disponivel(id))) {
    b.materiais = [];
    b.runas = [];
  }
  b.vertices = b.vertices.map((v) => (v && disponivel(v) ? v : null));
  const partes = partesDa(b);
  const heranca = herancaDasFusoes(partes);
  const nRunas = encaixesDeRuna(ctx, achatar(partes)?.length ?? partes.length);
  const sobram = new Map(bolsa.mochila.map(i => [i.invId, i.qtd]));
  const reservar = (id: string) => {
    const qtd = sobram.get(id) ?? 0;
    if (qtd < 1) return false;
    sobram.set(id, qtd - 1);
    return true;
  };
  b.runas = b.runas.filter(reservar).slice(0, Math.max(0, nRunas - heranca.runas.length));
  b.materiais = b.materiais.filter(reservar).slice(0, Math.max(0, MAX_MATERIAIS_FUSAO - heranca.materiais.length));

  // O núcleo decide se a receita exige a runa extra. Ela não ocupa um encaixe elemental.
  const pedido: Extract<Comando, { t: 'fundir' }> = { t: 'fundir', partes, runas: [...b.runas], material: b.materiais[0] ?? null, materiais: [...b.materiais] };
  let montagem = partes.length >= 2 || (partes.length === 1 && b.materiais.length) ? montarFusao(ctx, bolsa, pedido) : null;
  const repetir = montagem === 'fusao_transmutacao';
  const runa = repetir ? bolsa.mochila.find(i => i.itemId === ID_RUNA_TRANSMUTACAO && i.qtd > 0) : undefined;
  if (runa) {
    pedido.runaTransmutacao = runa.invId;
    montagem = montarFusao(ctx, bolsa, pedido);
  }
  return { heranca, nRunas, repetir, runa, pedido, montagem };
}
