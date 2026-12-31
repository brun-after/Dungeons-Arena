import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import type { Impacto } from './golpe';

export interface EstadoPerfuracao {
  janelaAte?: number;
  aposRemanejar?: boolean;
  aposEsquiva?: boolean;
  postura?: number;
  posse?: number;
  quimera?: number;
  ultimoAtaque?: number;
}

/** O lançamento reserva uma ação inteira. Seus alvos, fragmentos e projéteis compartilham a mesma decisão. */
export function reservarPerfuracao(s: EstadoJogo, a: Entidade, acao: number): boolean {
  const dono = a.invocacao ? buscarEntidade(s, a.invocacao.donoId) : a;
  if (!dono?.bolsa) return false;
  const classe = dono.bolsa.classeId;
  if (classe === 'necromante') {
    if (!a.invocacao || dono.posseId !== a.id) return false;
    // A reserva pertence ao servo. Alternar entre dois corpos não rearma o primeiro.
    return ((a.perfuracao ??= {}).posse ??= acao) === acao;
  }
  if (a !== dono && classe !== 'tecnoartifice') return false;
  if (classe === 'mago' || classe === 'arqueiro') {
    const modo = a.movimentoClasse?.modo;
    const ar = modo && (modo.ateTick ?? Infinity) > s.tick && (classe === 'mago' ? modo.tipo === 'voo' :
      modo.tipo === 'tirolesa' && modo.id === 'chegada');
    const primeiro = ar && (modo.primeiroDisparo ??= acao) === acao;
    if (classe === 'mago') return !!primeiro;
    if (a.perfuracao?.aposEsquiva) {
      delete a.perfuracao.aposEsquiva;
      a.perfuracao.ultimoAtaque = acao;
    }
    return !!primeiro || a.perfuracao?.ultimoAtaque === acao;
  }
  const p = dono.perfuracao;
  if (!p) return false;
  if (classe === 'tecnoartifice') {
    if (p.aposRemanejar) {
      delete p.aposRemanejar;
      p.ultimoAtaque = acao;
    }
    return p.ultimoAtaque === acao;
  }
  if (classe === 'aventureiro' && a.formaCorpo && a.formaDoador) {
    if (p.ultimoAtaque === acao) return true;
    if (!p.quimera) return false;
    p.quimera--;
    p.ultimoAtaque = acao;
    return true;
  }
  return false;
}

/** Condições avaliadas no instante do dano, inclusive para tique, reflexo e dano de terreno. */
export function perfuraPorEstado(s: EstadoJogo, a: Entidade | undefined, alvo: Entidade): boolean {
  if (!a) return false;
  const d = a.invocacao ? buscarEntidade(s, a.invocacao.donoId) : a;
  if (!d?.bolsa || d.equipe === alvo.equipe) return false;
  switch (d.bolsa.classeId) {
    case 'necromante': {
      if ((d.dominioMortos?.pontos ?? 0) > 95) return true;
      if (!alvo.ia?.alvoId || (alvo.ia.enganoAte ?? 0) <= s.tick) return false;
      const isca = buscarEntidade(s, alvo.ia.alvoId);
      return !!isca && vivo(isca) && !!isca.invocacao?.copiaPostoDe && isca.invocacao.donoId === d.id;
    }
    case 'alquimista':
      return (d.perfuracao?.janelaAte ?? 0) > s.tick || !!d.retorta?.curas?.some(c => c.ateTick > s.tick);
    case 'guerreiro':
    case 'tecnoartifice':
      return (d.perfuracao?.janelaAte ?? 0) > s.tick;
    default: return false;
  }
}

export function efeitoDoMago(ctx: ContextoSimulacao, a: Entidade | undefined, id: string | undefined) {
  if (!id || a?.bolsa?.classeId !== 'mago' || a.invocacao) return false;
  return id.startsWith('descarga_') || !!ctx.conteudo.classes.get('mago')?.exclusivas.includes(id);
}

/** Só o primeiro golpe confirmado consome a postura ou a marca daquele alvo. */
export function perfuraNoGolpe(s: EstadoJogo, a: Entidade | undefined, alvo: Entidade, i: Impacto): boolean {
  let atravessa = i.fonte.perfuraPlaca ?? i.projetil?.perfuraPlaca;
  // O servo pode expirar durante o voo. Só vale a perfuração que já saiu com o disparo.
  if (!a) return !!(atravessa && i.fonte.origemInvocacao && i.fonte.equipe !== alvo.equipe);
  if (a.equipe === alvo.equipe) return false;
  if (atravessa === undefined && !i.secundario && !i.deCampo && !i.deEncanto && !i.projetil) {
    atravessa = reservarPerfuracao(s, a, i.acaoId);
  }
  switch (a.bolsa?.classeId) {
    case 'guerreiro':
      if ((a.guerreiro?.efeitoAte ?? 0) > s.tick && !i.deCampo && !i.deEncanto &&
          ((a.perfuracao ??= {}).postura ??= i.acaoId) === i.acaoId) return true;
      break;
    case 'arqueiro':
      if (i.projetil?.espelhado !== undefined) return true;
      break;
    case 'mago':
      if (i.hab.id.startsWith('descarga_')) return true;
      break;
    case 'aventureiro': {
      const marca = a.movimentoClasse?.marcasTravessia?.find(m => m.alvoId === alvo.id && m.ateTick > s.tick);
      if (marca && !i.deCampo && !i.deEncanto && (marca.golpePlaca ??= i.acaoId) === i.acaoId) return true;
      break;
    }
  }
  return !!atravessa || perfuraPorEstado(s, a, alvo);
}

/** Só o tiro que de fato passar pela célula abandonada confirma a esquiva. */
export function observarRecuo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, x: number, y: number) {
  if (e.bolsa?.classeId !== 'arqueiro') return;
  if (e.movimentoClasse) {
    e.movimentoClasse.recuoX = x;
    e.movimentoClasse.recuoY = y;
  }
  const ate = s.tick + ticksDe(600);
  for (const p of s.projeteis) {
    const origem = buscarEntidade(s, p.donoId);
    if (!origem || !podeFerir(origem, e, ctx.modo) || p.atingidos.includes(e.id) || p.guiadoPara) continue;
    if ((x - p.x) * p.dirX + (y - p.y) * p.dirY <= 0) continue;
    p.esquivaRecuo = { alvo: e.id, x, y, ate };
  }
}

/** A posição abandonada seria atingida, a de chegada escapou. A confirmação vem da resolução do ataque. */
export function confirmarEsquiva(s: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, e: Entidade,
  atingiria: (origem: { x: number; y: number }) => boolean) {
  const m = e.movimentoClasse;
  if (!m || m.recuoTick === undefined || m.recuoX === undefined || m.recuoY === undefined ||
      s.tick - m.recuoTick > ticksDe(600) || !vivo(e) || !podeFerir(ator, e, ctx.modo)) return;
  if (atingiria({ x: m.recuoX, y: m.recuoY }) && !atingiria(e)) (e.perfuracao ??= {}).aposEsquiva = true;
}
