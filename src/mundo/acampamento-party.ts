// Acesso à gestão é independente da mescla. Cotas servem apenas à migração dos saves antigos.
import type { Balance } from '../core/contexto';
import type { Celula } from '../core/comandos';
import type { ItemNaMochila } from '../entities/entidade';
import type { AcampamentoDaFicha } from './acampamento-sala';

export const NIVEIS_DE_ACESSO = ['nenhum', 'bau', 'gestao'] as const;
export type NivelDeAcesso = (typeof NIVEIS_DE_ACESSO)[number];

export interface BarracaDoAcampamento { dono: string; nome: string; dx: number; dy: number; estilo?: ReturnType<typeof import('./barracas').lerPersonalizacao> }

/** O acampamento guardado dentro do de outro membro (volta inteiro, no lugar dele, quando a party acaba). */
export interface Mescla { dono: string; grupo: string; regiao: string; x: number; y: number }

export type Compartilhado = NonNullable<AcampamentoDaFicha['compartilhado']>;
export type Cotas = Record<string, Record<string, number>>;

/** As barracas em volta da fogueira, na ordem em que os integrantes chegam. */
const LUGARES_DAS_BARRACAS: readonly Celula[] = [
  { x: 2, y: 0 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 2 }, { x: -2, y: 2 }, { x: 2, y: -2 }, { x: -2, y: -2 },
  ...[4, 6, 8].flatMap(r => Array.from({ length: r }, (_, i) => 2 * i - r).flatMap(x =>
    [{ x, y: -r }, { x: r, y: x }, { x: -x, y: r }, { x: -r, y: -x }])),
];

/** A chave de um item nas cotas (o livro raro e a peça com `ref` contam à parte). */
export const chaveDoItem = (i: { itemId: string; ref: string | null }): string => `${i.itemId}|${i.ref ?? ''}`;

export function garantirCompartilhado(a: AcampamentoDaFicha, grupo: string): Compartilhado {
  a.compartilhado ??= { grupo, usuarios: [] };
  a.compartilhado.grupo = grupo;
  return a.compartilhado;
}

export function nivelDe(a: AcampamentoDaFicha, chave: string): NivelDeAcesso {
  return a.compartilhado?.acessos?.[chave] ?? 'nenhum';
}

export function pode(a: AcampamentoDaFicha, chave: string, dono: boolean, oque: 'bau' | 'gestao'): boolean {
  if (dono) return true;
  const nivel = nivelDe(a, chave);
  return oque === 'bau' ? !!a.compartilhado?.mesclados?.includes(chave) : nivel === 'gestao';
}

/** Põe a barraca do integrante (se ainda não tem) no primeiro lugar livre em volta da fogueira. */
export function garantirBarraca(c: Compartilhado, chave: string, nome: string, livre: (c: Celula) => boolean = () => true): BarracaDoAcampamento | null {
  c.barracas ??= [];
  const ja = c.barracas.find((b) => b.dono === chave);
  if (ja) return ja;
  const usados = new Set(c.barracas.map((b) => `${String(b.dx)},${String(b.dy)}`));
  const lugar = LUGARES_DAS_BARRACAS.find((l) => !usados.has(`${String(l.x)},${String(l.y)}`) && livre(l));
  if (!lugar) return null;
  const barraca = { dono: chave, nome, dx: lugar.x, dy: lugar.y };
  c.barracas.push(barraca);
  return barraca;
}

export function definirAcesso(a: AcampamentoDaFicha, grupo: string, dono: { chave: string; nome: string }, membro: { chave: string; nome: string }, nivel: NivelDeAcesso): boolean {
  if (membro.chave === dono.chave) return false;
  if (nivel === 'bau' && !a.compartilhado?.mesclados?.includes(membro.chave)) return false;
  const c = garantirCompartilhado(a, grupo);
  const antes = nivelDe(a, membro.chave);
  if (antes === nivel) return false;
  c.acessos ??= {};
  if (nivel === 'nenhum') {
    c.acessos = semChave(c.acessos, membro.chave);
    if (c.contas) c.contas = semChave(c.contas, membro.chave);
    if (!c.mesclados?.includes(membro.chave)) tirarBarraca(c, membro.chave);
  } else {
    c.acessos[membro.chave] = nivel;
  }
  arrumarBarracaDoDono(c, dono.chave);
  return true;
}

/** Cópia do registro sem a chave (sem `delete` dinâmico). */
function semChave<T>(r: Record<string, T>, chave: string): Record<string, T> {
  return Object.fromEntries(Object.entries(r).filter(([k]) => k !== chave));
}

export function tirarBarraca(c: Compartilhado, chave: string): void {
  c.barracas = (c.barracas ?? []).filter((b) => b.dono !== chave);
}

/** Tira o membro da party do acampamento: acesso, barraca e mescla (a cota é separada à parte). */
export function tirarMembro(c: Compartilhado, chave: string, dono: string): void {
  if (c.contas) c.contas = semChave(c.contas, chave);
  if (c.acessos) {
    c.acessos = semChave(c.acessos, chave);
  }
  c.mesclados = (c.mesclados ?? []).filter((m) => m !== chave);
  tirarBarraca(c, chave);
  arrumarBarracaDoDono(c, dono);
}

export function barracasNoChao(a: AcampamentoDaFicha, dono: string, nomeDono: string): BarracaDoAcampamento[] {
  // A lista de acesso inclui gestores sem barraca. Só o dono e as contas mescladas ocupam vagas.
  const participantes = new Set([dono, ...(a.compartilhado?.mesclados ?? [])]);
  const salvas = a.compartilhado?.barracas ?? [];
  const barracas: BarracaDoAcampamento[] = [];
  const estilo = a.lonaDono;
  if (estilo) barracas.push({ dono, nome: nomeDono, dx: estilo.dx, dy: estilo.dy, estilo });
  for (const chave of participantes) {
    if (chave === dono && estilo) continue;
    const salva = salvas.find(b => b.dono === chave);
    if (salva) barracas.push(salva);
  }
  // Reconstitui vagas ausentes em acampamentos antigos sem alterar a ficha durante a leitura.
  const local = { grupo: '', usuarios: [], barracas };
  for (const chave of participantes) garantirBarraca(local, chave, chave === dono ? nomeDono : '');
  return barracas;
}

function arrumarBarracaDoDono(c: Compartilhado, dono: string): void {
  if ((c.barracas ?? []).every((b) => b.dono === dono)) {
    c.barracas = [];
    delete c.nomeParty;
  }
}

/** Quem tem algo neste acampamento além do dono: acesso, barraca, mescla ou cota no baú. */
export function membrosDoAcampamento(c: Compartilhado | undefined, dono: string): string[] {
  if (!c) return [];
  const todos = new Set([...Object.keys(c.acessos ?? {}), ...(c.barracas ?? []).map((b) => b.dono), ...(c.mesclados ?? []), ...Object.keys(c.cotas ?? {})]);
  todos.delete(dono);
  return [...todos];
}

/** Os integrantes com barraca além do dono alargam a barreira. */
export function raioDoAcampamento(a: AcampamentoDaFicha, regras: Balance['mundo']['acampamento']['party']): number {
  return regras.raioBase + regras.raioPorBarraca * (a.compartilhado?.mesclados?.length ?? 0);
}

/** Cada baú individual comporta dez mochilas. */
export const slotsDoBauPessoal = (capacidade: number): number => 10 * capacidade;

/** Tira do baú da party o que ainda é do membro (no máximo o que há) e apaga a cota dele. */
export function separarCota(c: Compartilhado, chave: string): ItemNaMochila[] {
  const cota = c.cotas?.[chave];
  if (!cota || !c.cotas || !c.bau) return [];
  c.cotas = semChave(c.cotas, chave);
  const saem: ItemNaMochila[] = [];
  for (const [k, qtd] of Object.entries(cota)) {
    let resta = qtd;
    for (const pilha of c.bau.itens) {
      if (resta <= 0) break;
      if (chaveDoItem(pilha) !== k) continue;
      const sai = Math.min(resta, pilha.qtd);
      pilha.qtd -= sai;
      resta -= sai;
      saem.push({ invId: '', itemId: pilha.itemId, qtd: sai, ref: pilha.ref });
    }
  }
  c.bau.itens = c.bau.itens.filter((i) => i.qtd > 0);
  return saem;
}
