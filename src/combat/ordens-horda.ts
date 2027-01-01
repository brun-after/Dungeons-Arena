import type { EstadoJogo } from '../core/estado';
import { buscarEntidade } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { chebyshev } from './geometria';
import { tiroLivre } from './linha-de-tiro';
import { aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { contarHorda, aliadoProximo, mestre, premiar, servoReal, type EstadoDominio, type Formacao } from './dominio-mortos';

export function frontAtivo(e: Entidade, tick: number) {
  const inv = e.invocacao;
  return !!inv && inv.modo !== 'caster' && servoReal(e) && inv.ataquesRestantes !== undefined &&
    !inv.posto && (inv.nevoaAteTick ?? 0) <= tick && vivo(e);
}

/** Só valem lados opostos. Dois aliados empilhados não contam como um cerco. */
export function encurralado(s: EstadoJogo, alvo: Entidade, donoId?: string) {
  let lados: Entidade[] | undefined;
  for (const e of s.entidades) {
    const inv = e.invocacao;
    if (!inv || (donoId && inv.donoId !== donoId) || !frontAtivo(e,s.tick) || chebyshev(e,alvo) !== 1 ||
        (e.ia?.alvoId !== alvo.id && e.alvoSelecionado !== alvo.id && e.acao?.alvoId !== alvo.id)) continue;
    if (lados?.some(a => a.invocacao?.donoId === inv.donoId &&
      (a.x-alvo.x)*(e.x-alvo.x) + (a.y-alvo.y)*(e.y-alvo.y) < 0)) return true;
    (lados ??= []).push(e);
  }
  return false;
}

export function executarOrdem(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, modo: Formacao, h: EstadoDominio, saida: EventoSimulacao[]) {
  const protegido = modo === 'aliado' ? aliadoProximo(s,ctx,d) : d;
  if (!protegido) return;
  const servos = s.entidades.filter(e => e.invocacao?.donoId === d.id && vivo(e) && servoReal(e) && !e.invocacao.posto && d.posseId !== e.id);
  if (!servos.length) return;
  // Uma evasão exige que o servo tenha saído da área de um golpe já anunciado.
  for (const a of s.entidades) {
    const acao = a.acao;
    if (!acao || acao.impactoPrevistoTick <= s.tick || acao.impactoPrevistoTick > s.tick + ticksDe(3500) || !podeFerir(a,d,ctx.modo)) continue;
    const hab = ctx.conteudo.habilidades.get(acao.habilidadeId);
    if (!hab || hab.politicaImpacto !== 'area' || !hab.formulaDano) continue;
    const perigo = { x: acao.alvoX, y: acao.alvoY, raio: hab.raioArea, ate: acao.impactoPrevistoTick, inicio: s.tick };
    for (const e of servos) if (e.invocacao && chebyshev(e,perigo) <= perigo.raio) e.invocacao.perigoHorda = perigo;
  }
  if (modo === 'mestre' || modo === 'aliado') h.guardaAte = s.tick + ticksDe(4000);
  if ((h.especialEm ?? 0) > s.tick) return;
  const fronts = servos.filter(e => frontAtivo(e,s.tick));
  if ((modo === 'mestre' || modo === 'aliado') && !fronts.length) return;
  h.especialEm = s.tick + ticksDe(6000);
  for (const e of servos) {
    const inv = e.invocacao;
    if (!inv) continue;
    if (modo === 'livre') inv.correrAte = s.tick + ticksDe(2000);
    else if (inv.modo !== 'caster') inv.avancoAte = s.tick + ticksDe(1500);
    else if (modo === 'alvo') inv.conjurarAte = s.tick + ticksDe(4000);
  }
  if (modo !== 'aliado') return;
  for (const a of s.entidades) {
    if (!a.ia || a.invocacao || !vivo(a) || chebyshev(a,protegido) > 3 || !podeFerir(d,a,ctx.modo)) continue;
    if (a.ia.alvoId !== protegido.id && a.acao?.alvoId !== protegido.id) continue;
    const f = fronts.filter(e => (e.acao || e.ia?.modo === 'perseguindo') && chebyshev(e,a) <= 5 && tiroLivre(s,ctx,e,a,e)).sort((x,y)=>chebyshev(x,a)-chebyshev(y,a))[0];
    if (f) aplicarEfeito(s,ctx,a,construirEfeito('desafiado',{duracaoMs:1500,pct:0}),{ id:f.id,x:f.x,y:f.y },null,saida,false);
  }
}

export function sobPressao(e: Entidade, t: number) {
  const inv = e.invocacao;
  if (!inv) return;
  inv.atingidoEm = t;
  const a = e.acao;
  if (inv.modo !== 'caster' || !a || a.lancamentoTick <= t || inv.atrasouAcao === a.acaoId) return;
  inv.atrasouAcao = a.acaoId;
  a.lancamentoTick += ticksDe(300);
  a.impactoPrevistoTick += ticksDe(300);
  return true;
}

export function preparoDoCaster(e: Entidade, t: number) {
  const inv = e.invocacao;
  if (!inv?.conjurarAte || t >= inv.conjurarAte) return 1;
  delete inv.conjurarAte;
  return 1 / 1.4;
}
export function bonusProtegido(e: Entidade, t: number, acaoId: number) {
  const inv = e.invocacao;
  return inv && inv.atrasouAcao !== acaoId && t - (inv.atingidoEm ?? inv.criadoTick) >= ticksDe(2000) ? 1.2 : 1;
}

/** Um Front adjacente na direção do ataque cobre um único impacto direto por vez. */
export function guardaDoGolpe(s: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, autor: Entidade) {
  if (alvo.arquetipo !== 'jogador' || alvo.invocacao || !podeFerir(autor,alvo,ctx.modo)) return;
  let melhor: Entidade | undefined;
  for (const e of s.entidades) {
    const inv = e.invocacao;
    if (!inv || !frontAtivo(e,s.tick) || (inv.interceptarApos ?? 0) > s.tick || chebyshev(e,alvo) > 1 ||
      !podeFerir(autor,e,ctx.modo) || e === autor || e.efeitos.some(f => f.ateTick > s.tick &&
      (f.tipo === 'atordoar' || f.tipo === 'congelado' || f.tipo === 'imune_dano'))) continue;
    const d = buscarEntidade(s,inv.donoId);
    if (!d || !mestre(d) || !vivo(d) || d.posseId === e.id) continue;
    const protegido = d.formacaoHorda === 'mestre' ? d : d.formacaoHorda === 'aliado' ? aliadoProximo(s,ctx,d) : undefined;
    if (protegido !== alvo || !tiroLivre(s,ctx,e,alvo,e)) continue;
    if ((e.x-alvo.x)*(autor.x-alvo.x)+(e.y-alvo.y)*(autor.y-alvo.y) < 0) continue;
    if (!melhor || e.hp > melhor.hp || (e.hp === melhor.hp && e.id < melhor.id)) melhor = e;
  }
  return melhor;
}
export function premiarGuarda(s: EstadoJogo, e: Entidade, protegido: Entidade, letal: boolean) {
  const inv = e.invocacao;
  if (!inv) return;
  inv.interceptarApos = s.tick + ticksDe(1500);
  const d = buscarEntidade(s,inv.donoId);
  if (!d || !vivo(d)) return;
  contarHorda(d,s.tick,'interceptacoes');
  if (letal && protegido !== d) premiar(d,s.tick,'resgate',20,6000);
  else if ((d.dominioMortos?.guardaAte ?? -1) >= s.tick) premiar(d,s.tick,'interceptar',10,4000);
}
