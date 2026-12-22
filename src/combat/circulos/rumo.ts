import { emViagem } from '../posto-dos-mortos';
import { dentroDoAcampamento } from '../../mundo/selos';
// Andar até o círculo escolhido (06/12/2026, D-215). Com o círculo do Alquimista como alvo e o básico automático
// ligado, quem está fora do alcance do básico anda até ter o centro dele no alcance; lá, o automático
// (combat/acao.ts > processarAutoAtaque) joga o frasco. Como o seguir alvo (combat/seguir-alvo.ts), o direcional e o
// `irPara` têm a vez e cancelam a caminhada até aquele círculo ser escolhido de novo. Puro e determinístico.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { pararMovimento, planejarCaminho } from '../../world/movimento';
import { alcanceDe } from '../acao';
import { celulaOcupada } from '../geometria';
import { habilidadeDoAtor } from '../perfil';
import { circuloMirado } from './nucleo';

const chebyshev = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Para a caminhada até o círculo (se andava por ela). */
function largar(e: Entidade): void {
  if (e.alquimia?.rumoCirculo === undefined) return;
  delete e.alquimia.rumoCirculo;
  pararMovimento(e);
}

/** O direcional ou o `irPara` (core/simulacao.ts): cancela a caminhada até o círculo escolhido. */
export function aoMoverAMaoNoCirculo(e: Entidade): void {
  const a = e.alquimia;
  if (a?.rumoCirculo === undefined) return;
  a.rumoCanceladoDe = a.rumoCirculo;
  delete a.rumoCirculo;
}

export function processarRumoAoCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    const a = e.alquimia;
    if (!a || emViagem(e, estado.tick) || (a.alvoCirculo === undefined && a.rumoCirculo === undefined)) continue;
    const c = vivo(e) && e.autoAtaque && !(ctx.modo.acampamento && dentroDoAcampamento(estado, e)) ? circuloMirado(estado, ctx, e) : undefined;
    const hab = c ? habilidadeDoAtor(ctx, e, e.ataqueBasico, estado.tick) : undefined;
    if (!c || !hab || a.rumoCanceladoDe === c.id) {
      largar(e);
      continue;
    }
    if (a.rumoCirculo !== undefined && a.rumoCirculo !== c.id) largar(e);
    if (e.direcao !== 'parado') continue;
    const centro = { x: c.x, y: c.y };
    if (chebyshev(celulaOcupada(e), centro) <= alcanceDe(ctx, e, hab, estado.tick)) {
      largar(e);
      continue;
    }
    // O círculo não sai do lugar: planeja uma vez e só replaneja se o caminho acabou antes do alcance.
    if (a.rumoCirculo === c.id && (e.caminho.length > 0 || e.waypoints.length > 0)) continue;
    if (planejarCaminho(e, centro, ctx, estado.tick, saida)) a.rumoCirculo = c.id;
    else delete a.rumoCirculo;
  }
}
