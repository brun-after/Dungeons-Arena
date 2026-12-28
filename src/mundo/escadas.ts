// Marco 56 (27/11/2026, D-209): o que cada escada faz. Marco 57 (28/11/2026, D-210): sem apertar nada; quem pisa no
// fim de uma escadaria (world/escadaria.ts) troca de lugar, no meio da descida, e chega na outra metade:
// - a entrada no exterior leva ao primeiro andar da estrutura (a masmorra do grupo, ou a nova de quem está só);
// - a chegada de um andar sobe: no primeiro sai à escadaria da entrada; nos outros volta ao andar de cima, na descida
//   dele;
// - a descida leva ao próximo andar;
// - a saída (o fim do último andar, aberta com o chefe morto) sai à entrada e conclui a masmorra (a recompensa).
// Quem troca leva junto quem está perto (`balance.mundo.andares.raioDoGrupo`; na entrada, só os do grupo). Puro.

import type { Celula } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { celulasDaEscadaria, escadariaDoPapel, passoDeChegada, type Escadaria } from '../world/escadaria';
import type { Fase } from '../world/fase';
import { naSaidaAberta } from '../world/portas';
import { escadariaDaEntrada } from './entradas';
import { idDoLugar, montarLugar, type Lugar } from './lugares';
import { estruturaDoDestino, type EstruturaDoMundo, type Reino } from './reino';

export interface PassoDaEscada {
  destino: string;
  chegada: Celula | null;
  /** A instância do destino: a nova da masmorra em que se entra, a mesma (entre andares) ou nenhuma (o exterior). */
  instancia: 'entrar' | 'mesma' | null;
  /** Saiu pelo fim do último andar: a masmorra está concluída. */
  concluir: boolean;
  /** Entrando de fora: a estrutura (descobre o destino; só o grupo vai junto). */
  estrutura?: EstruturaDoMundo;
}

/** As fases dos andares já geradas (para achar a descida do andar de cima). */
const ANDARES = new Map<string, Fase>();

function faseDoAndar(conteudo: Conteudo, reino: Reino, lugar: Lugar, ctx: ContextoSimulacao): Fase {
  const id = idDoLugar(lugar);
  const guardada = ANDARES.get(id);
  if (guardada) return guardada;
  const fase = montarLugar(conteudo, reino, lugar, ctx.modo).ctx.fase;
  if (ANDARES.size > 32) ANDARES.clear();
  ANDARES.set(id, fase);
  return fase;
}

/**
 * 27/12/2026 (D-257): as células de fim das escadarias, por lista. A sala pergunta por cada jogador a cada tique, e o
 * atlas tem as entradas das 24 regiões.
 */
const GATILHOS = new WeakMap<readonly Escadaria[], { quantas: number; porCelula: ReadonlyMap<string, Escadaria> }>();
const chaveDaCelula = (x: number, y: number): string => `${x},${y}`;

function gatilhosDe(escadarias: readonly Escadaria[]): ReadonlyMap<string, Escadaria> {
  const g = GATILHOS.get(escadarias);
  if (g?.quantas === escadarias.length) return g.porCelula;
  const porCelula = new Map<string, Escadaria>();
  for (const e of escadarias) {
    if (e.papel === 'interna') continue;
    for (const c of celulasDaEscadaria(e)) {
      const k = chaveDaCelula(c.x, c.y);
      // Na célula de duas, vale a primeira da lista.
      if (c.passo === e.comprimento - 1 && !porCelula.has(k)) porCelula.set(k, e);
    }
  }
  GATILHOS.set(escadarias, { quantas: escadarias.length, porCelula });
  return porCelula;
}

/** A escadaria (das que levam a outro lugar) cujo fim está debaixo de `e`. */
export function escadariaSob(fase: Fase, e: { x: number; y: number }): Escadaria | null {
  if (!fase.escadarias?.length) return null;
  return gatilhosDe(fase.escadarias).get(chaveDaCelula(Math.round(e.x), Math.round(e.y))) ?? null;
}

/** Onde se chega à escadaria de entrada da estrutura ao sair dela (no local da região). */
export function chegadaNaEntrada(e: EstruturaDoMundo): Celula | null {
  const escada = escadariaDaEntrada(e, 0);
  return escada ? passoDeChegada(escada) : null;
}

/** O passo da escadaria em que `e` pisou no fim, ou null. */
export function passoDaEscada(reino: Reino, lugar: Lugar, estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): PassoDaEscada | null {
  const escada = escadariaSob(ctx.fase, e);
  if (!escada) return null;
  if (escada.papel === 'entrada') {
    const estrutura = reino.regioes.flatMap((r) => r.estruturas).find((x) => x.id === escada.ref);
    return estrutura ? { destino: `${estrutura.destino.tipo}:${estrutura.destino.id}`, chegada: null, instancia: 'entrar', concluir: false, estrutura } : null;
  }
  if (lugar.tipo !== 'masmorra' && lugar.tipo !== 'covil') return null;
  const porta = estruturaDoDestino(reino, lugar.tipo === 'masmorra' ? lugar.masmorra.id : lugar.covil.id);
  const fora = porta ? { destino: `regiao:${porta.regiao.id}`, chegada: chegadaNaEntrada(porta.estrutura), instancia: null } : null;
  const andar = lugar.tipo === 'masmorra' ? (lugar.andar ?? 1) : 1;
  if (escada.papel === 'chegada') {
    if (lugar.tipo !== 'masmorra' || andar <= 1) return fora && { ...fora, concluir: false };
    const acima: Lugar = { ...lugar, andar: andar - 1 };
    const descida = escadariaDoPapel(faseDoAndar(ctx.conteudo, reino, acima, ctx).escadarias, 'descida');
    return { destino: idDoLugar(acima), chegada: descida && passoDeChegada(descida), instancia: 'mesma', concluir: false };
  }
  if (escada.papel === 'descida' && lugar.tipo === 'masmorra') return { destino: idDoLugar({ ...lugar, andar: andar + 1 }), chegada: null, instancia: 'mesma', concluir: false };
  // A saída abre com o chefe morto.
  if (escada.papel !== 'saida' || !naSaidaAberta(estado, ctx, e)) return null;
  return fora && { ...fora, concluir: lugar.tipo === 'masmorra' };
}

/** Quem vai junto: os vivos a até `raio` células de quem usou a escada (ele incluído); `grupo`, só os desse grupo. */
export function quemVaiJunto<T extends { e: Entidade; p?: { grupo?: string | null } }>(todos: readonly T[], quem: Entidade, raio: number, grupo?: string | null): T[] {
  return todos.filter((t) => t.e === quem || (!t.e.morto && (grupo === undefined || (!!grupo && t.p?.grupo === grupo)) && Math.max(Math.abs(t.e.x - quem.x), Math.abs(t.e.y - quem.y)) <= raio));
}

/** A masmorra é instanciada: a do grupo (todos entram na mesma) ou a de quem está só; o covil é um só. */
export function instanciaDaEntrada(estrutura: EstruturaDoMundo, p: { grupo: string | null; identidade: string }, tick: number): string | null {
  return estrutura.destino.tipo !== 'masmorra' ? null : p.grupo ? `grupo:${p.grupo}:${estrutura.destino.id}` : `${p.identidade}:${String(tick)}`;
}
