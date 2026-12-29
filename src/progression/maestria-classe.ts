// 29/12/2026. A ficha guarda somente as três opções. O nível efetivo governa o resto.
import type { Balance, ContextoSimulacao } from '../core/contexto';
import catalogo from '../data/maestria-classe.json';
import type { Entidade } from '../entities/entidade';

type Ctx = Pick<ContextoSimulacao, 'balance' | 'conteudo'>;
type Regras = Balance['maestriaClasse'];
export type EfeitoMaestria = keyof Regras['efeitos'] | 'integridade' | 'duracao';
export interface Maestria {
  nome: string;
  traco: number;
  escolhas: EfeitoMaestria[][];
  lendaria: EfeitoMaestria[];
  apoio?: EfeitoMaestria;
  aoInvocar?: boolean;
}
export const maestrias = new Map<string, Maestria>(Object.entries(catalogo) as [string, Maestria][]);

export function bonusMaestria(r: Regras, nivel: number): number {
  if (nivel < inicioMaestria(r)) return 0;
  let de = 0, inicio = 0;
  for (const [n = 0, pct = 0] of r.curva) {
    if (nivel <= n) return inicio + (nivel - de) * (pct - inicio) / (n - de);
    de = n;
    inicio = pct;
  }
  return inicio;
}
export const inicioMaestria = (r: Regras) => r.curva[0]?.[0] ?? Infinity;
export const nivelLendario = (r: Regras) => r.curva.at(-1)?.[0] ?? Infinity;

export function daMaestria(ctx: Ctx, e: Entidade, id: string) {
  return e.bolsa && !e.invocacao && ctx.conteudo.classes.get(e.bolsa.classeId)?.exclusivas.includes(id)
    ? e.bolsa.conhecidas.find(c => c.id === id) : undefined;
}

export function fatorMaestria(ctx: Ctx, e: Entidade, id: string): number {
  const r = ctx.balance.maestriaClasse;
  return e.nivel >= inicioMaestria(r) && maestrias.has(id) && daMaestria(ctx, e, id) ? 1 + bonusMaestria(r, e.nivel) / 100 : 1;
}

// Cada posição usa 0 (pendente) ou 1–3. Sem índices esparsos ou poder informado pelo cliente.
export function opcoesValidas(r: Regras, nivel: number, v: unknown): number[] {
  return r.marcos.map((min, i) => {
    const n: unknown = Array.isArray(v) ? v[i] : undefined;
    return nivel >= min && typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 3 ? n : 0;
  });
}

export function maestriaAtiva(ctx: Ctx, e: Entidade, id: string) {
  const r = ctx.balance.maestriaClasse;
  if (e.nivel < inicioMaestria(r) || !e.bolsa) return;
  const ficha = maestrias.get(id);
  if (!ficha) return;
  const c = daMaestria(ctx, e, id);
  if (!c) return;
  const opcoes = opcoesValidas(r, e.nivel, c.maestria);
  const lendaria = e.nivel >= nivelLendario(r);
  const efeitos: EfeitoMaestria[] = [];
  for (const [i, n] of opcoes.entries()) {
    const efeito = ficha.escolhas[i]?.[n - 1];
    if (efeito) efeitos.push(efeito);
  }
  if (lendaria) efeitos.push(...ficha.lendaria);
  return { efeitos, ficha, lendaria, opcoes };
}

export function duracaoMaestria(r: Regras, ms: number, lendaria: boolean) {
  return lendaria ? Math.round(ms * (1 + r.duracaoLendariaPct / 100)) : ms;
}
