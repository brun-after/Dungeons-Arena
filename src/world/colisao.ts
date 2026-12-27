// Colisão contra entidades (§2.3), resolvida na integração do movimento. Marco 26 (D-104): o corpo é redondo
// (world/movimento.ts); a célula de cada entidade ainda conta para as escolhas da IA e do spawner.

import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import { montadoNoDruida, type Entidade } from '../entities/entidade';

/** `fantasma` (§2.8): presença do efeito; os expirados saem na etapa 4 de cada tick. */
// Marco 22: o falcão voa e não ocupa célula.
const semColisao = (e: Entidade) => montadoNoDruida(e) || e.efeitos.some((f) => REGISTRO_EFEITOS[f.tipo].semColisao);

/** Regras de colisão do modo (§2.3, itens 8 e 9). Vêm de dados. */
export interface RegrasColisao {
  jogadorBloqueiaJogador: boolean;
  jogadorBloqueiaInimigo: boolean;
}

/**
 * Se `a` e `b` não podem dividir uma célula. Segue a ordem da §2.3; os itens que dependem de
 * sistemas ainda inexistentes (escondida, fantasma, fora de combate, invocação aliada) entram
 * com esses sistemas. A comparação de célula (item 4) é feita por quem chama.
 */
export function bloqueia(a: Entidade, b: Entidade, regras: RegrasColisao): boolean {
  if ((a.id.startsWith('sino-') || b.id.startsWith('sino-')) && a.expedicaoSino!==b.expedicaoSino) return false;
  if (a.id === b.id) return false; // 1
  if (semColisao(a) || semColisao(b)) return false; // `fantasma` (§2.8, marco 8A)
  if ((a.tipo === 'jogador' && a.hp <= 0) || (b.tipo === 'jogador' && b.hp <= 0)) return false; // 3
  if (a.tipo === 'avatar' || b.tipo === 'avatar') return true; // 5
  // Marco 10A-3: invocação não bloqueia aliado da própria equipe (§2.9).
  if ((a.invocacao || b.invocacao) && a.equipe === b.equipe) return false;
  const jogadores = Number(a.tipo === 'jogador') + Number(b.tipo === 'jogador');
  const inimigos = Number(a.tipo === 'inimigo') + Number(b.tipo === 'inimigo');
  if (jogadores === 2) return regras.jogadorBloqueiaJogador; // 8
  if (jogadores === 1 && inimigos === 1) return regras.jogadorBloqueiaInimigo; // 9
  if (inimigos === 2) return true; // 10
  return false;
}

export function reservaCelula(e: Entidade, x: number, y: number): boolean {
  return e.x === x && e.y === y;
}

/** A célula está livre para `quem`, considerando as reservas de todas as outras entidades? */
export function celulaLivrePara(
  quem: Entidade,
  x: number,
  y: number,
  entidades: readonly Entidade[],
  regras: RegrasColisao,
): boolean {
  for (const outra of entidades) {
    if (reservaCelula(outra, x, y) && bloqueia(quem, outra, regras)) return false;
  }
  return true;
}

/**
 * Ordem de processamento do tick: IDs estáveis, começando num ponto que gira a cada tick.
 * Nenhuma entidade tem prioridade fixa por ordem de entrada ou por ser o criador (§2.3).
 */
// Marco 54 (26/11/2026, D-207): o tique pede a ordem várias vezes (IA, ação, movimento, objetos, portas, efeitos), e
// com centenas de entidades ordenar por id cada vez pesava. A última ordem fica guardada por lista; vale de novo se a
// lista tem exatamente os mesmos objetos (a ordem por id só depende deles) e o tique é o mesmo.
// 27/12/2026 (D-257): a conferência é posição por posição (a lista quase nunca muda no meio do tique), e a ordem sai sem
// cópia: ninguém a altera.
interface OrdemGuardada {
  tick: number;
  membros: readonly object[];
  ordem: readonly object[];
}
const ORDENS = new WeakMap<readonly object[], OrdemGuardada>();

export function ordemRotativa<T extends { id: string }>(itens: readonly T[], tick: number): readonly T[] {
  const g = ORDENS.get(itens);
  if (g && g.tick === tick && mesmosMembros(g.membros, itens)) return g.ordem as readonly T[];
  const ordem = ordemRotativaSemGuardar(itens, tick);
  if (itens.length >= 64) ORDENS.set(itens, { tick, membros: [...itens], ordem });
  return ordem;
}

function mesmosMembros(a: readonly object[], b: readonly object[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function ordemRotativaSemGuardar<T extends { id: string }>(itens: readonly T[], tick: number): T[] {
  const ordenados = [...itens].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (ordenados.length === 0) return ordenados;
  const inicio = tick % ordenados.length;
  return [...ordenados.slice(inicio), ...ordenados.slice(0, inicio)];
}
