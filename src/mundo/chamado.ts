import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { novoObjeto } from '../world/objeto-novo';
import { raioDoAcampamento } from './acampamento-party';
import { type AcampamentoDaFicha } from './acampamento-sala';
import type { Balcao } from './balcao';
import { ehMagiaDaFogueira } from './magias-fogueira';
import { SELOS, seloAtual, type Selo } from './selos';

export function ritualAcampamento(estado: EstadoJogo, b: Balcao, a: AcampamentoDaFicha, fogo: ObjetoNoMundo, recurso: string): EventoSimulacao {
  const selo = Object.hasOwn(SELOS, recurso) ? SELOS[recurso as Selo] : undefined;
  if (selo && fogo.protecao) {
    const ativo = seloAtual(a, b.agora);
    fogo.protecao.selos = ativo ? [ativo.tipo] : [];
  }
  b.e.ritualAcampamentoTick = estado.tick;
  return { t: 'ritualAcampamento', tick: estado.tick, id: b.e.id, x: fogo.x, y: fogo.y, raio: fogo.protecao?.raio ?? 3,
    ...(selo ? { barreira: selo.elemento } : { chama: ehMagiaDaFogueira(recurso) ? recurso : null }) };
}

/** As duas pontas usam as coordenadas do mundo, mesmo quando o save usa coordenadas locais da região. */
export function animarMudanca(estado: EstadoJogo, ctx: ContextoSimulacao, ref: string, a: AcampamentoDaFicha, anterior: ObjetoNoMundo | undefined, novo: Celula): void {
  const tick = estado.tick, chegada = tick + ticksDe(750);
  const raio = raioDoAcampamento(a, ctx.balance.mundo.acampamento.party);
  for (const o of estado.objetos) {
    if (o.ref !== ref) continue;
    o.surgeTick = chegada;
    if (o.protecao && anterior?.protecao && anterior.ref === ref) {
      if (anterior.protecao.aliados) o.protecao.aliados = anterior.protecao.aliados;
      o.protecao.grupo = anterior.protecao.grupo ?? null;
    }
  }
  const circulo = (c: Celula, inicio: number, fim: number) => novoObjeto(`chamado:${estado.proximoId++}`, 'circulo_retorno', c.x, c.y,
    { abertoTick: inicio, valor: fim, raioChamado: inicio === tick ? anterior?.protecao?.raio ?? raio : raio });
  if (anterior) estado.objetos.push(circulo(anterior, tick, chegada));
  estado.objetos.push(circulo(novo, chegada, chegada + ticksDe(1100)));
}
