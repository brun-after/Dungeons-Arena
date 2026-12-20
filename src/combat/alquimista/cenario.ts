import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import { tiroLivre } from '../linha-de-tiro';
import { quebrarEm } from '../quebraveis';
import { contem, type Preparo } from './tipos';

export function distanciaAoFio(p: Celula, a: Celula, b: Celula): number {
  const x = b.x - a.x, y = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x*x + y*y || 1)));
  return Math.hypot(p.x - a.x - x*t, p.y - a.y - y*t);
}

/** Usa o centro real da explosão ou a faixa da ultimate. Só a linha de tiro parte da célula arredondada. */
export function quebrarNaDetonacao(s: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, mistura: Preparo,
  inicio: Celula, raio: number, saida: EventoSimulacao[], fim: Celula = inicio) {
  // No Mundo uma fonte natural pode existir apenas na grade de obstáculos.
  if (!s.objetos.length && !ctx.modo.acampamento) return;
  const origem = { x: Math.round(inicio.x), y: Math.round(inicio.y) };
  const x0 = Math.max(0, Math.ceil(Math.min(inicio.x, fim.x) - raio));
  const y0 = Math.max(0, Math.ceil(Math.min(inicio.y, fim.y) - raio));
  const x1 = Math.min(ctx.fase.largura - 1, Math.floor(Math.max(inicio.x, fim.x) + raio));
  const y1 = Math.min(ctx.fase.altura - 1, Math.floor(Math.max(inicio.y, fim.y) + raio));
  const celulas: Celula[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const p = { x, y };
    const distancia = inicio === fim ? Math.hypot(x - inicio.x, y - inicio.y) : distanciaAoFio(p, inicio, fim);
    if (distancia <= raio && tiroLivre(s, ctx, origem, p)) celulas.push(p);
  }
  const elemento = contem(mistura, 'fulminato') ? 'fogo' : contem(mistura, 'oleo') ? 'gelo' : 'fisico';
  quebrarEm(s, ctx, celulas, ator, saida, elemento);
}
