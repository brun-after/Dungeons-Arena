// D-251 (26/12/2026): a Linha do Espelho, o X do Arqueiro (no lugar da Camuflagem). Um véu de quatro células de largura se
// ergue bem perto dele, atravessado no caminho do tiro: em combate, entre ele e o alvo; fora dele, para onde o mouse
// aponta (até a D-253 nascia a quatro células, do lado oposto ao alvo). O projétil dele ou de um aliado que passa pela
// faixa vira dois, lado a lado, cada um com 60% da força. A aparência e o rumo não mudam, e cada projétil só se dobra uma
// vez. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, copiarProjetil, novoId, type EstadoJogo, type Projetil } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import type { LinhaEncantada } from '../entities/movimento-estado';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { pontoEm } from './entrega/rota';

export interface EspelhoNoAr { dono: Entidade; linha: LinhaEncantada }

type Vetor = { dx: number; dy: number };

/** O que o X sabe na hora de escolher o lugar. */
export interface PedidoDeEspelho {
  /** Em combate, vale o alvo; fora dele, o rumo pedido. */
  lutando: boolean;
  /** Para onde o mouse aponta (null: sem mouse no mapa nem direcional). */
  pedido: Vetor | null;
  /** O rumo para longe de quem o persegue (null: ninguém). */
  fuga: Vetor | null;
  /** Para onde o corpo anda ou olha. */
  frente: Vetor;
}

/**
 * Onde ela nasce (D-253, 26/12/2026): em combate, entre ele e o alvo (sem alvo escolhido, quem o persegue mais de perto);
 * fora dele, para onde o mouse aponta. Sem mouse, valem o alvo escolhido e, por fim, a frente do corpo. Com o alvo colado,
 * ela encurta para continuar entre os dois.
 */
export function lugarDoEspelho(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: PedidoDeEspelho): { rumo: Vetor; distancia: number } {
  const { distancia } = ctx.balance.movimentoClasse.espelho;
  const escolhido = e.alvoSelecionado ? buscarEntidade(estado, e.alvoSelecionado) : undefined;
  const alvo = escolhido && vivo(escolhido) && podeFerir(e, escolhido, ctx.modo) ? escolhido : null;
  const ate = alvo && { dx: alvo.px - e.px, dy: alvo.py - e.py };
  const longe = ate ? Math.hypot(ate.dx, ate.dy) : 0;
  if (ate && longe > 1e-3 && (o.lutando || !o.pedido)) return { rumo: unitario(ate), distancia: Math.min(distancia, longe / 2) };
  const contra = o.lutando && o.fuga ? { dx: -o.fuga.dx, dy: -o.fuga.dy } : null;
  return { rumo: unitario(contra ?? o.pedido ?? o.frente), distancia };
}

function unitario(v: Vetor): Vetor {
  const d = Math.hypot(v.dx, v.dy) || 1;
  return { dx: v.dx / d, dy: v.dy / d };
}

/** A faixa a `distancia` células de `e` no rumo dado, atravessada: a fila corre na perpendicular dele. */
export function estenderEspelho(
  ctx: ContextoSimulacao, e: Entidade, rumo: { dx: number; dy: number }, distancia: number, tick: number, duracaoMs: number,
): LinhaEncantada {
  return {
    x: e.px + rumo.dx * distancia, y: e.py + rumo.dy * distancia,
    dirX: rumo.dx, dirY: rumo.dy, celulas: ctx.balance.movimentoClasse.espelho.celulas,
    desdeTick: tick, ateTick: tick + ticksDe(duracaoMs),
  };
}

/** As faixas de pé neste tique; null sem nenhuma (o caso de quase sempre). */
export function espelhosNoAr(estado: EstadoJogo): EspelhoNoAr[] | null {
  if (estado.projeteis.length === 0) return null;
  let lista: EspelhoNoAr[] | null = null;
  for (const dono of estado.entidades) {
    const linha = dono.movimentoClasse?.linha;
    if (linha && linha.ateTick > estado.tick && vivo(dono)) (lista ??= []).push({ dono, linha });
  }
  return lista;
}

/** O trecho de (ax, ay) a (bx, by) passa por dentro da faixa (`meioFundo` para cada lado do véu)? */
export function cruzaEspelho(l: LinhaEncantada, meioFundo: number, ax: number, ay: number, bx: number, by: number): boolean {
  // No referencial da faixa: `s` é o fundo (no rumo) e `u`, o comprimento (na fila de células).
  const s0 = (ax - l.x) * l.dirX + (ay - l.y) * l.dirY;
  const s1 = (bx - l.x) * l.dirX + (by - l.y) * l.dirY;
  const u0 = (ay - l.y) * l.dirX - (ax - l.x) * l.dirY;
  const u1 = (by - l.y) * l.dirX - (bx - l.x) * l.dirY;
  let de = 0, ate = 1;
  for (const [a, b, meio] of [[s0, s1, meioFundo], [u0, u1, l.celulas / 2]] as const) {
    const d = b - a;
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(a) > meio) return false;
      continue;
    }
    const t1 = (-meio - a) / d, t2 = (meio - a) / d;
    de = Math.max(de, Math.min(t1, t2));
    ate = Math.min(ate, Math.max(t1, t2));
  }
  return de <= ate;
}

/** Onde o projétil estará depois de andar `distancia` (a rota da entrega ou a reta). */
function adiante(p: Projetil, distancia: number): { x: number; y: number } {
  if (!p.rota) return { x: p.x + p.dirX * distancia, y: p.y + p.dirY * distancia };
  return pontoEm(p.rota, Math.min(1, (p.t ?? 0) + distancia / Math.max(1e-6, p.rota.comp)));
}

/** Desloca o projétil (e a rota dele) para o lado, sem mudar o rumo. */
function afastar(p: Projetil, dx: number, dy: number): void {
  p.x += dx;
  p.y += dy;
  if (p.rota) p.rota = { ...p.rota, ox: p.rota.ox + dx, oy: p.rota.oy + dy, dx: p.rota.dx + dx, dy: p.rota.dy + dy };
}

function enfraquecer(p: Projetil, fator: number): void {
  p.multDano *= fator;
  p.multCura *= fator;
  if (p.pontaArqueiro) {
    for (const ponta of [...p.pontaArqueiro.pontas, ...(p.pontaArqueiro.tiro ? [p.pontaArqueiro.tiro] : [])]) {
      ponta.fonte = { ...ponta.fonte, multDano: ponta.fonte.multDano * fator, multCura: ponta.fonte.multCura * fator };
    }
  }
}

/**
 * Antes de o projétil andar os `distancia` deste tique: se o caminho passa por uma faixa do dono dele ou de um aliado,
 * nasce o par. Os dois saem do mesmo ponto e andam juntos, um de cada lado do rumo.
 */
export function dobrarNoEspelho(
  estado: EstadoJogo, ctx: ContextoSimulacao, espelhos: readonly EspelhoNoAr[], p: Projetil, distancia: number, saida: EventoSimulacao[],
): void {
  // O que já está preso num alvo, volta com vida ou só leva um efeito até o lugar dele não é um tiro.
  if (p.espelhado !== undefined || p.perm || p.traz || p.chegada || p.portaAlvoId || distancia <= 0) return;
  const r = ctx.balance.movimentoClasse.espelho;
  const ate = adiante(p, distancia);
  if (Math.abs(ate.x - p.x) + Math.abs(ate.y - p.y) < 1e-9) return;
  const quem = buscarEntidade(estado, p.donoId);
  const passou = espelhos.find(({ dono, linha }) => cruzaEspelho(linha, r.fundo / 2, p.x, p.y, ate.x, ate.y)
    && (quem ? podeAjudar(dono, quem, ctx.modo) : p.equipeDono === dono.equipe));
  if (!passou) return;
  enfraquecer(p, r.forcaPct / 100);
  const par: Projetil = { ...copiarProjetil(p), id: novoId(estado), espelhado: p.id };
  p.espelhado = par.id;
  const comp = Math.hypot(ate.x - p.x, ate.y - p.y);
  const lx = (-(ate.y - p.y) / comp) * r.afastar, ly = ((ate.x - p.x) / comp) * r.afastar;
  afastar(p, lx, ly);
  afastar(par, -lx, -ly);
  // Entra na lista deste mesmo tique: anda o mesmo tanto que o primeiro.
  estado.projeteis.push(par);
  saida.push({ t: 'projetilDobrado', tick: estado.tick, projetilId: p.id, parId: par.id, donoId: passou.dono.id, x: p.x, y: p.y });
}

/** O primeiro do par empurrou o alvo: o outro ganha esse tanto de voo, para a força dos dois chegar a ele. */
export function seguirOEmpurrado(estado: EstadoJogo, p: Projetil, alvo: Entidade, de: { x: number; y: number }): void {
  const andou = Math.hypot(alvo.px - de.x, alvo.py - de.y);
  if (andou < 0.5) return;
  const par = estado.projeteis.find((q) => q.id === p.espelhado);
  if (par && !par.rota && !par.atingidos.includes(alvo.id)) par.restante += andou;
}
