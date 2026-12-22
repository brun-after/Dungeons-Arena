// 21/12/2026. A poção fica no chão. Cada corpo recebe seu próprio impulso, sem gastar cargas ao quicar.
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade, type ModoDeMovimento } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { relacao } from '../modos/relacao';
import { corpoCabe } from '../world/corpo';
import { passavel } from '../world/fase';
import { raioNoTerreno, rumoDe, rumoPretendido, velocidadeDeViagem } from '../world/movimento';
import { refugioProtege } from '../world/refugio';
import { desnivel, passaDesnivel } from '../world/relevo';
import { tiroLivre } from './linha-de-tiro';
import type { ParametrosMovimento } from './movimentos-dados';
import { emViagem } from './posto-dos-mortos';

export interface Trampolim extends Celula {
  id: number;
  donoId: string;
  desdeTick: number;
  ateTick: number;
  raio: number;
  alcance: number;
  impulsoTick?: number;
}

interface Rumo { dx: number; dy: number }

/** O mesmo alcance, relevo e velocidade do Salto de Guerra. O muro baixo pode ficar no meio, o alto limita o salto. */
export function trajetoriaDoSalto(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Rumo, alcance: number, extensao = 0) {
  const n = Math.hypot(r.dx, r.dy);
  if (!n) return null;
  const dx = r.dx / n, dy = r.dy / n;
  let destino: Celula | undefined;
  for (let k = 1; k <= alcance + extensao; k++) {
    const c = { x: Math.round(e.x + dx * k), y: Math.round(e.y + dy * k) };
    if (!passaDesnivel(ctx.balance.relevo, desnivel(ctx.fase, e, c), 'saltar')) break;
    if (passavel(ctx.fase, c.x, c.y) && corpoCabe(ctx.fase, c.x, c.y, raioNoTerreno(e, ctx))) destino = c;
  }
  if (!destino) return null;
  const b = ctx.balance.movimentoClasse;
  const corrida = velocidadeDeViagem(e, s, ctx) * (1 + b.viagemPct / 100);
  const pct = b.salto.velocidadeParadoPct + (b.salto.velocidadeMaxPct - b.salto.velocidadeParadoPct) * Math.min(1, extensao / Math.max(1, b.salto.extensao));
  return { ...destino, velocidade: Math.max(1, corrida * pct / 100) };
}

/** O lado mais afastado do centro, com o outro como alternativa se não houver onde pousar. */
function desviar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, t: Trampolim, rumo: Rumo | null) {
  const { dx, dy } = rumo ?? rumoDe(e.olhando ?? 'S');
  const lado = dx * (e.py - t.y) - dy * (e.px - t.x) < 0 ? -1 : 1;
  const angulo = lado * ctx.balance.movimentoClasse.trampolim.desvioGraus * Math.PI / 180;
  const cos = Math.cos(angulo), sen = Math.sin(angulo);
  const tentar = (seno: number) => trajetoriaDoSalto(s, ctx, e, { dx: dx * cos - dy * seno, dy: dx * seno + dy * cos }, t.alcance);
  return tentar(sen) ?? tentar(-sen);
}

function impulso(ctx: ContextoSimulacao, e: Entidade, t: Trampolim, desdeTick: number, voo: ReturnType<typeof trajetoriaDoSalto>): ModoDeMovimento {
  const ms = voo ? 1000 * Math.hypot(voo.x - e.px, voo.y - e.py) / voo.velocidade : ctx.balance.movimentoClasse.trampolim.verticalMs;
  e.waypoints = [];
  e.caminho = [];
  e.escalada = null;
  t.impulsoTick = desdeTick;
  return {
    tipo: 'salto', id: 'vestir_filo', trampolim: t.id, desdeTick, saltoAteTick: desdeTick + ticksDe(ms),
    partidaX: e.px, partidaY: e.py, ...(voo ?? { x: e.px, y: e.py, velocidade: 0 }),
  };
}

export function criarTrampolim(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, p: ParametrosMovimento, alcance: number, rumo: Rumo | null) {
  const t: Trampolim = {
    id: novoId(s), donoId: e.id, x: e.px, y: e.py, raio: p.raio, alcance,
    desdeTick: s.tick, ateTick: s.tick + ticksDe(p.duracaoMs),
  };
  (s.trampolins ??= []).push(t);
  const voo = rumo && trajetoriaDoSalto(s, ctx, e, rumo, alcance);
  return { ...impulso(ctx, e, t, s.tick, voo), saltoInicial: true };
}

const dentro = (e: Entidade, t: Trampolim) => Math.hypot(e.px - t.x, e.py - t.y) <= t.raio;

/** Guarda inclusive um toque curto dado no ar. O rumo escolhido vale no próximo contato com o chão. */
export function quicarDeNovo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: ModoDeMovimento): void {
  const t = s.trampolins?.find(a => a.id === m.trampolim);
  if (!t || t.ateTick <= s.tick + 1 || !dentro(e, t) || !e.movimentoClasse) return;
  const voo = m.rumoX || m.rumoY ? trajetoriaDoSalto(s, ctx, e, { dx: m.rumoX ?? 0, dy: m.rumoY ?? 0 }, t.alcance) : null;
  e.movimentoClasse.modo = impulso(ctx, e, t, s.tick + 1, voo);
}

export function processarTrampolins(s: EstadoJogo, ctx: ContextoSimulacao): void {
  if (!s.trampolins) return;
  s.trampolins = s.trampolins.filter(t => {
    const dono = buscarEntidade(s, t.donoId);
    if (!dono || !vivo(dono) || t.ateTick <= s.tick) return false;
    for (const e of vizinhosDe(s, t.x, t.y, t.raio)) {
      if (!vivo(e) || e.movimentoClasse?.modo || e.escalada || e.quedaPortal || e.bonecoAte || e.sono || !dentro(e, t)) continue;
      if (emViagem(e,s.tick) || e.invocacao?.posto || (e.invocacao?.nevoaAteTick ?? 0) > s.tick) continue;
      const lado = relacao(dono, e, ctx.modo);
      if (lado === 'neutro' || !tiroLivre(s, ctx, { x: Math.round(t.x), y: Math.round(t.y) }, e)) continue;
      const hostil = lado === 'hostil';
      if (hostil && (refugioProtege(s, ctx, dono, e) || e.arquetipo === 'boss'
        || e.efeitos.some(f => f.ateTick > s.tick && (f.tipo === 'imune_dano' || f.tipo === 'firme')))) continue;
      const rumo = rumoPretendido(e);
      const voo = hostil ? desviar(s, ctx, e, t, rumo) : rumo && trajetoriaDoSalto(s, ctx, e, rumo, t.alcance);
      if (hostil && !voo) continue;
      const mc = (e.movimentoClasse ??= { ativo: ctx.conteudo.movimentos.get(e.classeId ?? '')?.[0]?.id ?? '', cargas: {} });
      mc.modo = impulso(ctx, e, t, s.tick, voo);
    }
    return true;
  });
  if (!s.trampolins.length) delete s.trampolins;
}
