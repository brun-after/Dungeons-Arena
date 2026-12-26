// O manejo da arma das skins (26/12/2026, D-248 e D-252): a skin esconde a arma equipada, então é o jeito de usar a arma
// dela que conta qual ela é. De perto (lâminas e garras) ela bate; com arco, arremesso ou ombreira, lança um projétil; com
// tomo ou núcleo, conjura; com cajado, abre a magia em área. Aqui ficam a escolha do manejo, o tempo do golpe e as contas
// das poses, que são só dados: cada skin tem as dela (os arquivos `do-*.ts` e `da-*.ts` desta pasta). Quem dobra o corpo é
// golpe-com-a-arma.ts. Nada disso muda regra, alcance ou tempo.

import { armaPorBasico, familiaDaArma } from '../../../data/basicos-do-arsenal';
import { fracaoDaCarga, peloGolpe, perfilDoAtlas, voltaDoGolpe, type EstadoPersonagem } from '../../quadros-personagem';
import type { PedidoVivo } from '../classes-vivas';

/** Os jeitos de usar a arma: `varrer`, `revidar`, `malhar`, `estocar` e `girar` são de perto. */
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
export function manejoDaArma(estado: EstadoPersonagem, arma: string | null | undefined, golpe: PedidoVivo['golpe']): Manejo | null {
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

export type V3 = readonly [number, number, number];
/** Uma pose do golpe, na `unidade` do estilo, com o corpo olhando para +z (a direita dele é -x) e os pés em y = 0. */
export interface PoseDeGolpe {
  /** O instante: 1 = a carga, 2 = o impacto, 3 = o fim do embalo. */
  k: number;
  /** Onde a mão direita fica e para onde aponta a ponta da arma. */
  mao: V3;
  eixo: V3;
  /** Para onde vai o lado da arma que corta (o +x dela): o gume da gadanha, a barriga do arco. */
  fio: V3;
  /** Onde a mão direita pega a arma, ao longo dela (+ para a ponta; 0 é a pega do modelo). */
  pega: number;
  /** A mão esquerda: quanto dela está na arma (0 a 1), a que distância da direita (+ para a ponta), e onde fica solta. */
  apoio: number;
  naVara: number;
  livre: V3;
  /** Para onde aponta o cotovelo esquerdo. */
  cotovelo: V3;
  /** Quanto a arma sai da mão e flutua (0 a 1), e onde. */
  solta: number;
  flutua: V3;
  /** Quanto a mão esquerda puxa a corda do arco (0 a 1); vale nos manejos de `EstiloDeManejo.corda`. */
  puxada: number;
  /** O tronco: a inclinação para a frente e o giro (+ para a esquerda). */
  curva: number;
  giro: number;
  /** A bacia (lado, altura, frente) e o avanço de cada pé. */
  bacia: V3;
  peDireito: number;
  peEsquerdo: number;
}

/** Como uma skin usa a arma dela. */
export interface EstiloDeManejo {
  /** O tamanho do corpo em que as poses foram medidas (a escala da raiz): 1 é a medida do próprio esqueleto humano. */
  unidade: number;
  poses: Readonly<Record<Manejo, readonly PoseDeGolpe[]>>;
  /** A arma sem gume (o cajado) não olha o `fio`: vai com este giro em volta dela (rad). */
  rolagem?: number;
  /** Quem anda no ar não firma os pés: as pernas acompanham a bacia. */
  noAr?: boolean;
  /** A pega fora do cabo (células, no espaço da arma): o punho do arco fica na barriga dele, e não na corda. */
  punho?: V3;
  /** Os manejos em que a mão esquerda puxa a corda, com a flecha nela ou só a corda. */
  corda?: Readonly<Partial<Record<Manejo, 'flecha' | 'corda'>>>;
  /** A arma só existe no golpe: a peça dela (pelo nome) que cada manejo mostra. */
  pecas?: Readonly<Record<Manejo, string>>;
}

/** Monta as poses de um estilo: o que não muda no estilo inteiro vem de `padrao`. */
export const montarPose = (padrao: Omit<PoseDeGolpe, 'k' | 'mao' | 'eixo'>) =>
  (k: number, mao: V3, eixo: V3, resto: Partial<PoseDeGolpe> = {}): PoseDeGolpe => ({ ...padrao, k, mao, eixo, ...resto });

/** O padrão do esqueleto humano (na medida dele: o ombro a 1,4 do chão e o braço de 0,54). */
export const POSE_HUMANA: Omit<PoseDeGolpe, 'k' | 'mao' | 'eixo'> = {
  fio: [1, 0, 0], pega: 0, apoio: 0, naVara: -0.3, livre: [0.3, 0.95, 0.1], cotovelo: [0.75, -0.8, -0.35], solta: 0, flutua: [-0.5, 1, 0.25], puxada: 0,
  curva: 0, giro: 0, bacia: [0, -0.02, 0], peDireito: 0, peEsquerdo: 0,
};

const em01 = (t: number) => Math.min(1, Math.max(0, t));
export const suave = (t: number): number => { const x = em01(t); return x * x * (3 - 2 * x); };
/** O lançamento sem preparo à vista desce até o impacto neste tempo (ms), como nos outros golpes. */
const SEM_PREPARO_MS = 170;

/** Em que ponto do golpe ele está: 0 a guarda, 1 a carga, 2 o impacto, 3 o fim do embalo, 4 a guarda de novo. */
export function instanteDoGolpe(p: Pick<PedidoVivo, 'estado' | 'golpe' | 'fracao'>, classe: string): number {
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
  const volta = em01(t / voltaDoGolpe(perfilDoAtlas(p.estado, classe)));
  // O embalo sai rápido do impacto; a volta à guarda, sem pressa.
  return volta < 0.4 ? 2 + 1 - (1 - volta / 0.4) ** 2 : 3 + (volta - 0.4) / 0.6;
}

/** Há quanto tempo (ms) foi o impacto; null antes dele e infinito na magia que segura a pose. */
export function msDoImpacto(p: Pick<PedidoVivo, 'golpe'>, k: number): number | null {
  if (k < 2) return null;
  const g = p.golpe;
  if (!g) return (k - 2) * 200;
  return g.desdeMs === null ? Infinity : Math.max(0, g.desdeMs - (g.comPreparo ? 0 : SEM_PREPARO_MS));
}

/** Quanto a pose do golpe vale sobre a parada (0 na guarda). */
export const pesoDoGolpe = (k: number): number => (k < 1 ? suave(k / 0.75) : 1 - suave((k - 3.05) / 0.9));
/** Quanto a arma acende: cresce na carga e passa no fim do embalo. */
export const brilhoDoGolpe = (k: number): number => (k < 2 ? suave(k / 2) : 1 - suave((k - 2.1) / 1.2));

/** A pose no instante `k`, por Catmull-Rom entre as poses vizinhas (fora delas, a da ponta). */
export function poseNoInstante(lista: readonly PoseDeGolpe[], k: number): PoseDeGolpe {
  const ultima = lista[lista.length - 1] as PoseDeGolpe;
  let i = 0;
  while (i < lista.length - 1 && k >= (lista[i + 1]?.k ?? Infinity)) i++;
  const p1 = lista[i] ?? ultima, p2 = lista[i + 1] ?? p1, p0 = lista[i - 1] ?? p1, p3 = lista[i + 2] ?? p2;
  const t = p2.k > p1.k ? em01((k - p1.k) / (p2.k - p1.k)) : 0;
  const n = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const v = (f: (p: PoseDeGolpe) => V3): V3 => {
    const [a, b, c, d] = [f(p0), f(p1), f(p2), f(p3)];
    return [n(a[0], b[0], c[0], d[0]), n(a[1], b[1], c[1], d[1]), n(a[2], b[2], c[2], d[2])];
  };
  const x = (f: (p: PoseDeGolpe) => number) => n(f(p0), f(p1), f(p2), f(p3));
  const e = v((p) => p.eixo), l = Math.hypot(...e) || 1;
  return {
    k, mao: v((p) => p.mao), eixo: [e[0] / l, e[1] / l, e[2] / l], fio: v((p) => p.fio), pega: x((p) => p.pega),
    apoio: em01(x((p) => p.apoio)), naVara: x((p) => p.naVara), livre: v((p) => p.livre), cotovelo: v((p) => p.cotovelo),
    solta: em01(x((p) => p.solta)), flutua: v((p) => p.flutua), puxada: em01(x((p) => p.puxada)),
    curva: x((p) => p.curva), giro: x((p) => p.giro), bacia: v((p) => p.bacia), peDireito: x((p) => p.peDireito), peEsquerdo: x((p) => p.peEsquerdo),
  };
}
