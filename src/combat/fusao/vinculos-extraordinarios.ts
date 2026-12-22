// 22/12/2026. Só o Pacto de Sangue e a Coroa do Inverno continuam depois do último pulso.
// Guardam ids e gerações para que uma nova vida não herde o vínculo da anterior.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { passavel } from '../../world/fase';
import { refugioProtege } from '../../world/refugio';
import { aplicarEfeito, lentidaoPct } from '../efeitos';
import { chebyshev } from '../geometria';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { aplicarDanoDerivado } from './dano-derivado';
import { sinalExtraordinario } from './extraordinarias';

export interface PactoDeSangue {
  atorId: string;
  geracao: number;
  vitimaId: string;
  geracaoVitima: number;
  aliadoId: string;
  geracaoAliado: number;
  ateTick: number;
  restante: number;
  fracao: number;
}

export interface CoroaDoInverno extends Celula {
  atorId: string;
  geracao: number;
  raio: number;
  ateTick: number;
  atingidos: string[];
}

/** Cada ramo recebe apenas uma parcela do dano real da presa, sem repetir a raiz, o dreno ou os efeitos da arma. */
export function ramificarFloresta(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, presa: Entidade, acaoId: number, dano: number, saida: EventoSimulacao[]): void {
  const r = ctx.balance.alquimia.extraordinarias.floresta;
  // Raízes de terra também erguem duas pedras laterais no primeiro impacto. A própria
  // raiz passa por baixo dessas pedras nos pulsos seguintes. Os outros obstáculos continuam válidos.
  const campos = st.camposTaticos;
  const externos = campos?.filter(c => c.tipo !== 'muralha' || c.elemento !== 'terra' || c.acaoId !== acaoId || c.donoId !== ator.id);
  const visao = externos && externos.length !== campos?.length ? { ...st, camposTaticos: externos } : st;
  const ramos = vizinhosDe(st, presa.x, presa.y, r.raio)
    .filter(e => e !== presa && vivo(e) && chebyshev(presa, e) <= r.raio && podeFerir(ator, e, ctx.modo)
      && !refugioProtege(st, ctx, ator, e) && tiroLivre(visao, ctx, presa, e))
    .sort((a, b) => chebyshev(presa, a) - chebyshev(presa, b) || (a.id < b.id ? -1 : 1));
  for (const alvo of ramos.slice(0, r.alvos)) {
    aplicarDanoDerivado(st, ctx, ator, alvo, dano * r.danoPct / 100, saida);
    sinalExtraordinario(saida, st.tick, ator, 'floresta', 'impacto', presa, alvo, ctx.balance.alquimia.fenomeno.pulsoMs, r.raio);
  }
}

// As duas pontas do fio são a vítima da lâmina e o aliado curado.
function fioLivre(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, vitima: Entidade, aliado: Entidade): boolean {
  return vivo(ator) && vivo(aliado) && ator !== aliado && !ator.invocacao && podeAjudar(ator, aliado, ctx.modo)
    && podeFerir(ator, vitima, ctx.modo) && !refugioProtege(st, ctx, ator, vitima)
    && chebyshev(vitima, aliado) <= ctx.balance.alquimia.extraordinarias.pacto.alcance && tiroLivre(st, ctx, vitima, aliado);
}

export function iniciarPacto(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, vitima: Entidade, aliado: Entidade, saida: EventoSimulacao[]): void {
  if (!vivo(vitima) || !fioLivre(st, ctx, ator, vitima, aliado)) return;
  const r = ctx.balance.alquimia.extraordinarias.pacto;
  const restante = Math.floor(aliado.hpMax * r.tetoPct / 100);
  if (restante <= 0) return;
  // Uma salva com a mesma lâmina não multiplica a cura por golpe.
  if (st.pactosDeSangue?.some(p => p.atorId === ator.id && p.vitimaId === vitima.id && p.ateTick > st.tick)) return;
  (st.pactosDeSangue ??= []).push({
    atorId: ator.id, geracao: ator.geracao, vitimaId: vitima.id, geracaoVitima: vitima.geracao,
    aliadoId: aliado.id, geracaoAliado: aliado.geracao, ateTick: st.tick + ticksDe(r.duracaoMs), restante, fracao: 0,
  });
  sinalExtraordinario(saida, st.tick, ator, 'pacto', 'inicio', vitima, aliado, r.duracaoMs);
}

function manterPacto(st: EstadoJogo, ctx: ContextoSimulacao, p: PactoDeSangue, saida: EventoSimulacao[], dano = 0): boolean {
  const ator = buscarEntidade(st, p.atorId);
  const vitima = buscarEntidade(st, p.vitimaId);
  const aliado = buscarEntidade(st, p.aliadoId);
  if (!ator || !vitima || !aliado || ator.geracao !== p.geracao || vitima.geracao !== p.geracaoVitima || aliado.geracao !== p.geracaoAliado) return false;
  const r = ctx.balance.alquimia;
  if (st.tick < p.ateTick && fioLivre(st, ctx, ator, vitima, aliado)) {
    // Cada golpe pequeno contribui para a próxima unidade de vida. O excesso de cura não fica guardado.
    if (dano > 0) {
      const centesimos = p.fracao + dano * r.extraordinarias.pacto.curaPct;
      const valor = Math.min(p.restante, Math.floor(centesimos / 100));
      p.fracao = centesimos % 100;
      if (valor > 0 && aliado.hp < aliado.hpMax) {
        const antes = aliado.hp;
        aplicarEfeito(st, ctx, aliado, construirEfeito('cura', { valor }), ator, null, saida);
        const cura = aliado.hp - antes;
        p.restante -= cura;
        if (cura > 0) sinalExtraordinario(saida, st.tick, ator, 'pacto', 'impacto', vitima, aliado, r.fenomeno.pulsoMs);
      }
    }
    if (p.restante > 0 && vivo(vitima)) return true;
  }
  sinalExtraordinario(saida, st.tick, ator, 'pacto', 'fim', vitima, aliado, r.fenomeno.pulsoMs);
  return false;
}

/** Chamado após o golpe direto, com a perda de vida efetiva, inclusive no golpe letal. */
export function alimentarPacto(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, vitima: Entidade, dano: number, saida: EventoSimulacao[]): void {
  if (!st.pactosDeSangue || ator.invocacao || dano <= 0) return;
  const i = st.pactosDeSangue.findIndex(p => p.atorId === ator.id && p.vitimaId === vitima.id);
  const p = st.pactosDeSangue[i];
  if (p && !manterPacto(st, ctx, p, saida, dano)) {
    st.pactosDeSangue.splice(i, 1);
    if (!st.pactosDeSangue.length) delete st.pactosDeSangue;
  }
}

export function fixarCoroa(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, centro: Celula, raio: number, saida: EventoSimulacao[]): void {
  const r = ctx.balance.alquimia.extraordinarias.coroa;
  (st.coroasDoInverno ??= []).push({
    x: centro.x, y: centro.y, raio, atorId: ator.id, geracao: ator.geracao, ateTick: st.tick + ticksDe(r.duracaoMs), atingidos: [],
  });
  sinalExtraordinario(saida, st.tick, ator, 'coroa', 'inicio', centro, centro, r.duracaoMs, raio);
}

function manterCoroa(st: EstadoJogo, ctx: ContextoSimulacao, c: CoroaDoInverno, saida: EventoSimulacao[]): boolean {
  const ator = buscarEntidade(st, c.atorId);
  if (!ator || ator.geracao !== c.geracao) return false;
  const r = ctx.balance.alquimia.extraordinarias.coroa;
  const pulsoMs = ctx.balance.alquimia.fenomeno.pulsoMs;
  if (st.tick >= c.ateTick || !vivo(ator)) {
    sinalExtraordinario(saida, st.tick, ator, 'coroa', 'fim', c, c, pulsoMs, c.raio);
    return false;
  }
  // A distância de Chebyshev reproduz exatamente a figura 'aro' do último pulso. O centro não segue o dono.
  for (const e of vizinhosDe(st, c.x, c.y, c.raio)) {
    if (!vivo(e) || chebyshev(c, e) !== c.raio || c.atingidos.includes(e.id) || !passavel(ctx.fase, e.x, e.y)
      || !podeFerir(ator, e, ctx.modo) || refugioProtege(st, ctx, ator, e)) continue;
    c.atingidos.push(e.id);
    if (lentidaoPct(e, st.tick) >= r.lentidaoPct) continue;
    aplicarEfeito(st, ctx, e, construirEfeito('resfriado', { duracaoMs: r.lentidaoMs, pct: r.lentidaoPct }), ator, null, saida);
    sinalExtraordinario(saida, st.tick, ator, 'coroa', 'impacto', c, e, pulsoMs, c.raio);
  }
  return true;
}

/** O pacto pode se romper entre golpes. A coroa só reage enquanto o aro permanecer no chão. */
export function atualizarVinculosExtraordinarios(st: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (st.pactosDeSangue) {
    st.pactosDeSangue = st.pactosDeSangue.filter(p => manterPacto(st, ctx, p, saida));
    if (!st.pactosDeSangue.length) delete st.pactosDeSangue;
  }
  if (st.coroasDoInverno) {
    st.coroasDoInverno = st.coroasDoInverno.filter(c => manterCoroa(st, ctx, c, saida));
    if (!st.coroasDoInverno.length) delete st.coroasDoInverno;
  }
}
