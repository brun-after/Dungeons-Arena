import regras from '../data/profissoes.json';
import type { Bolsa } from '../entities/entidade';
import { formulaDaFusao } from '../combat/fusao/receita';
import { ehObjeto } from '../core/validar';

export const profissoesDisponiveis = ['ferraria', 'pocoes', 'transmutacao'] as const;
export type Profissao = typeof profissoesDisponiveis[number];
interface Progresso {
  /** Centésimos para manter o ganho de um lote igual ao de execuções individuais. */
  pontos: number;
  trabalhos: Record<string, number>;
}
export type Profissoes = Partial<Record<Profissao, Progresso>>;
export const xpDoNivel = (n: number) => (n - 1) * (regras.inicio + (n - 2) * regras.incremento / 2);
const limite = xpDoNivel(regras.nivelMax) * 100;
const maxRepeticoes = regras.familiaridade.at(-1)?.[0] ?? 21;

export function maestria(b: Pick<Bolsa, 'profissoes'>, oficio: Profissao) {
  const progresso = b.profissoes?.[oficio];
  const xp = (progresso?.pontos ?? 0) / 100;
  let nivel = progresso ? 1 : 0;
  while (nivel > 0 && nivel < regras.nivelMax && xp >= xpDoNivel(nivel + 1)) nivel++;
  const grau = regras.graus.filter(n => nivel >= n).length;
  const proximo = nivel >= regras.nivelMax ? null : xpDoNivel(nivel + 1);
  return { xp, nivel, grau, inicio: nivel ? xpDoNivel(nivel) : 0, proximo, excelencia: regras.excelencia[grau] ?? 0 };
}

export function chanceProfissional(b: Bolsa, oficio: Profissao, dificuldade: number): number {
  return regras.sucesso[maestria(b, oficio).grau]?.[dificuldade - 1] ?? 0;
}

function registrar(b: Bolsa, p: Profissao, id: string, pontos: (vez: number) => number): void {
  const progresso = (b.profissoes ??= {})[p] ??= { pontos: 0, trabalhos: {} };
  if (progresso.pontos >= limite) return;
  const vez = Math.min(maxRepeticoes, (progresso.trabalhos[id] ?? 0) + 1);
  progresso.trabalhos[id] = vez;
  progresso.pontos = Math.min(limite, progresso.pontos + pontos(vez));
}

/** Só chamar após concluir a transação. Não usar invId, raridade nem semente na chave. */
export function concluirTrabalho(b: Bolsa, p: Profissao, chave: string, dificuldade: number, descoberta = false): void {
  registrar(b, p, 'obra:' + chave, vez => {
    const pct = regras.familiaridade.find(f => vez <= (f[0] ?? 0))?.[1] ?? 15;
    return (regras.xpBase[dificuldade - 1] ?? 0) * pct + (descoberta && vez === 1 ? regras.descoberta * 100 : 0);
  });
}

export function marcoDaFusao(b: Bolsa, id: string, marco: 'estudo' | 'dominio'): void {
  const formula = formulaDaFusao(id);
  if (!formula || !b.profissoes?.transmutacao?.trabalhos['obra:' + formula]) return;
  registrar(b, 'transmutacao', marco + ':' + formula, n => n === 1 ? regras[marco] * 100 : 0);
}

export function registrarEscrita(b: Bolsa, formula: string) {
  registrar(b, 'transmutacao', 'escrita:' + formula, vez => {
    const pct = regras.familiaridade.find(f => vez <= (f[0] ?? 0))?.[1] ?? 15;
    return vez <= regras.limiteEscrita ? regras.xpEscrita * Math.min(100, pct) : 0;
  });
}

export function lerProfissoes(v: unknown): Profissoes | undefined {
  if (!ehObjeto(v)) return undefined;
  const saida: Profissoes = {};
  for (const p of profissoesDisponiveis) {
    const a = v[p];
    if (!ehObjeto(a) || !ehObjeto(a.trabalhos) || typeof a.pontos !== 'number' || !Number.isSafeInteger(a.pontos) || a.pontos < 0 || a.pontos > limite) continue;
    const trabalhos: Record<string, number> = {};
    for (const [id, n] of Object.entries(a.trabalhos)) {
      if (id.length <= 1024 && /^(obra|estudo|dominio|escrita):[a-z0-9_]+$/.test(id) && typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= maxRepeticoes) trabalhos[id] = n;
    }
    if (Object.keys(trabalhos).length) saida[p] = { pontos: a.pontos, trabalhos };
  }
  return Object.keys(saida).length ? saida : undefined;
}
