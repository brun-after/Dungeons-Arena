import { ALTURA_VOO, alturaDoJetpack, dobraDoVortice, instanteVortice, propulsao } from './voo-artifice';
import { balancoDaCorda } from '../../combat/balanco';
export { ARCO_DO_BALANCO, balancoDaCorda } from '../../combat/balanco';
// Marco 40 (13/11/2026, D-164): o corpo de quem usa o movimento da classe. Antes, o movimento era só o token mais rápido,
// uns pixels acima ou piscando; agora cada mecânica conta a fantasia dela no próprio corpo:
// - o Voo arcano sobe alto (passa por cima dos telhados), deitado no ar, e desce no fim;
// - o Salto de Guerra e o Salto para trás fazem o arco do pulo, com a pose de salto;
// - a Marcha corre (a animação de corrida, não o andar acelerado);
// - a Arremetida é a investida da espada, com o corpo cruzando o caminho quadro a quadro;
// - (marco 61, D-223: a montaria e o voo carregado do Aventureiro saíram com as feras; o Druida se transforma);
// - a Forma de névoa some com o corpo do Necromante e dos servos (a nuvem de escuridão é de rastros-movimento.ts);
// - a Chegada (D-168) balança o Arqueiro na corda, em arcos; a camuflagem tinge e apaga o corpo;
// - quem chega de um teletransporte se materializa em vez de surgir de uma vez.
// Só apresentação: lê os eventos e o estado; a simulação não muda.

import { Desconexoes } from './desconexao';
import { escaladaNoQuadro, travessiaVisual } from './travessia-visual';
import type { Animal } from '../../combat/druida/dados';
import { arcoDruida } from '../../combat/druida/movimento-forma';
import type { TipoMovimento } from '../../combat/movimento-classe';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { montadoNoDruida, type Entidade, type PontoVisual } from '../../entities/entidade';
import { rumoDe } from '../../world/movimento';
import { escalaDoNivel } from '../porte-nivel';
import { comSkinOrango } from '../vivos/druida/modelo-da-forma';
import { QUEDA_FRASCO_TRAMPOLIM, type AjusteVisual } from '../movimento-visual';
import { duracaoDoAvancoVisual } from '../vfx/deslizes';

/** Um movimento em curso ou recém-feito, visto pelo desenho. */
export interface Lance {
  mov: string;
  tipo: TipoMovimento;
  inicioMs: number;
  de: PontoVisual;
  para: PontoVisual | null;
  /** Quanto dura o deslize do corpo (avanço, recuo), em ms. */
  durMs: number;
  fimMs: number | null;
  /** A tirolesa: o comprimento da corda (células) e o rumo. */
  corda?: { rumoX: number; rumoY: number; total: number };
}

export interface OpcoesCorpoMovimento {
  no3d?: () => boolean;
  animalDe?: (e: Entidade) => Animal;
  reduzido?: () => boolean;
  tipoDe: (mov: string) => TipoMovimento | null;
  /** A posição desenhada (com os deslizes). */
  posicao: (e: Entidade) => PontoVisual;
  /** 20/11/2026 (D-191): a altura do chão desenhado num ponto (em células), em px de tela; sem ela, plano. */
  chaoPx?: (x: number, y: number) => number;
  /** Marco 60 (05/12/2026, D-215): quem o jogador local vê como aliado (o Véu do Alquimista some para os outros). */
  aliadoDoLocal?: (e: Entidade) => boolean;
}

/** Deslocamento dos pés do passageiro para o quadril assentar no dorso de cada modelo. */
const SELA_PX: Partial<Record<Animal, number>> = { lobo: 7, urso: 18, sapo: 6, tatu: 8, cervo: 10 };
/** 26/12/2026 (D-248): as costas do Orango de quatro são mais altas que as dos bichos pequenos. */
const SELA_DO_ORANGO_PX: typeof SELA_PX = { lobo: 16, urso: 21, sapo: 14, tatu: 12, cervo: 18 };
/** O salto sobe com a distância (um pulo de 10 células passa de 90 px): um arco de verdade, não um pulinho. */
const ALTURA_SALTO_POR_CELULA = 9;
const ALTURA_SALTO_MINIMA = 40;
// D-170: o Salto para Trás mais alto e mais longo (mais quadros da animação à vista).
const ALTURA_RECUO = 40;
/** Muito acima de tudo: quem voa ou salta passa à frente dos telhados. */
const NO_AR = 100_000;
const MATERIALIZAR_MS = 280;
const RECUO_MS = 560;
// D-170: a Arremetida 20% mais lenta, para os quadros da animação serem acompanhados.
const MS_POR_CELULA_AVANCO = 84;

const suave = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
export const duracaoDoAvanco = (de: PontoVisual, para: PontoVisual): number => Math.max(140, MS_POR_CELULA_AVANCO * Math.hypot(para.x - de.x, para.y - de.y));

interface Passo extends PontoVisual {
  ateMs: number;
  angulo: number;
  freada?: { ms: number; peso: number; freio: number };
}

export class CorpoEmMovimento {
  readonly lances = new Map<string, Lance>();
  /** 23/12/2026 (D-231): quem está saindo do Mundo se desfaz; quem volta se refaz. */
  readonly desconexoes = new Desconexoes();
  /** Quanto do corpo já foi envolvido pelo Posto, apurado junto com a fumaça do quadro. */
  readonly trevasDoPosto = new Map<string, number>();
  /** O último teletransporte de cada um (a chegada se materializa). */
  readonly chegadas = new Map<string, { ms: number; de: PontoVisual; para: PontoVisual }>();
  private readonly passos = new Map<string, Passo>();
  /**
   * 14/11/2026: a distância de cada salto, vista no primeiro quadro dele (pela simulação, não pelo evento: online o
   * evento do movimento pode não chegar, e o arco sumia).
   */
  private readonly saltos = new Map<string, { desdeTick: number; total: number }>();
  private readonly ultimoDesloc = new Map<string, { de: PontoVisual; para: PontoVisual; causa: string; tick: number }>();

  constructor(private readonly o: OpcoesCorpoMovimento) {}

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    bus.on('deslocado', (ev) => {
      if (ev.origemId !== ev.id) return;
      const de = { x: ev.deX, y: ev.deY };
      const para = { x: ev.paraX, y: ev.paraY };
      this.ultimoDesloc.set(ev.id, { de, para, causa: ev.causa, tick: ev.tick });
      if ((ev.habilidadeId === 'salto_do_duende' || ev.habilidadeId === 'runa_do_medroso') && ev.causa === 'avanco') {
        this.lances.set(ev.id, { mov: ev.habilidadeId, tipo: 'avanco', inicioMs: agora(), de, para, durMs: duracaoDoAvancoVisual(de, para, ev.ms), fimMs: null });
        return;
      }
      if (ev.habilidadeId === 'recuo_fisico' || ev.habilidadeId === 'recuo_gelo') {
        this.lances.set(ev.id, { mov: ev.habilidadeId, tipo: 'recuo', inicioMs: agora(), de, para, durMs: 270, fimMs: null });
        return;
      }
      if (ev.causa === 'teleporte' && ev.habilidadeId !== 'vortice_espacial') this.chegadas.set(ev.id, { ms: agora(), de, para });
    });
    bus.on('desconectou', (ev) => { this.desconexoes.desconectou([ev.id, ...(ev.junto ?? [])], agora()); });
    bus.on('reconectou', (ev) => { this.desconexoes.reconectou(ev.id, agora()); });
    bus.on('movimentoClasse', (ev) => {
      const ms = agora();
      if (ev.fase === 'fim' || ev.fase === 'perdeu') {
        const l = this.lances.get(ev.id);
        if (l && l.fimMs === null && ev.fase === 'fim') l.fimMs = ms;
        return;
      }
      if (ev.fase !== 'inicio') return;
      const tipo = this.o.tipoDe(ev.mov);
      const e = buscarEntidade(estado(), ev.id);
      if (!tipo || !e) return;
      const d = this.ultimoDesloc.get(ev.id);
      const desloc = d && d.tick === ev.tick ? d : null;
      const de = desloc?.de ?? { x: e.px, y: e.py };
      const m = e.movimentoClasse?.modo;
      const l: Lance = { mov: ev.mov, tipo, inicioMs: ms, de, para: desloc?.para ?? (m?.x !== undefined && m.y !== undefined ? { x: m.x, y: m.y } : null), durMs: 0, fimMs: null };
      if (tipo === 'avanco' && l.para) l.durMs = duracaoDoAvanco(de, l.para);
      if (tipo === 'recuo') l.durMs = RECUO_MS;
      if (tipo === 'tirolesa' && m?.rumoX !== undefined && m.rumoY !== undefined) l.corda = { rumoX: m.rumoX, rumoY: m.rumoY, total: m.restante ?? 1 };
      this.lances.set(ev.id, l);
    });
  }

  /** Quem está se movendo agora (o atlas corre só andando) e para onde olha (a montaria vira junto). */
  private passo(e: Entidade, p: PontoVisual, agoraMs: number): Passo {
    const s = this.passos.get(e.id) ?? { x: p.x, y: p.y, ateMs: 0, angulo: 0 };
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (dx * dx + dy * dy > 1e-6) {
      s.ateMs = agoraMs + 140;
      s.angulo = Math.atan2(dy, dx);
    }
    s.x = p.x;
    s.y = p.y;
    this.passos.set(e.id, s);
    return s;
  }

  /** O ajuste do corpo pelo movimento (null: o corpo de sempre). */
  ajuste(e: Entidade, agoraMs: number, estado: EstadoJogo): AjusteVisual | null {
    const pos = this.o.posicao(e);
    const escalada = escaladaNoQuadro(e, pos);
    const passo = this.passo(e, pos, agoraMs);
    const andando = agoraMs < passo.ateMs, angulo = passo.angulo;
    const a: AjusteVisual = { alturaPx: 0, inclina: 0, escala: 1, tinta: null, zMais: 0, estado: null, alfa: 1 };
    if (e.montariaDruida && montadoNoDruida(e) && !e.morto) {
      const druida = buscarEntidade(estado, e.montariaDruida.outroId);
      if (druida?.formaCorpo && !montadoNoDruida(druida)) {
        const ajuste = this.ajuste(druida, agoraMs, estado);
        const rumo = rumoDe(druida.olhando ?? 'E');
        // O próprio jogador é previsto e o aliado é interpolado. Ambos usam o mesmo ponto na tela.
        a.sela = { posicao: ajuste?.travessia ?? this.o.posicao(druida), angulo: Math.atan2(rumo.dy, rumo.dx) };
        a.estado = 'montar';
        a.alturaPx = ((comSkinOrango(druida) ? SELA_DO_ORANGO_PX : SELA_PX)[druida.formaCorpo] ?? 0) * escalaDoNivel(druida) + (ajuste?.alturaPx ?? 0);
        a.zMais = (ajuste?.zMais ?? 0) + 1;
        return a;
      }
    }
    let mudou = this.doCompanheiro(e, estado, a);
    const m = e.movimentoClasse?.modo;
    const l = this.lances.get(e.id);
    // O tempo do modo vem da simulação (o início dele em ticks), não do evento.
    const desde = m ? (estado.tick - m.desdeTick) * DT_MS : l ? agoraMs - l.inicioMs : Infinity;
    if (m && !e.morto) {
      mudou = true;
      if (m.astral) a.tinta = 0x78efda;
      switch (m.tipo) {
        case 'vortice': {
          const u = instanteVortice(m, estado.tick);
          const dobra = dobraDoVortice(u);
          a.propulsao = { tipo:'vortice', dobra, giro: this.o.reduzido?.() ? 0 : 5.4 * dobra };
          a.alfa = 1 - suave((dobra - .6) / .4);
          a.escala = Math.max(.001, 1 - dobra);
          a.alturaPx = 25 * dobra;
          break;
        }
        case 'voo': {
          if (m.jetpack) {
            a.propulsao = propulsao(m, estado.tick, agoraMs, !!this.o.reduzido?.());
            a.alturaPx = alturaDoJetpack(a.propulsao);
            a.zMais = NO_AR;
            break;
          }
          // O Mago voa deitado e alto.
          const h = ALTURA_VOO * subidaDoVoo(m, estado, desde);
          a.alturaPx = h + 3 * Math.sin(agoraMs / 260);
          a.estado = h > 14 ? 'voar' : null;
          a.desdeMs = desde;
          a.zMais = NO_AR;
          break;
        }
        case 'salto': {
          if (m.trampolim !== undefined && m.saltoAteTick !== undefined) {
            // O impulso vertical não tem distância horizontal. A fase de todos os
            // saltos vem do modo, inclusive ao entrar na sala no meio do arco.
            const reduzido = this.o.reduzido?.();
            const parado = m.saltoInicial && !m.velocidade && !reduzido;
            const inicio = m.desdeTick + (parado ? QUEDA_FRASCO_TRAMPOLIM : 0);
            const t = Math.max(0, Math.min(1, (estado.tick - inicio) / Math.max(1, m.saltoAteTick - inicio)));
            const arco = 4 * t * (1 - t);
            if (!reduzido) a.quique = suave(arco * 1.65);
            a.alturaPx = arco * (reduzido ? 28 : 54);
            a.inclina = reduzido ? 0 : .14 * Math.sin(2*Math.PI*t) * Math.sign(Math.cos(angulo));
            a.estado = 'saltar';
            a.desdeMs = desde;
            a.zMais = NO_AR;
            break;
          }
          const falta = m.x !== undefined && m.y !== undefined ? Math.hypot(m.x - e.px, m.y - e.py) : 0;
          if (m.saltosV !== undefined) {
            a.alturaPx = 56 * arcoDruida(m, falta);
            a.estado = 'saltar';
            a.desdeMs = desde;
            a.zMais = NO_AR;
            break;
          }
          let s = this.saltos.get(e.id);
          if (s?.desdeTick !== m.desdeTick) {
            // Visto pela primeira vez já no ar: a distância já percorrida volta pela velocidade do salto.
            const andou = ((estado.tick - m.desdeTick) * DT_MS * (m.velocidade ?? 16)) / 1000;
            s = { desdeTick: m.desdeTick, total: falta + Math.max(0, andou) };
            this.saltos.set(e.id, s);
          }
          const total = s.total;
          const t = total > 0 ? Math.min(1, Math.max(0, 1 - falta / total)) : 1;
          // A parábola do lançamento: a velocidade no chão é constante, então a altura é 4·H·t·(1 − t).
          const h = Math.max(ALTURA_SALTO_MINIMA, ALTURA_SALTO_POR_CELULA * total);
          a.alturaPx = 4 * h * t * (1 - t);
          // O corpo sobe inclinado para a frente e cai endireitando (o peso da queda).
          a.inclina = 0.12 * (1 - 2 * t) * (Math.cos(angulo) >= 0 ? 1 : -1);
          a.estado = 'saltar';
          a.zMais = NO_AR;
          break;
        }
        case 'marcha':
          a.estado = andando ? 'correr' : null;
          break;
        case 'nevoa':
          this.envolver(a, suave(desde / 300));
          break;
        case 'tirolesa': {
          // O peso entra e sai com o movimento, inclusive quando só há o estado da sala.
          if (m.prata) {
            const falta = 1000 * (m.restante ?? 0) / (m.velocidade || 12);
            const peso = suave(desde / 135) * suave(falta / 185);
            const freio = 1 - suave(falta / 320);
            a.deslize = { peso, freio };
            if (peso > .08) passo.freada = { peso, freio, ms: agoraMs };
            else delete passo.freada;
            a.alturaPx = 1.8 * peso;
            break;
          }
          // D-168: o balanço na corda, como quem se lança de teia em teia: desce no meio do arco e sobe nas pontas,
          // inclinado para onde vai.
          // D-170: um pêndulo de verdade: a altura segue o círculo da corda presa no alto, e o corpo pende ao longo dela.
          const b = balancoDaCorda(m, l?.corda?.total ?? 1);
          const p = pendulo(b.u);
          a.alturaPx = p.alturaPx;
          // Volta à vertical na troca da corda e acompanha a curva sem inverter a pose de uma vez.
          a.inclina = p.angulo * 0.85 * Math.sin(Math.PI * b.u) * (m.rumoX ?? Math.cos(angulo));
          a.estado = 'saltar';
          a.zMais = NO_AR;
          break;
        }
        case 'camuflado':
          a.tinta = 0x8fa87a;
          break;
        case 'vestido':
          // Marco 60 (D-215): vestido da matéria do chão. Quem é do lado dele o vê translúcido, cor de terra; os outros,
          // só uma ondulação quase invisível (a do chão fica em rastros-movimento.ts).
          a.alfa = this.o.aliadoDoLocal?.(e) === false ? 0.08 : 0.38 + 0.06 * Math.sin(agoraMs / 200);
          a.tinta = 0x9a8a6a;
          break;
        default:
          break;
      }
    } else if (l && !e.morto) {
      // Os movimentos de um instante: o corpo cruza o caminho (o deslize) com a pose do movimento.
      const t = l.durMs > 0 ? desde / l.durMs : 1;
      if (t < 1 && l.tipo === 'avanco') {
        mudou = true;
        if (l.mov === 'salto_do_duende' || l.mov === 'runa_do_medroso') {
          a.alturaPx = 36 * Math.sin(Math.PI * t);
          a.inclina = .19 * Math.sin(2 * Math.PI * t);
          a.estado = 'saltar';
          a.zMais = NO_AR;
        } else a.estado = 'correr';
      } else if (t < 1 && l.tipo === 'recuo') {
        mudou = true;
        a.alturaPx = Math.sin(Math.PI * t) * (l.mov === 'recuo_gelo' ? 1 : ALTURA_RECUO);
        a.estado = l.mov === 'recuo_gelo' ? 'correr' : 'saltar';
        a.inclina = l.mov === 'recuo_fisico' ? -2 * Math.PI * t : -0.12 * Math.sin(Math.PI * t);
        a.zMais = NO_AR;
      } else if (l.tipo === 'nevoa' && l.fimMs !== null && agoraMs - l.fimMs < 320) {
        // Fim da névoa: o corpo volta a se formar da escuridão.
        mudou = true;
        this.envolver(a, 1 - suave((agoraMs - l.fimMs) / 320));
      }
    }
    // Colisão ou interrupção antes do fim previsto. Termine a flexão no lugar.
    if (!a.deslize && passo.freada) {
      const f = passo.freada, volta = suave((agoraMs - f.ms) / 145);
      if (volta >= 1 || m || e.morto || escalada) delete passo.freada;
      else {
        a.deslize = { peso: f.peso * (1 - volta), freio: f.freio + (1 - f.freio) * volta };
        a.alturaPx = 1.8 * a.deslize.peso;
        mudou = true;
      }
    }
    // 20/11/2026 (D-191): a escalada do muro e o pulo curto da queda.
    if (escalada && !e.morto && this.o.chaoPx && m?.tipo !== 'salto' && m?.tipo !== 'voo' && m?.tipo !== 'tirolesa') {
      const v = travessiaVisual(e, escalada, pos, this.o.chaoPx, this.o.reduzido?.() ?? false);
      if (v.classe === 'aventureiro' && this.o.animalDe && !m?.astral) v.animal = this.o.animalDe(e);
      if (v.animal && this.o.no3d?.() === false) {
        const k = suave((v.t - .23) / .2) * (1 - suave((v.t - .62) / .25));
        if (k > .05) a.acompanhante = { modelo: 'forma_' + v.animal, x: v.x, y: v.y, alturaPx: v.alturaPx - 22 * k, angulo, tinta: 0x71ffdb };
      }
      a.travessia = v;
      a.alturaPx = v.alturaPx;
      a.estado = 'saltar';
      a.zMais = NO_AR;
      mudou = true;
    }
    const chegada = this.chegadas.get(e.id);
    if (chegada && agoraMs - chegada.ms < MATERIALIZAR_MS) {
      mudou = true;
      const u = suave((agoraMs - chegada.ms) / MATERIALIZAR_MS);
      a.alfa = (a.alfa ?? 1) * u;
      a.escala = 0.82 + 0.18 * u;
    }
    const trevas = this.trevasDoPosto.get(e.id);
    if (trevas !== undefined && !e.morto) {
      this.envolver(a, trevas);
      mudou = true;
    }
    const desfeito = this.desconexoes.travessia(e, pos, agoraMs, this.o.reduzido?.() ?? false);
    if (desfeito) {
      a.travessia = desfeito;
      a.alturaPx = desfeito.alturaPx;
      if (e.arquetipo === 'jogador' && !e.morto) a.estado = 'saltar'; // a pose é a da magia, de pose-relevo.ts
      mudou = true;
    }
    return mudou ? a : null;
  }

  /** A fumaça encobre a transição em 3D, evitando clonar os materiais e fazer
   * uma passada do renderizador para cada membro translúcido da horda. */
  private envolver(a: AjusteVisual, peso: number): void {
    a.escala *= 1 - .35 * peso;
    a.alfa = (a.alfa ?? 1) * (this.o.no3d?.() ? (peso >= .7 ? 0 : 1) : 1 - peso);
  }

  private doCompanheiro(e: Entidade, estado: EstadoJogo, a: AjusteVisual): boolean {
    if (e.morto || !naNevoa(e, estado)) return false;
    const id = e.movimentoClasse?.passageiroDe ?? e.invocacao?.donoId;
    const m = id && buscarEntidade(estado, id)?.movimentoClasse?.modo;
    if (!m || m.tipo !== 'nevoa') return false;
    this.envolver(a, suave((estado.tick - m.desdeTick) * DT_MS / 300));
    return true;
  }

  limpar(): void {
    this.lances.clear();
    this.desconexoes.limpar();
    this.trevasDoPosto.clear();
    this.chegadas.clear();
    this.passos.clear();
    this.saltos.clear();
    this.ultimoDesloc.clear();
  }
}

/** Quanto do voo já subiu: sobe em 450 ms e desce nos 500 ms finais. */
function subidaDoVoo(m: { ateTick?: number }, estado: EstadoJogo, desde: number): number {
  const resta = m.ateTick !== undefined ? (m.ateTick - estado.tick) * DT_MS : 1000;
  return Math.min(suave(desde / 450), suave(resta / 500));
}

/** Servos e jogadores que entraram na nuvem. */
export function naNevoa(e: Entidade, estado: EstadoJogo): boolean {
  return !!e.movimentoClasse?.passageiroDe || (e.invocacao?.nevoaAteTick ?? 0) > estado.tick;
}

/** As auras não piscam em quem virou nuvem. */
export function viradoNevoa(e: Entidade, estado: EstadoJogo): boolean {
  return e.movimentoClasse?.modo?.tipo === 'nevoa' || naNevoa(e, estado);
}

/**
 * D-170: o pêndulo da Chegada. A corda fica presa `PIVO_PX` acima do chão, no meio do arco; as mãos ficam `MAOS_PX`
 * acima do corpo e a corda tem o comprimento que deixa o corpo a `BAIXO_PX` no ponto mais baixo. `u` (0 a 1) é quanto
 * do arco foi feito: o corpo desce até o meio e sobe do outro lado pelo círculo da corda (o que um pêndulo faz), e a
 * corda (e o corpo) inclina `angulo` rad.
 */
export const PIVO_PX = 150;
export const MAOS_PX = 52;
const BAIXO_PX = 14;
const CORDA_PX = PIVO_PX - MAOS_PX - BAIXO_PX;
export function pendulo(u: number): { alturaPx: number; angulo: number; desvioPx: number } {
  const desvioPx = (Math.min(1, Math.max(0, u)) - 0.5) * 2 * CORDA_PX * 0.82;
  const angulo = Math.asin(desvioPx / CORDA_PX);
  return { alturaPx: PIVO_PX - MAOS_PX - CORDA_PX * Math.cos(angulo), angulo, desvioPx };
}

