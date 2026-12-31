import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { Habilidade } from './habilidades';
import { perfilPara } from './perfil';
import { ehBasico } from './basico';
import { comumNoPrimordial } from './druida/gigante';
import { ehDaClasse } from '../progression/habilidades-classe';
import { subclasseDe } from '../progression/subclasses';

const JANELA = ticksDe(12_000);
const ESPERA = ticksDe(8_000);
const RECARGA = ticksDe(30_000);
// A compreensão usa denominador 500 e há até cinco fatores de 9/10.
// Inteiros evitam que um erro de ponto flutuante custe uma mana extra.
export const PRECISAO_MANA = 500 * 100_000;

/** Custo com perfil, afinidade e efeitos de classe. */
export function custoDaHabilidade(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade) {
  const perfil = perfilPara(ctx, ator, hab);
  const via = hab.custoRecurso > 0 && hab.tipoAtaque === 'magico' && hab.formulaDano && !ehBasico(ator, hab.id)
    && !hab.tags.includes('ultimate') ? subclasseDe(ctx, ator) : null;
  const sobrecarga = via?.estilo.id === 'artilheiro' ? (via.grau >= 45 || hab.custoRecurso < 40 ? 10 : 20) : 0;
  const semMana = !!ator.classeSemMana && !!ctx.conteudo.classes.get(ator.bolsa?.classeId ?? ator.classeId ?? '')?.exclusivas.includes(hab.id);
  const normal = semMana || comumNoPrimordial(ctx, ator, hab) ? 0 : Math.max(0, Math.round(hab.custoRecurso * (1 + perfil.custoPct / 100)) + sobrecarga);
  return {
    id: hab.id,
    ...preverMana(ator, hab.id, normal, usaCompreensao(ctx, ator, hab)),
    custoVida: Math.max(0, Math.round(hab.custoVida * (1 + perfil.custoPct / 100))),
    semMana,
  };
}

function usaCompreensao(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): boolean {
  return !!ator.bolsa && !ehDaClasse(ctx, ator.bolsa, hab.id) && !ehBasico(ator, hab.id)
    && !hab.passiva && !ctx.conteudo.ultimates.has(hab.id) && ator.bolsa.conhecidas.some(c => c.id === hab.id);
}

/** Uma consulta nunca consome o crédito, nem a oportunidade. */
export function preverMana(e: Entidade, id: string, normal: number, geral: boolean, lancamento = true) {
  if (!e.invocacao && (e.bolsa?.classeId ?? e.classeId) === 'mago' && (e.sobrecarga ?? 0) >= 100) normal = Math.ceil(normal * 1.25);
  const credito = e.bolsa?.creditoMana?.[id] ?? 0;
  const v = lancamento ? e.variedade?.[id] : undefined;
  const n = Math.min(5, v ? Object.keys(v.outras).length : 0);
  const compreensao = geral ? Math.min(100, Math.max(0, e.bolsa?.compreensao?.[id] ?? 0)) : 100;
  const bruto = normal * (600 - compreensao) * 100_000;
  const piso = Math.min(normal, 10);
  const inteiro = (valor: number) => Math.max(piso, Math.ceil((valor - credito) / PRECISAO_MANA));
  const semDesconto = inteiro(bruto);
  const percentual = bruto * 9 ** n / 10 ** n;
  const garantido = v?.minimo && n >= 2 ? bruto - 10 * PRECISAO_MANA : bruto;
  const valor = normal ? Math.max(piso * PRECISAO_MANA, Math.min(percentual, garantido)) : 0;
  const custoMana = inteiro(valor);
  return {
    custoMana, desconto: semDesconto - custoMana, maximo: n === 5 && custoMana < semDesconto,
    credito: credito + custoMana * PRECISAO_MANA - valor,
  };
}

function guardarCredito(e: Entidade, id: string, credito: number): void {
  const b = e.bolsa;
  if (!b) return;
  if (credito) (b.creditoMana ??= {})[id] = credito;
  else if (b.creditoMana) Reflect.deleteProperty(b.creditoMana, id);
}

/** Conta o gasto efetivo enquanto o totem existir, independente de regeneração e de drenos inimigos. */
export function gastarMana(e: Entidade, custo: number): void {
  e.mana -= custo;
  const ancora = e.movimentoClasse?.ancora;
  if (ancora && custo > 0) ancora.manaGasta = (ancora.manaGasta ?? 0) + custo;
}

/** Cada pulso paga pela compreensão. A variedade só se aplica na escolha da habilidade. */
export function pagarPulso(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, normal: number): boolean {
  const { custoMana, credito } = preverMana(e, hab.id, normal, usaCompreensao(ctx, e, hab), false);
  if (e.mana < custoMana) return false;
  gastarMana(e, custoMana);
  guardarCredito(e, hab.id, credito);
  return true;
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
    guardarCredito(e, id, credito);
    if (e.variedade) Reflect.deleteProperty(e.variedade, id);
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
        if (estado.tick - tick > JANELA || !e.bolsa?.barra.includes(outra)) Reflect.deleteProperty(v.outras, outra);
      }
      if (e.hp <= 0 || !e.bolsa?.barra.includes(id) || !disponivel(estado, e, id) || !Object.keys(v.outras).length) {
        Reflect.deleteProperty(e.variedade, id);
        continue;
      }
      ativa = true;
      if (estado.tick - v.desde >= ESPERA) v.minimo = true;
    }
    if (!ativa) e.variedade = null;
  }
}
