import { ehAnimal } from '../combat/druida/dados';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import receitas from '../data/pocoes.json';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir, relacao } from '../modos/relacao';
import { linhaLivre } from '../world/corpo';

export type ReceitaPocao = (typeof receitas)[number];
export const receitasPocoes: ReadonlyMap<string, ReceitaPocao> = new Map(receitas.map((r) => [r.itemId, r]));

export function alvosPocao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: ReceitaPocao | undefined, id?: string): Entidade[] {
  if (!r || r.alvo === 'proprio') return [e];
  const distancia = (a: Entidade) => (a.x - e.x) ** 2 + (a.y - e.y) ** 2;
  return estado.entidades.filter((a) => {
    if (a === e || !vivo(a) || distancia(a) > r.raio ** 2) return false;
    if (r.alvo === 'hostil') {
      if (a.id !== id || a.invisivelAteTick > estado.tick || !podeFerir(e, a, ctx.modo)) return false;
    } else if (relacao(e, a, ctx.modo) !== 'aliado') return false;
    return linhaLivre(ctx.fase, e, a, 0.1, (x, y) => !!ctx.fase.obstaculos?.[y * ctx.fase.largura + x]);
  }).sort((a, b) => distancia(a) - distancia(b) || (a.id < b.id ? -1 : 1));
}

/** O modo temporário usa o pouso e as interrupções da classe, sem trocar sua habilidade ou gastar cargas. */
export function ativarForma(e: Entidade, r: ReceitaPocao, tick: number): boolean {
  const tipo = r.especial;
  const ateTick = tick + ticksDe(r.duracaoMs);
  if (ehAnimal(tipo)) {
    e.formaPocao = { animal: tipo, ateTick };
  } else if (tipo === 'voo' || tipo === 'camuflado') {
    const atual = e.movimentoClasse?.modo;
    if (atual && (atual.tipo !== tipo || (atual.ateTick ?? Infinity) >= ateTick)) return false;
    (e.movimentoClasse ??= { ativo: '', cargas: {} }).modo = {
      tipo, id: r.itemId, desdeTick: tick, ateTick, ...(tipo === 'camuflado' ? { lentidaoPct: 20 } : { semBuff: true }),
    };
  }
  return true;
}
