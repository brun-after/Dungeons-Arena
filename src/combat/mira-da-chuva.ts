import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { relacao } from '../modos/relacao';
import { VETOR_DIR } from '../world/movimento';
import { celulaOcupada, chebyshev } from './geometria';
import { olharDe } from './orientacao';
import { alvoOfensivoValido } from './selecao-de-alvos';

export interface MiraDaChuva {
  desdeTick: number;
  ticksAteMaximo: number;
  alcance: number;
  raio: number;
}

export function pontoDaChuva(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, mira: MiraDaChuva): Celula {
  const origem = celulaOcupada(ator);
  const passo = Math.min(1, Math.max(0, (estado.tick - mira.desdeTick) / mira.ticksAteMaximo));
  const percorrido = Math.round(passo * mira.alcance);
  if (percorrido === 0) return origem;
  let alvo = ator.alvoSelecionado ? buscarEntidade(estado, ator.alvoSelecionado) : null;
  const inimigo = (e: Entidade) => relacao(ator, e, ctx.modo) === 'hostil' && alvoOfensivoValido(estado, ctx, ator, e);
  if (!alvo || chebyshev(origem, celulaOcupada(alvo)) > mira.alcance || !inimigo(alvo)) {
    alvo = null;
    let menor = Infinity;
    for (const e of vizinhosDe(estado, origem.x, origem.y, mira.alcance)) {
      const d = chebyshev(origem, celulaOcupada(e));
      if (d > mira.alcance || d > menor || (d === menor && alvo && alvo.id <= e.id)) continue;
      if (inimigo(e)) { alvo = e; menor = d; }
    }
  }
  if (alvo) {
    const destino = celulaOcupada(alvo), distancia = chebyshev(origem, destino);
    if (distancia <= percorrido) return destino;
    const k = percorrido / distancia;
    return { x: Math.round(origem.x + (destino.x - origem.x) * k), y: Math.round(origem.y + (destino.y - origem.y) * k) };
  }
  const [dx, dy] = VETOR_DIR[olharDe(ator)];
  const limiteX = dx > 0 ? ctx.fase.largura - 1 - origem.x : dx < 0 ? origem.x : Infinity;
  const limiteY = dy > 0 ? ctx.fase.altura - 1 - origem.y : dy < 0 ? origem.y : Infinity;
  const n = Math.min(percorrido, limiteX, limiteY);
  return { x: origem.x + dx * n, y: origem.y + dy * n };
}

/** A distância modifica apenas o dano direto das flechas. */
export function forcaDaChuva(origem: Celula, destino: Celula, alcance: number): number {
  const distancia = chebyshev(origem, destino);
  return 1 - .5 * Math.min(1, distancia / Math.max(1, Math.floor(alcance)));
}
