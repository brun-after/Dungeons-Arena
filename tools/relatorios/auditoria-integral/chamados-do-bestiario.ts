import { iniciarAcao } from '../../../src/combat/acao';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { DT_MS } from '../../../src/core/loop';
import { posicionar, type Entidade } from '../../../src/entities/entidade';
import { duracaoDoAvancoVisual } from '../../../src/render/vfx/deslizes';
import { planejarCaminho } from '../../../src/world/movimento';

export const CHAMADOS = new Set(['chamar_enxame','chamar_escultores','chamar_pedras','invocar_lacaios']);

export function prepararChamado(id: string, ator: Entidade, observador: Entidade): void {
  if (CHAMADOS.has(id)) {
    posicionar(ator, 5, 5);
    posicionar(observador, 5, 6);
  } else if (id === 'salto_do_duende') {
    posicionar(ator, 3, 6);
    posicionar(observador, 7, 6);
  }
}

export function acompanharChamado(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, observador: Entidade, id: string, t: number, eventos: EventoSimulacao[]): void {
  if (CHAMADOS.has(id) && t === 72) {
    const reforco = estado.entidades.find(e => e.invocacao?.donoId === ator.id && !e.morto);
    if (!reforco) throw Error('O chamado terminou sem reforço: ' + id);
    reforco.emDialogo = true;
    planejarCaminho(reforco, {x:7,y:4}, ctx, estado.tick, eventos);
  }
  if (id === 'sorver_seiva' && t === 190) {
    if (!observador.efeitos.some(f => f.tipo === 'marcado' && f.origemId === ator.id && f.ateTick > estado.tick)) throw Error('O Bebedor precisa atacar sua presa já marcada.');
    if (ator.hp >= ator.hpMax) throw Error('A prova de retorno precisa do Bebedor ferido.');
    if (!iniciarAcao(estado, ctx, ator, ator.ataqueBasico, observador.id, eventos)) throw Error('O Bebedor recusou o golpe posterior.');
  }
}

export function quadrosDoChamado(id: string, ev: EventoSimulacao): { tick: number; etapa: string }[] {
  if (id === 'sorver_seiva' && ev.t === 'efeitoResultado' && ev.presaDaSeiva && ev.cura > 0) {
    return [{ tick: ev.tick + 7, etapa: 'Seiva retorna da presa ao Bebedor' }];
  }
  if (id === 'salto_do_duende' && ev.t === 'deslocado' && ev.habilidadeId === id) {
    const duracao = duracaoDoAvancoVisual({x:ev.deX,y:ev.deY}, {x:ev.paraX,y:ev.paraY}, ev.ms) / DT_MS;
    return [{tick:ev.tick + Math.round(duracao / 2), etapa:'Duende no ápice da travessia'}, {tick:ev.tick + Math.ceil(duracao) + 4, etapa:'Mola de cobre no pouso'}];
  }
  if (CHAMADOS.has(id) && ev.t === 'invocou' && ev.habilidadeId === id) return [
    {tick:ev.tick+3, etapa:'Material da chegada do reforço'}, {tick:ev.tick+144, etapa:'Invocador e reforço separados'},
  ];
  return [];
}
