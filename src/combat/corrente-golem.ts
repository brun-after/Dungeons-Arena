import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { posicionar, type Entidade } from '../entities/entidade';
import { invalidarVizinhanca } from '../entities/vizinhanca';
import { linhaLivre } from '../world/corpo';
import { pararMovimento } from '../world/movimento';
import { acaoBloqueada, movimentoBloqueado } from './efeitos';
import type { Golem } from './mago';
import { muralhaEm } from './tatica';

function livre(estado: EstadoJogo, ctx: ContextoSimulacao, de: Celula, ate: Celula) {
  return linhaLivre(ctx.fase,de,ate,ctx.balance.movimento.raioCorpo,(x,y) => !!muralhaEm(estado,x,y));
}

// Visita cada inimigo visível antes de repetir. Sem outro destino, permanece
// materializado junto da vítima até ela sair do alcance das descargas.
export function iniciarCorrente(estado: EstadoJogo, ctx: ContextoSimulacao, g: Golem, corpo: Entidade, alvos: Entidade[]) {
  const r = ctx.balance.mago.forja;
  if (!alvos.length || acaoBloqueada(corpo,estado.tick,'magico') ||
    (g.dash && estado.tick < g.dash.tick + ticksDe(r.dashMs))) return false;
  const visitados = g.visitados ?? [];
  const opcoes = alvos.filter(e => (alvos.length === 1 || e.id !== g.dash?.alvoId) &&
    Math.hypot(e.px-g.x,e.py-g.y) >= (alvos.length === 1 ? r.dashMin : .4));
  // Em empate vale a distância, já ordenada pela busca.
  opcoes.sort((a,b) => visitados.indexOf(a.id)-visitados.indexOf(b.id));
  for (const alvo of opcoes) {
    const dx = alvo.px-g.x, dy = alvo.py-g.y;
    const d = Math.hypot(dx,dy);
    const fim = { x: alvo.px+dx/d*.8, y: alvo.py+dy/d*.8 };
    if (!livre(estado,ctx,g,fim)) {
      // Contra a parede, não atravesse o cenário para reaparecer.
      fim.x = alvo.px;
      fim.y = alvo.py;
      if (!livre(estado,ctx,g,fim)) continue;
    }
    g.visitados = visitados.filter(id => id !== alvo.id && alvos.some(e => e.id === id));
    g.visitados.push(alvo.id);
    g.dash = { x:g.x, y:g.y, tick:estado.tick, ateTick:estado.tick+ticksDe(r.travessiaMs),
      alvoId:alvo.id, fimX:fim.x, fimY:fim.y, atingidos:[] };
    g.direcao = Math.atan2(dy,dx);
    delete g.cadeia;
    pararMovimento(corpo);
    return true;
  }
  return false;
}

// A colisão cobre o trecho percorrido neste tick por inteiro. Cada corpo
// pode cruzar o raio em vários ticks consecutivos, mas sofre um único golpe.
export function avancarCorrente(estado: EstadoJogo, ctx: ContextoSimulacao, g: Golem, corpo: Entidade, proximos: Entidade[]) {
  const c = g.dash;
  if (!c || estado.tick >= c.ateTick) return [];
  const u = (estado.tick-c.tick+1)/(c.ateTick-c.tick);
  const p = { x:c.x+(c.fimX-c.x)*u, y:c.y+(c.fimY-c.y)*u };
  if (movimentoBloqueado(corpo,estado.tick) || acaoBloqueada(corpo,estado.tick,'magico') || !livre(estado,ctx,g,p)) {
    c.ateTick = estado.tick;
    c.fimX = g.x;
    c.fimY = g.y;
    return [];
  }
  const dx = p.x-g.x, dy = p.y-g.y;
  const comprimento2 = Math.max(1e-9,dx*dx+dy*dy);
  const vitimas = proximos.filter(e => {
    if (c.atingidos.includes(e.id)) return false;
    const x = e.px-g.x, y = e.py-g.y;
    const t = Math.min(1,Math.max(0,(x*dx+y*dy)/comprimento2));
    if (Math.hypot(x-t*dx,y-t*dy) > ctx.balance.mago.forja.raioCorrente) return false;
    c.atingidos.push(e.id);
    return true;
  });
  posicionar(corpo,p.x,p.y);
  invalidarVizinhanca(estado);
  g.x = p.x;
  g.y = p.y;
  g.movimento = estado.tick;
  g.busca = c.ateTick;
  return vitimas;
}
