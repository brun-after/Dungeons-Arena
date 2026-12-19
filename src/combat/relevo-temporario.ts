import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { novoId, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { reservaCelula } from '../world/colisao';
import { passavel } from '../world/fase';
import { muralhaEm } from './tatica';

export function anelDePedra(centro: Celula, raio: number): Celula[] {
  const pontos: Celula[] = [];
  for (let y = -raio; y <= raio; y++) for (let x = -raio; x <= raio; x++) {
    if (Math.round(Math.hypot(x, y)) === raio) pontos.push({ x: centro.x + x, y: centro.y + y });
  }
  return pontos;
}

/** A malha e a barreira nascem da mesma célula. Evita ocupar corpos em trânsito, portas e saídas. */
export function erguerRelevo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, habilidadeId: string, acaoId: number, pontos: readonly Celula[], cerco = false): void {
  const campos = estado.camposTaticos ??= [];
  if (campos.some(c => c.acaoId === acaoId && c.tipo === 'muralha')) return;
  let vagas = (cerco ? 32 : ctx.balance.tatica.tetoCampos) - campos.filter(c => c.tipo === 'muralha' && c.donoId === ator.id && c.ateTick > estado.tick).length;
  const fase = ctx.fase;
  for (const { x, y } of pontos) {
    if (vagas <= 0) break;
    const ocupa = (p: Celula) => p.x === x && p.y === y;
    if (!passavel(fase, x, y) || muralhaEm(estado, x, y) || fase.spawns.some(ocupa)
      || fase.portasInternas.some(p => ocupa(p.a) || ocupa(p.b))
      || estado.objetos.some(o => ocupa(o) && o.tipo !== 'quebravel' && o.tipo !== 'coleta')
      || estado.entidades.some(e => vivo(e) && (reservaCelula(e, x, y) || Math.hypot(e.px - x, e.py - y) < 0.85))) continue;
    campos.push({ id: novoId(estado), tipo: 'muralha', elemento: 'terra', habilidadeId, acaoId,
      x, y, donoId: ator.id, equipe: ator.equipe, raio: 0, efeito: null,
      proximoPulso: estado.tick, intervaloTicks: 0, ateTick: estado.tick + ticksDe(cerco ? 4000 : 3000) });
    vagas--;
  }
}

export function moldarTerra(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, habilidadeId: string, acaoId: number, centro: Celula, raio = 1): void {
  // A proteção própria deixa espaço para o conjurador sair do centro.
  const minimo = ator.x === centro.x && ator.y === centro.y ? 2 : 1;
  const r = Math.min(3, Math.max(minimo, Math.round(raio)));
  const pontos = [{ x: centro.x - r, y: centro.y }, { x: centro.x + r, y: centro.y },
    { x: centro.x, y: centro.y - r }, { x: centro.x, y: centro.y + r }];
  erguerRelevo(estado, ctx, ator, habilidadeId, acaoId, pontos);
}
