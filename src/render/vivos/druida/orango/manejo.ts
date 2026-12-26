// O manejo do cajado do Orango em humano (26/12/2026, D-248): a skin esconde a arma equipada, então é o jeito de usar o
// cajado que conta qual ela é. De perto (lâminas e garras) ele bate com o cajado; com arco ou arma de arremesso, o cajado é
// a alavanca que lança o projétil; com tomo ou núcleo, ele aponta e conjura; com cajado, ergue e finca no chão. Aqui ficam a
// escolha e as poses, só dados e contas; quem dobra os braços é golpe-do-cajado.ts. Nada disso muda regra, alcance ou tempo.

import { armaPorBasico, familiaDaArma } from '../../../../data/basicos-do-arsenal';
import { fracaoDaCarga, peloGolpe, perfilDoAtlas, voltaDoGolpe, type EstadoPersonagem } from '../../../quadros-personagem';
import type { PedidoVivo } from '../../classes-vivas';

/** Os jeitos de usar o cajado: `varrer`, `malhar`, `estocar` e `girar` são de perto. */
export type Manejo = 'varrer' | 'revidar' | 'malhar' | 'estocar' | 'girar' | 'lancar' | 'conjurar' | 'fincar';

const DE_LONGE: Readonly<Record<string, Manejo>> = { arco: 'lancar', arremesso: 'lancar', ombreira: 'lancar', tomo: 'conjurar', nucleo: 'conjurar', cajado: 'fincar' };
const DE_PERTO: Readonly<Partial<Record<EstadoPersonagem, readonly Manejo[]>>> = {
  golpeCorte: ['varrer', 'revidar'], golpePesado: ['malhar'], golpeEsmagar: ['malhar'], golpeLeve: ['estocar', 'revidar'], golpeEstocada: ['estocar'], golpeGiro: ['girar'],
  golpeDisparo: ['lancar'], golpeArremesso: ['lancar'],
};

/**
 * O manejo do golpe, ou null fora dele. O ataque básico segue a família da arma dele (a da mão principal ou a da outra);
 * as skills seguem o tipo do golpe e, na magia, só o cajado muda o gesto.
 */
export function manejoDoCajado(estado: EstadoPersonagem, arma: string | null | undefined, golpe: PedidoVivo['golpe']): Manejo | null {
  const conjura = estado === 'conjurar' || estado === 'andarConjurar';
  if (!conjura && !peloGolpe(estado)) return null;
  const vez = golpe?.variacao ?? 0;
  const basico = golpe?.habilidade ? armaPorBasico.get(golpe.habilidade)?.familia : undefined;
  const doBasico = basico ? DE_LONGE[basico] : undefined;
  if (doBasico) return doBasico;
  const perto = DE_PERTO[estado];
  if (perto) return perto[vez % perto.length] ?? null;
  // O básico de lâmina ou garra sem golpe de arma conhecido ainda é de perto.
  if (basico) return vez % 2 ? 'revidar' : 'varrer';
  return familiaDaArma(arma) === 'cajado' ? 'fincar' : 'conjurar';
}

type V3 = readonly [number, number, number];
/** Uma pose do golpe, em células, com o corpo olhando para +z (a direita dele é -x) e os pés no chão (y = 0). */
export interface PoseDoCajado {
  /** O instante: 1 = a carga, 2 = o impacto, 3 = o fim do embalo. */
  k: number;
  /** Onde a mão direita segura e para onde aponta o cristal. */
  mao: V3;
  eixo: V3;
  /** A mão esquerda: quanto dela está no cajado (0 a 1), a que distância da direita (+ para o cristal), e onde fica solta. */
  apoio: number;
  naVara: number;
  livre: V3;
  /** O tronco: a inclinação para a frente e o giro (+ para a esquerda). */
  curva: number;
  giro: number;
  /** A bacia (lado, altura, frente) e o avanço de cada pé. */
  bacia: V3;
  peDireito: number;
  peEsquerdo: number;
}

const SOLTA: V3 = [0.36, 0.5, 0.06];
const pose = (k: number, mao: V3, eixo: V3, resto: Partial<PoseDoCajado> = {}): PoseDoCajado => ({
  k, mao, eixo, apoio: 1, naVara: -0.24, livre: SOLTA, curva: 0, giro: 0, bacia: [0, -0.03, 0], peDireito: 0, peEsquerdo: 0, ...resto,
});

export const POSES_DO_CAJADO: Readonly<Record<Manejo, readonly PoseDoCajado[]>> = {
  // De lado a lado, na altura do peito: vem da direita e termina à esquerda.
  varrer: [
    pose(1, [-0.36, 0.78, 0], [-0.7, 0.42, -0.58], { giro: -0.75, peDireito: -0.1, peEsquerdo: 0.08 }),
    pose(1.55, [-0.36, 0.7, 0.24], [-0.92, 0.12, 0.38], { giro: -0.3, curva: 0.1, peDireito: -0.08, peEsquerdo: 0.1 }),
    pose(2, [-0.12, 0.64, 0.42], [-0.12, -0.04, 1], { giro: 0.15, curva: 0.2, bacia: [0, -0.05, 0.05], peDireito: -0.06, peEsquerdo: 0.12 }),
    pose(3, [0.16, 0.68, 0.36], [0.9, 0.16, 0.4], { giro: 0.7, curva: 0.12, bacia: [0.02, -0.04, 0.04], peDireito: -0.06, peEsquerdo: 0.12 }),
  ],
  // A volta: vem da esquerda, por baixo, e sobe para a direita.
  revidar: [
    pose(1, [0.08, 0.66, 0.3], [0.86, -0.08, 0.1], { giro: 0.75, curva: 0.12, peDireito: 0.08, peEsquerdo: -0.08 }),
    pose(1.55, [0.06, 0.62, 0.42], [0.7, -0.12, 0.7], { giro: 0.4, curva: 0.16, peDireito: 0.1, peEsquerdo: -0.08 }),
    pose(2, [-0.14, 0.68, 0.42], [-0.04, 0.05, 1], { giro: -0.05, curva: 0.12, bacia: [0, -0.05, 0.05], peDireito: 0.12, peEsquerdo: -0.06 }),
    pose(3, [-0.36, 0.86, 0.2], [-0.72, 0.62, 0.3], { giro: -0.65, bacia: [-0.02, -0.03, 0.03], peDireito: 0.12, peEsquerdo: -0.06 }),
  ],
  // De cima para baixo, com as duas mãos: o cristal cai na frente dele.
  malhar: [
    pose(1, [-0.08, 1.2, 0.1], [-0.12, 0.5, -0.86], { curva: -0.28, bacia: [0, 0.01, -0.03], peDireito: -0.1, peEsquerdo: 0.08 }),
    pose(1.55, [-0.08, 1.2, 0.3], [-0.05, 0.96, 0.28], { curva: 0, bacia: [0, 0, 0.02], peDireito: -0.08, peEsquerdo: 0.12 }),
    pose(2, [-0.06, 0.52, 0.44], [0, -0.38, 0.92], { curva: 0.5, bacia: [0, -0.09, 0.07], peDireito: -0.08, peEsquerdo: 0.15 }),
    pose(3, [-0.06, 0.56, 0.42], [0, -0.26, 0.96], { curva: 0.42, bacia: [0, -0.08, 0.06], peDireito: -0.08, peEsquerdo: 0.15 }),
  ],
  // Como uma lança: a esquerda guia o cajado e a direita empurra.
  estocar: [
    pose(1, [-0.32, 0.7, -0.3], [0.2, 0.08, 0.97], { giro: -0.85, curva: -0.08, naVara: 0.38, bacia: [0, -0.04, -0.08], peDireito: -0.14, peEsquerdo: 0.08 }),
    pose(2, [-0.08, 0.74, 0.46], [0.03, 0, 1], { giro: 0.5, curva: 0.3, naVara: 0.06, bacia: [0, -0.07, 0.13], peDireito: -0.12, peEsquerdo: 0.2 }),
    pose(3, [-0.16, 0.72, 0.24], [0.05, 0.05, 1], { giro: 0.2, curva: 0.14, naVara: 0.18, bacia: [0, -0.05, 0.06], peDireito: -0.1, peEsquerdo: 0.16 }),
  ],
  // O corpo dá a volta (a tela o gira) com o cajado aberto para o lado.
  girar: [
    pose(1, [-0.32, 0.72, 0.18], [-0.95, 0.02, 0.32], { giro: -0.2, curva: 0.1, bacia: [0, -0.06, 0] }),
    pose(3, [-0.32, 0.72, 0.18], [-0.95, 0.02, 0.32], { giro: -0.2, curva: 0.1, bacia: [0, -0.06, 0] }),
  ],
  // A alavanca: o gancho vai para trás com o projétil, a esquerda mira, e o braço chicoteia por cima do ombro.
  lancar: [
    pose(1, [-0.4, 0.98, -0.16], [-0.16, 0.2, -0.96], { apoio: 0, livre: [0.12, 0.92, 0.5], giro: -0.95, curva: -0.16, bacia: [0, -0.04, -0.05], peDireito: -0.14, peEsquerdo: 0.1 }),
    pose(1.6, [-0.32, 1.26, 0.06], [-0.1, 0.98, -0.16], { apoio: 0, livre: [0.22, 0.82, 0.4], giro: -0.35, curva: 0, bacia: [0, -0.03, 0.02], peDireito: -0.12, peEsquerdo: 0.13 }),
    pose(2, [-0.2, 1.02, 0.42], [0.04, 0.52, 0.85], { apoio: 0, livre: [0.3, 0.58, 0.12], giro: 0.25, curva: 0.2, bacia: [0, -0.05, 0.08], peDireito: -0.1, peEsquerdo: 0.16 }),
    pose(3, [0, 0.62, 0.42], [0.3, -0.24, 0.92], { apoio: 0, livre: [0.34, 0.5, -0.08], giro: 0.6, curva: 0.36, bacia: [0, -0.06, 0.08], peDireito: -0.08, peEsquerdo: 0.16 }),
  ],
  // Junta a magia no cristal, com o cajado em pé, e o abaixa para o alvo.
  conjurar: [
    pose(1, [-0.2, 0.74, 0.3], [0.04, 0.99, -0.06], { apoio: 0, livre: [0.06, 1.12, 0.4], giro: -0.2, curva: -0.12, bacia: [0, -0.02, -0.03], peDireito: -0.06, peEsquerdo: 0.06 }),
    pose(2, [-0.18, 0.82, 0.42], [0.1, 0.36, 0.93], { apoio: 0, livre: [0.24, 0.86, 0.46], giro: 0.05, curva: 0.16, bacia: [0, -0.05, 0.06], peDireito: -0.08, peEsquerdo: 0.13 }),
    pose(3, [-0.2, 0.78, 0.38], [0.08, 0.46, 0.88], { apoio: 0, livre: [0.28, 0.78, 0.38], giro: 0, curva: 0.1, bacia: [0, -0.04, 0.04], peDireito: -0.08, peEsquerdo: 0.13 }),
  ],
  // Ergue o cajado acima da cabeça e o finca no chão, abrindo o outro braço: a magia se espalha em volta.
  fincar: [
    pose(1, [-0.08, 1.16, 0.26], [-0.06, 0.99, -0.1], { naVara: -0.2, livre: [0.3, 1.2, 0.2], curva: -0.24, bacia: [0, 0.02, -0.02], peDireito: -0.03, peEsquerdo: 0.03 }),
    pose(1.7, [-0.1, 0.9, 0.36], [0, 1, 0], { apoio: 0.8, naVara: -0.14, livre: [0.44, 0.9, 0.24], curva: 0.05, bacia: [0, -0.02, 0], peDireito: -0.03, peEsquerdo: 0.05 }),
    pose(2, [-0.14, 0.5, 0.36], [0.02, 1, 0.05], { apoio: 0, livre: [0.54, 0.62, 0.2], curva: 0.42, bacia: [0, -0.12, 0], peDireito: -0.05, peEsquerdo: 0.08 }),
    pose(3, [-0.14, 0.5, 0.36], [0.02, 1, 0.04], { apoio: 0, livre: [0.52, 0.7, 0.16], curva: 0.32, bacia: [0, -0.1, 0], peDireito: -0.05, peEsquerdo: 0.08 }),
  ],
};

const em01 = (t: number) => Math.min(1, Math.max(0, t));
const suave = (t: number) => { const x = em01(t); return x * x * (3 - 2 * x); };
/** O lançamento sem preparo à vista desce até o impacto neste tempo (ms), como nos outros golpes. */
const SEM_PREPARO_MS = 170;

/** Em que ponto do golpe ele está: 0 a guarda, 1 a carga, 2 o impacto, 3 o fim do embalo, 4 a guarda de novo. */
export function instanteDoCajado(p: Pick<PedidoVivo, 'estado' | 'golpe' | 'fracao'>): number {
  const g = p.golpe;
  if (!g) return 4 * em01(p.fracao);
  if (g.desdeMs === null) {
    // A magia que ainda vive não tem preparo: a pose segura no impacto.
    if (g.preparo === null) return 2;
    const carga = fracaoDaCarga(g.conjuraMs), t = em01(g.preparo);
    return t < carga ? 1 - (1 - t / carga) ** 2 : 1 + ((t - carga) / (1 - carga)) ** 1.6;
  }
  let t = g.desdeMs;
  if (!g.comPreparo) {
    if (t < SEM_PREPARO_MS) return 2 * (t / SEM_PREPARO_MS) ** 1.3;
    t -= SEM_PREPARO_MS;
  }
  const volta = em01(t / voltaDoGolpe(perfilDoAtlas(p.estado, 'aventureiro')));
  // O embalo sai rápido do impacto; a volta à guarda, sem pressa.
  return volta < 0.4 ? 2 + 1 - (1 - volta / 0.4) ** 2 : 3 + (volta - 0.4) / 0.6;
}

/** Quanto a pose do golpe vale sobre a parada (0 na guarda). */
export const pesoDoCajado = (k: number): number => (k < 1 ? suave(k / 0.75) : 1 - suave((k - 3.05) / 0.9));
/** Quanto o cristal acende: cresce na carga e passa no fim do embalo. */
export const brilhoDoCajado = (k: number): number => (k < 2 ? suave(k / 2) : 1 - suave((k - 2.1) / 1.2));

/** A pose no instante `k`, por Catmull-Rom entre as poses vizinhas (fora delas, a da ponta). */
export function poseNoInstante(manejo: Manejo, k: number): PoseDoCajado {
  const lista = POSES_DO_CAJADO[manejo], ultima = lista[lista.length - 1] as PoseDoCajado;
  let i = 0;
  while (i < lista.length - 1 && k >= (lista[i + 1]?.k ?? Infinity)) i++;
  const p1 = lista[i] ?? ultima, p2 = lista[i + 1] ?? p1, p0 = lista[i - 1] ?? p1, p3 = lista[i + 2] ?? p2;
  const t = p2.k > p1.k ? em01((k - p1.k) / (p2.k - p1.k)) : 0;
  const n = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const v = (f: (p: PoseDoCajado) => V3): V3 => {
    const [a, b, c, d] = [f(p0), f(p1), f(p2), f(p3)];
    return [n(a[0], b[0], c[0], d[0]), n(a[1], b[1], c[1], d[1]), n(a[2], b[2], c[2], d[2])];
  };
  const x = (f: (p: PoseDoCajado) => number) => n(f(p0), f(p1), f(p2), f(p3));
  const e = v((p) => p.eixo), l = Math.hypot(...e) || 1;
  return {
    k, mao: v((p) => p.mao), eixo: [e[0] / l, e[1] / l, e[2] / l], apoio: em01(x((p) => p.apoio)), naVara: x((p) => p.naVara), livre: v((p) => p.livre),
    curva: x((p) => p.curva), giro: x((p) => p.giro), bacia: v((p) => p.bacia), peDireito: x((p) => p.peDireito), peEsquerdo: x((p) => p.peEsquerdo),
  };
}
