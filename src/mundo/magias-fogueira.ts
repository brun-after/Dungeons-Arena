import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { chefesDe } from '../entities/luzes-do-lugar';
import { vizinhosDe } from '../entities/vizinhanca';
import { relacao } from '../modos/relacao';
import type { ContextoSimulacao } from '../core/contexto';
import { ehDeAcampamento, fogoAceso } from '../world/fogo-aceso';

/** As chaves são também os pedidos de manutenção do totem. O cliente nunca escolhe o custo. */
export const MAGIAS_DA_FOGUEIRA = {
  afastar: { madeira: 'madeira_antiga', cor: 0x68ef9d },
  enfraquecer: { madeira: 'madeira_murcha', cor: 0xb791ff },
  revelar: { madeira: 'madeira_lunar', cor: 0x88eaff },
  atrair: { madeira: 'madeira_cantante', cor: 0xff6354 },
} as const;

export type MagiaDaFogueira = keyof typeof MAGIAS_DA_FOGUEIRA;

export function ehMagiaDaFogueira(id: unknown): id is MagiaDaFogueira {
  return typeof id === 'string' && Object.hasOwn(MAGIAS_DA_FOGUEIRA, id);
}

/** O acampamento pertence ao lado dos jogadores do Mundo, inclusive na ausência do dono. */
export function monstroDoErmo(e: Entidade, ctx: ContextoSimulacao): boolean {
  return e.controlador === 'ia' && !e.bolsa && !e.invocacao && !e.criatura?.donoId &&
    relacao({ id: 'acampamento', equipe: 'jogadores', controlador: 'remoto' }, e, ctx.modo) === 'hostil';
}

export function naLuzLunar(e: Entidade, fogo: ObjetoNoMundo, ctx: ContextoSimulacao): boolean {
  return e.arquetipo !== 'boss' && fogo.magiaFogueira === 'revelar' && Math.hypot(e.px - fogo.x, e.py - fogo.y) <= ctx.balance.mundo.acampamento.magias.raioRevelacao &&
    monstroDoErmo(e, ctx);
}

/** A névoa e os traços podem renovar a invisibilidade entre os pulsos de defesa do acampamento. */
export function revelarNaFogueira(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo): void {
  if (!ehDeAcampamento(fogo) || !fogoAceso(fogo, estado.tick)) return;
  for (const e of vizinhosDe(estado, fogo.x, fogo.y, ctx.balance.mundo.acampamento.magias.raioRevelacao)) {
    if (e.invisivelAteTick > estado.tick && naLuzLunar(e, fogo, ctx)) e.invisivelAteTick = estado.tick;
  }
}

export function magiaDaTocha(e: Entidade, tick = 0): MagiaDaFogueira | undefined {
  const tocha = e.efeitos.find(f => f.tipo === 'tocha' && f.ateTick > tick);
  const magia = tocha && (tocha.magiaTochaAteTick ?? tocha.ateTick) > tick ? tocha.ref : null;
  return ehMagiaDaFogueira(magia) ? magia : undefined;
}

export function chefePertoDaTocha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): boolean {
  const raio = ctx.balance.mundo.acampamento.magias.raioAtracao;
  return chefesDe(estado).some(c => vivo(c) && Math.hypot(c.px - e.px, c.py - e.py) <= raio);
}

export function magiaAtivaDaTocha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): MagiaDaFogueira | undefined {
  const magia = magiaDaTocha(e, estado.tick);
  return magia && !ctx.modo.dia && !chefePertoDaTocha(estado, ctx, e) ? magia : undefined;
}

export function corDaTocha(e: Entidade): number | undefined {
  const magia = magiaDaTocha(e);
  return magia && MAGIAS_DA_FOGUEIRA[magia].cor;
}
