// O acampamento da party (06/12/2026, D-217). O acampamento continua na ficha do dono; o que é da party fica em
// `compartilhado`:
// - `acessos`: o que o dono liberou para cada membro (só o baú, ou o baú e a gestão). Sem acesso, o membro não abre
//   nem o baú nem o totem;
// - `cotas`: quanto de cada item cada um guardou no baú da party. Quem tira ou gasta usa primeiro a própria cota;
//   ao desfazer a party, cada um leva o que ainda é seu (`separarCota`). O que não está em cota nenhuma é do dono;
// - `barracas`: uma por integrante (o dono inclusive), em volta da fogueira. Cada barraca soma uma mochila ao baú
//   e alarga a barreira (`raioDoAcampamento`); dormir nela é descansar e acelera o estudo;
// - `mesclados`: os membros cujo acampamento foi guardado inteiro dentro deste (o deles leva `mesclado`).
// Puro: quem chama confere o grupo e a distância.

import type { Balance } from '../core/contexto';
import type { Celula } from '../core/comandos';
import type { Bolsa, ItemNaMochila } from '../entities/entidade';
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
  a.compartilhado ??= { grupo, usuarios: [], bau: { itens: [], ouro: 0 } };
  a.compartilhado.grupo = grupo;
  return a.compartilhado;
}

export function nivelDe(a: AcampamentoDaFicha, chave: string): NivelDeAcesso {
  return a.compartilhado?.acessos?.[chave] ?? 'nenhum';
}

/** O dono pode tudo; o membro, o que lhe foi liberado (a gestão inclui o baú). */
export function pode(a: AcampamentoDaFicha, chave: string, dono: boolean, oque: 'bau' | 'gestao'): boolean {
  if (dono) return true;
  const nivel = nivelDe(a, chave);
  return oque === 'bau' ? nivel !== 'nenhum' : nivel === 'gestao';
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

/**
 * O dono libera (ou tira) o acesso de um membro. Com acesso, o membro e o dono ganham barraca; sem nenhum membro com
 * acesso nem mesclado, as barracas saem. Devolve false se nada mudou.
 */
export function definirAcesso(a: AcampamentoDaFicha, grupo: string, dono: { chave: string; nome: string }, membro: { chave: string; nome: string }, nivel: NivelDeAcesso): boolean {
  if (membro.chave === dono.chave) return false;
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
    garantirBarraca(c, dono.chave, dono.nome);
    garantirBarraca(c, membro.chave, membro.nome);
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

/** A barraca do dono só existe enquanto há outro integrante. */
/**
 * 06/12/2026 (D-218): as barracas no chão: as da party e, sempre, a do dono (mesmo sozinho; sem party, ela fica no
 * primeiro lugar livre e não muda o baú nem a barreira, que crescem só com as barracas da party).
 */
export function barracasNoChao(a: AcampamentoDaFicha, dono: string, nomeDono: string): BarracaDoAcampamento[] {
  const daParty = a.compartilhado?.barracas ?? [];
  const estilo = a.lonaDono;
  if (estilo) return [{ dono, nome: nomeDono, dx: estilo.dx, dy: estilo.dy, estilo }, ...daParty.filter(b => b.dono !== dono)];
  if (daParty.some((b) => b.dono === dono)) return daParty;
  const usados = new Set(daParty.map((b) => `${String(b.dx)},${String(b.dy)}`));
  const lugar = LUGARES_DAS_BARRACAS.find((l) => !usados.has(`${String(l.x)},${String(l.y)}`));
  return lugar ? [{ dono, nome: nomeDono, dx: lugar.x, dy: lugar.y }, ...daParty] : daParty;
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
  const barracas = a.compartilhado?.barracas?.length ?? 0;
  return regras.raioBase + regras.raioPorBarraca * Math.max(0, barracas - 1);
}

/** O baú da party: duas mochilas, mais uma por barraca. */
export function slotsDoBauDaParty(a: AcampamentoDaFicha, capacidade: number): number {
  return capacidade * 2 + capacidade * (a.compartilhado?.barracas?.length ?? 0);
}

/** Quem guardou: soma à cota dele. */
export function registrarEntrada(c: Compartilhado, chave: string, item: { itemId: string; ref: string | null }, qtd: number): void {
  c.cotas ??= {};
  const minha = (c.cotas[chave] ??= {});
  const k = chaveDoItem(item);
  minha[k] = (minha[k] ?? 0) + qtd;
}

/** Quem tirou ou gastou: sai primeiro da própria cota, depois da dos outros (o que sobrar era do dono). */
export function registrarSaida(c: Compartilhado, chave: string, item: { itemId: string; ref: string | null }, qtd: number): void {
  if (!c.cotas) return;
  const k = chaveDoItem(item);
  let resta = qtd;
  for (const quem of [chave, ...Object.keys(c.cotas).filter((x) => x !== chave)]) {
    const cota = c.cotas[quem];
    const tem = cota?.[k] ?? 0;
    if (!cota || tem <= 0) continue;
    const sai = Math.min(tem, resta);
    cota[k] = tem - sai;
    resta -= sai;
    if (cota[k] === 0) c.cotas[quem] = semChave(cota, k);
    if (Object.keys(c.cotas[quem] ?? {}).length === 0) c.cotas = semChave(c.cotas, quem);
    if (resta <= 0) break;
  }
}

/** Tira do baú da party o que ainda é do membro (no máximo o que há) e apaga a cota dele. */
export function separarCota(c: Compartilhado, chave: string): ItemNaMochila[] {
  const cota = c.cotas?.[chave];
  if (!cota || !c.cotas) return [];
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

/** Quantas unidades do item há no baú da party. */
export function noBauDaParty(a: AcampamentoDaFicha, itemId: string): number {
  return (a.compartilhado?.bau.itens ?? []).reduce((n, i) => n + (i.itemId === itemId ? i.qtd : 0), 0);
}

/**
 * A manutenção do acampamento gasta da mochila de quem mantém e, no que faltar, do baú da party (descontando da cota
 * de quem gastou primeiro). Nada é gasto se as duas juntas não bastam.
 */
export function gastarParaManter(bolsa: Bolsa, a: AcampamentoDaFicha, chave: string, itemId: string, unidades: number): boolean {
  const naMochila = bolsa.mochila.reduce((n, i) => n + (i.itemId === itemId ? i.qtd : 0), 0);
  const c = a.compartilhado;
  if (naMochila + (c ? noBauDaParty(a, itemId) : 0) < unidades) return false;
  let resta = unidades;
  for (const i of bolsa.mochila) {
    if (i.itemId !== itemId || resta <= 0) continue;
    const sai = Math.min(resta, i.qtd);
    i.qtd -= sai;
    resta -= sai;
  }
  bolsa.mochila = bolsa.mochila.filter((i) => i.qtd > 0);
  if (resta > 0 && c) {
    for (const pilha of c.bau.itens) {
      if (pilha.itemId !== itemId || resta <= 0) continue;
      const sai = Math.min(resta, pilha.qtd);
      pilha.qtd -= sai;
      resta -= sai;
      registrarSaida(c, chave, pilha, sai);
    }
    c.bau.itens = c.bau.itens.filter((i) => i.qtd > 0);
  }
  return true;
}

/** Tem o bastante na mochila e no baú da party juntos? (para o totem dizer o que dá para fazer). */
export function temParaManter(bolsa: Bolsa, a: AcampamentoDaFicha, itemId: string, unidades: number): boolean {
  return bolsa.mochila.reduce((n, i) => n + (i.itemId === itemId ? i.qtd : 0), 0) + noBauDaParty(a, itemId) >= unidades;
}
