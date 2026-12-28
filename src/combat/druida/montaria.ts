// A montaria só se forma depois de duas intenções distintas. O alvo explícito impede que
// um E atrasado aceite um pedido novo ou ative o objeto ao lado quando o pedido vencer.
import type { InteracaoMontaria } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { posicionar, vivo, type Entidade } from '../../entities/entidade';
import { podeFerir, relacao } from '../../modos/relacao';
import { seloImpedePasso } from '../../mundo/selos';
import { linhaLivre } from '../../world/corpo';
import { pararMovimento } from '../../world/movimento';
import { alturaEm, barraPorAltura } from '../../world/relevo';
import { temTronco } from '../../world/troncos';
import { movimentoBloqueado } from '../efeitos';
import { semVisao } from '../mente';
import { retomarForma } from './formas';
import { muralhaEm } from '../tatica';

/** As quimeras e a Forma Primordial têm corpo humanoide. A poção só muda a aparência. */
export function quadrupede(druida: Entidade, tick: number): boolean {
  const corpo = druida.formaCorpo;
  return (druida.classeId ?? druida.bolsa?.classeId) === 'aventureiro'
    && !druida.formaDoador && (druida.giganteAteTick ?? 0) <= tick
    && (corpo === 'lobo' || corpo === 'urso' || corpo === 'cervo' || corpo === 'tatu' || corpo === 'sapo');
}

function disponivel(e: Entidade, tick: number): boolean {
  return e.arquetipo === 'jogador' && e.controlador !== 'ia' && !e.desconectada && vivo(e)
    && !e.sono && !e.quedaPortal && !e.bonecoAte && !e.interacao && !e.emDialogo
    && (e.formaPocao?.ateTick ?? 0) <= tick && !e.movimentoClasse?.passageiroDe
    && (e.movimentoClasse?.travessiaAteTick ?? -1) < tick;
}

function parceiros(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, druida: Entidade): boolean {
  return quadrupede(druida, estado.tick) && !aliado.formaCorpo && !aliado.movimentoClasse?.modo && !aliado.escalada
    && disponivel(aliado, estado.tick) && disponivel(druida, estado.tick)
    && relacao(aliado, druida, ctx.modo) === 'aliado' && !podeFerir(aliado, druida, ctx.modo);
}

function aoAlcance(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, druida: Entidade): boolean {
  // O desnível impede o embarque, mas quem já está na sela cruza a borda junto com o Druida.
  if (druida.escalada) return false;
  if (Math.hypot(aliado.px - druida.px, aliado.py - druida.py) > ctx.balance.ajustesClasses.aventureiro.druida.montaria.raio
    || semVisao(aliado, estado.tick) || semVisao(druida, estado.tick) || movimentoBloqueado(aliado, estado.tick)) return false;
  const relevo = barraPorAltura(ctx.fase, ctx.balance.relevo, alturaEm(ctx.fase, aliado.px, aliado.py), 'andar');
  return linhaLivre(ctx.fase, { x: aliado.px, y: aliado.py }, { x: druida.px, y: druida.py }, ctx.balance.movimento.raioCorpo,
    (x, y) => !!muralhaEm(estado, x, y) || !!relevo?.(x, y) || temTronco(ctx.fase, x, y)
      || (!!ctx.modo.acampamento && seloImpedePasso(estado, aliado, x, y, false)));
}

export function podePedirMontaria(estado: EstadoJogo, ctx: ContextoSimulacao, aliado: Entidade, druida: Entidade): boolean {
  return !aliado.montariaDruida && !druida.montariaDruida && parceiros(estado, ctx, aliado, druida)
    && aoAlcance(estado, ctx, aliado, druida);
}

export function desmontar(estado: EstadoJogo, e: Entidade): void {
  const vinculo = e.montariaDruida;
  if (!vinculo) return;
  const outro = buscarEntidade(estado, vinculo.outroId);
  if (vinculo.papel === 'druida') retomarForma(e, estado.tick);
  if (outro?.montariaDruida?.outroId === e.id) {
    if (outro.montariaDruida.papel === 'druida') retomarForma(outro, estado.tick);
    outro.montariaDruida = null;
  }
  e.montariaDruida = null;
}

function vincular(aliado: Entidade, druida: Entidade, pedidoAteTick: number | null): void {
  aliado.montariaDruida = { papel: 'passageiro', outroId: druida.id, pedidoAteTick };
  druida.montariaDruida = { papel: 'druida', outroId: aliado.id, pedidoAteTick };
}

export function interagirMontaria(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, cmd: InteracaoMontaria): void {
  const outro = buscarEntidade(estado, cmd.alvo);
  if (!outro) return;
  if (cmd.montaria === 'pedir') {
    if (podePedirMontaria(estado, ctx, ator, outro)) {
      vincular(ator, outro, estado.tick + ticksDe(ctx.balance.ajustesClasses.aventureiro.druida.montaria.pedidoMs));
    }
    return;
  }
  const vinculo = ator.montariaDruida;
  if (vinculo?.outroId !== outro.id || outro.montariaDruida?.outroId !== ator.id) return;
  if (cmd.montaria === 'sair') {
    desmontar(estado, ator);
    return;
  }
  if (vinculo.papel !== 'druida' || vinculo.pedidoAteTick === null || estado.tick >= vinculo.pedidoAteTick
    || !parceiros(estado, ctx, outro, ator) || !aoAlcance(estado, ctx, outro, ator)) return;
  vincular(outro, ator, null);
  // O aceite pausa apenas o saldo de uma forma ainda vigente.
  if (ator.formaAteTick != null && estado.tick < ator.formaAteTick) ator.formaPausaTick ??= estado.tick;
  pararMovimento(outro);
  delete outro.seguindo;
  posicionar(outro, ator.px, ator.py);
}

/** Depois de todos andarem, antes dos gatilhos de célula. A ordem de integração dos jogadores não importa. */
export function acompanharDruida(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  for (const e of estado.entidades) {
    const vinculo = e.montariaDruida;
    if (!vinculo) continue;
    const outro = buscarEntidade(estado, vinculo.outroId);
    if (outro?.montariaDruida?.outroId !== e.id) { desmontar(estado, e); continue; }
    if (vinculo.papel !== 'passageiro') continue;
    if (!parceiros(estado, ctx, e, outro)) {
      desmontar(estado, e);
    } else if (vinculo.pedidoAteTick !== null) {
      if (estado.tick >= vinculo.pedidoAteTick || !aoAlcance(estado, ctx, e, outro)) desmontar(estado, e);
    } else if (ctx.modo.acampamento && seloImpedePasso(estado, e, outro.px, outro.py, false)) {
      desmontar(estado, e);
    } else {
      e.px = outro.px;
      e.py = outro.py;
      e.x = outro.x;
      e.y = outro.y;
      if (!e.acao && outro.olhando) e.olhando = outro.olhando;
    }
  }
}
