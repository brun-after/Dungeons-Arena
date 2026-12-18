import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { armadilhaCobre, type Armadilha, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { chaoAVista } from '../world/geografia';
import { celulaDeParada } from '../world/movimento';
import { emRefugio } from '../world/refugio';
import { tiroLivre } from './linha-de-tiro';

const MINAS = 3;

/** O Riscador salta sobre uma fileira livre. A casa de pouso fica livre para o jogador persegui-lo. */
export function linhaDeMinas(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, fim: Celula): Celula[] | null {
  const dx = (fim.x - e.x) / MINAS, dy = (fim.y - e.y) / MINAS;
  if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.max(Math.abs(dx), Math.abs(dy)) !== 1) return null;
  if (!celulaDeParada(e, fim.x, fim.y, estado, ctx) || emRefugio(ctx.fase, fim.x, fim.y) || !tiroLivre(estado, ctx, e, fim)) return null;
  const linha: Celula[] = [];
  for (let i = 0; i < MINAS; i++) {
    const x = e.x + i * dx, y = e.y + i * dy;
    if (!chaoAVista(ctx.fase, x, y) || emRefugio(ctx.fase, x, y) || estado.armadilhas.some(a => armadilhaCobre(a, x, y))) return null;
    linha.push({ x, y });
  }
  return linha;
}

/** Entre os saltos válidos prioriza o que segue o arco em torno do alvo. */
export function pousoDoRiscador(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, desejado: Celula): Celula | null {
  let melhor: Celula | null = null;
  let distancia = Infinity;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    if (!dx && !dy) continue;
    const c = { x: e.x + MINAS * dx, y: e.y + MINAS * dy };
    const d = Math.hypot(c.x - desejado.x, c.y - desejado.y);
    if (d < distancia && linhaDeMinas(estado, ctx, e, c)) {
      melhor = c;
      distancia = d;
    }
  }
  return melhor;
}

/** As outras duas minas estouram no lugar. Só a pisada causa dano, controle e puxão. */
export function consumirFileira(estado: EstadoJogo, primeira: Armadilha, alvoId: string, removidas: Set<number>, saida: EventoSimulacao[]): void {
  if (primeira.fileira === undefined) return;
  for (const a of estado.armadilhas) {
    if (a.donoId !== primeira.donoId || a.fileira !== primeira.fileira || a.id === primeira.id || removidas.has(a.id)) continue;
    removidas.add(a.id);
    saida.push({ t: 'armadilhaDisparou', tick: estado.tick, donoId: a.donoId, armadilhaId: a.id, alvoId,
      x: a.x, y: a.y, habilidadeId: 'runa_do_medroso', runa: true, protegido: true, ...(a.elemento && { elemento: a.elemento }) });
  }
}
