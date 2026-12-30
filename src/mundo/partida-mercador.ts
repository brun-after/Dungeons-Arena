import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { rodadaDaLoja } from './lojas-mundo';
import { fimDoTurno } from './ciclo';
import { ticksDe } from '../core/tempo';
import { passavel } from '../world/fase';
import { novoObjeto } from '../world/objeto-novo';

export const SAIDA_MERCADOR = 'saida_mercador';
interface Partida {
  ator: ObjetoNoMundo;
  portal: ObjetoNoMundo;
  proximo: number;
}
const partidas = new WeakMap<EstadoJogo, Partida[]>();

export function partirMercador(estado: EstadoJogo, ctx: ContextoSimulacao, id: string): void {
  const ator = estado.objetos.find(o => o.objetoId === id);
  if (!ator) return;
  let melhor = { x: ator.x, y: ator.y, distancia: 0 };
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    for (let i = 1; i <= 4; i++) {
      const x = ator.x + i * dx, y = ator.y + i * dy;
      if (!passavel(ctx.fase, x, y) || estado.objetos.some(o => o.x === x && o.y === y)) break;
      if (i > melhor.distancia) melhor = { x, y, distancia: i };
    }
  }
  // Fecha o balcão. O NPC da partida mantém o desenho do vendedor.
  ator.objetoId = id + '-partida-' + String(estado.tick);
  // Bloqueia a compra já neste tick, mesmo se a próxima banca usar o mesmo id.
  // processarInteracoes emite lojaFechada ao cliente e arma a recarga.
  for (const e of estado.entidades) if (e.interacao?.tipo === 'loja' && e.interacao.objetoId === id) e.interacao.ateTick = estado.tick;
  delete ator.revendas;
  delete ator.lote;
  ator.tipo = 'npc';
  ator.ref = SAIDA_MERCADOR;
  const portal = novoObjeto(ator.objetoId + '-portal', 'portal_temporario', melhor.x, melhor.y, { ref: SAIDA_MERCADOR });
  estado.objetos.push(portal);
  const lista = partidas.get(estado) ?? [];
  lista.push({ ator, portal, proximo: estado.tick + ticksDe(450) });
  partidas.set(estado, lista);
}

export function andarMercadoresDeSaida(estado: EstadoJogo): void {
  const lista = partidas.get(estado);
  if (!lista) return;
  for (const p of lista) {
    if (estado.tick < p.proximo) continue;
    p.proximo = estado.tick + ticksDe(450);
    if (p.ator.x === p.portal.x && p.ator.y === p.portal.y) {
      estado.objetos = estado.objetos.filter(o => o !== p.ator && o !== p.portal);
      p.proximo = -1;
    } else {
      p.ator.x += Math.sign(p.portal.x - p.ator.x);
      p.ator.y += Math.sign(p.portal.y - p.ator.y);
    }
  }
  const ativas = lista.filter(p => p.proximo >= 0);
  if (ativas.length) partidas.set(estado, ativas);
  else partidas.delete(estado);
}

// Os vendedores de rota trocam de turno ao amanhecer e ao anoitecer.
// O evento tem seu próprio prazo. Um portal de chegada fica aberto por dois segundos.
export function conferirBancas(estado: EstadoJogo,ctx: ContextoSimulacao,agora: number,lote?: import('../progression/estoques').ObterLote) {
  const rodada = rodadaDaLoja(agora, ctx.balance.mundo);
  const fim = fimDoTurno(agora,ctx.balance.mundo.ciclo);
  for (const o of [...estado.objetos]) {
    if (o.tipo !== 'loja' || o.ref !== 'errante') continue;
    const turno = o.fimVisita ?? fim;
    let banca = o;
    if (o.fimTurno !== turno) {
      if (o.fimTurno !== undefined) {
        banca = novoObjeto(o.objetoId, 'loja', o.x, o.y, { ref: o.ref, itens: o.itens, ...(o.baseLoja && { baseLoja:o.baseLoja }), ...(o.abertura !== undefined && { abertura:o.abertura }), ...(o.lote && { lote: o.lote }) });
        partirMercador(estado, ctx, o.objetoId);
        estado.objetos.push(banca);
      }
      banca.fimTurno = turno;
      banca.chegadaTick = estado.tick;
    }
    if (banca.lote?.rodada !== rodada) {
      banca.lote = lote?.(estado.faseId + '/' + banca.objetoId, rodada) ?? { ativos: 0, vendidos: {}, rodada };
    }
    if (banca.revendas?.length) banca.revendas = banca.revendas.filter(v => v.ate > estado.tick && v.qtd > 0);
  }
}
