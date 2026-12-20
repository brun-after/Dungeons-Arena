import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';

const JANELA = ticksDe(12_000);
const ESPERA = ticksDe(8_000);
const RECARGA = ticksDe(30_000);
// A compreensão usa denominador 500 e há até cinco fatores de 9/10.
// Inteiros evitam que um erro de ponto flutuante custe uma mana extra.
export const PRECISAO_MANA = 500 * 100_000;

/** Uma consulta nunca consome o crédito, nem a oportunidade. */
export function preverMana(e: Entidade, id: string, normal: number, geral: boolean) {
  const credito = e.bolsa?.creditoMana?.[id] ?? 0;
  const v = e.variedade?.[id];
  const n = Math.min(5, v ? Object.keys(v.outras).length : 0);
  const compreensao = geral ? Math.min(100, Math.max(0, e.bolsa?.compreensao?.[id] ?? 0)) : 100;
  const bruto = normal * (600 - compreensao) * 100_000;
  const inteiro = (valor: number) => Math.max(normal > 0 ? 1 : 0, Math.ceil((valor - credito) / PRECISAO_MANA));
  const semDesconto = inteiro(bruto);
  const percentual = bruto * 9 ** n / 10 ** n;
  const garantido = v?.minimo && n >= 2 ? bruto - PRECISAO_MANA : bruto;
  const valor = normal ? Math.max(PRECISAO_MANA, Math.min(percentual, garantido)) : 0;
  const custoMana = inteiro(valor);
  return {
    custoMana, desconto: semDesconto - custoMana, maximo: n === 5 && custoMana < semDesconto,
    credito: credito + custoMana * PRECISAO_MANA - valor,
  };
}

// Viaja como as recargas normais, mas nunca bloqueia o lançamento.
const chave = (e: Entidade, id: string) => e.id + '_#variedade:' + id;

function disponivel(estado: EstadoJogo, e: Entidade, id: string): boolean {
  return (estado.recargas[e.id + '_' + id] ?? 0) <= estado.tick
    && (estado.recargas[chave(e, id)] ?? 0) <= estado.tick
    && !e.bolsa?.feridas?.[id] && !e.flechasProntas?.some(f => f.id === id)
    && e.canal?.habilidadeId !== id;
}

/** Só depois de validar e pagar. Uma mistura paga as duas partes juntas, sem desconto entre elas. */
export function registrarMana(estado: EstadoJogo, e: Entidade, usos: { id: string; credito: number; desconto: number }[], voluntario = true): void {
  const b = e.bolsa;
  if (!b) return;
  for (const { id, credito, desconto } of usos) {
    if (credito) (b.creditoMana ??= {})[id] = credito;
    else if (b.creditoMana) delete b.creditoMana[id];
    if (e.variedade) delete e.variedade[id];
    if (desconto > 0) estado.recargas[chave(e, id)] = estado.tick + RECARGA;
  }
  if (!voluntario) return;
  for (const id of b.barra) {
    if (!id || usos.some(u => u.id === id) || !disponivel(estado, e, id)) continue;
    const v = (e.variedade ??= {})[id] ??= { desde: estado.tick, outras: {} };
    for (const uso of usos) v.outras[uso.id] = estado.tick;
  }
}

/** Apenas a janela de escolhas expira. O crédito continua pertencendo à habilidade. */
export function atualizarVariedade(estado: EstadoJogo): void {
  for (const e of estado.entidades) {
    if (!e.variedade) continue;
    let ativa = false;
    for (const [id, v] of Object.entries(e.variedade)) {
      for (const [outra, tick] of Object.entries(v.outras)) {
        if (estado.tick - tick > JANELA || !e.bolsa?.barra.includes(outra)) delete v.outras[outra];
      }
      if (e.hp <= 0 || !e.bolsa?.barra.includes(id) || !disponivel(estado, e, id) || !Object.keys(v.outras).length) {
        delete e.variedade[id];
        continue;
      }
      ativa = true;
      if (estado.tick - v.desde >= ESPERA) v.minimo = true;
    }
    if (!ativa) delete e.variedade;
  }
}
