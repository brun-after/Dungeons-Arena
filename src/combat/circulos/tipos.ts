// Os círculos de transmutação do Alquimista (marco 60, 05/12/2026, D-215): os tipos, o leitor do campo `circulo` das
// skills e a geometria. O círculo é inscrito por uma skill de classe e transforma, do jeito do seu tipo, os ataques que
// o alimentam; um segundo aperto da tecla o libera, com um efeito final que lê a mistura dos elementos. Puro.

import type { EntidadeId } from '../../core/comandos';
import type { Leitor } from '../../core/validar';
import type { FonteDeDano } from '../dano';
import type { Elemento } from '../elementos';

/** O que cada tipo de círculo faz com o ataque que o alimenta (regra por tipo, nunca por skill). */
export const TIPOS_CIRCULO = ['refracao', 'condensacao', 'petrificacao', 'inversao', 'transposicao', 'espelho', 'natureza'] as const;
export type TipoCirculo = (typeof TIPOS_CIRCULO)[number];

/** Os momentos do círculo que o desenho acompanha (o evento `circulo`). */
export type FaseDoCirculo = 'inscrito' | 'frasco' | 'alimentado' | 'resposta' | 'bloqueou' | 'liberado' | 'sumiu' | 'trocou' | 'convertido';

/** A chave da mistura: um elemento ou o neutro (o golpe sem elemento só dilui). */
export type ParteDaMistura = Elemento | 'neutro';

/** O campo `circulo` da skill (skills.json). */
export interface DefinicaoCirculo {
  tipo: TipoCirculo;
  duracaoMs: number;
  /** Quanto o círculo guarda de alimentação (cheio). */
  cargaMax: number;
  /** Quantas células além do raio o círculo procura alvos (fragmentos, o golpe concentrado). */
  busca: number;
  /** Fragmentos por alimentação inteira (Refração) ou doses que prendem (Petrificação). */
  quantidade: number;
  /** A força de cada resposta e do golpe de liberar, em % da fórmula da skill. */
  respostaPct: number;
  liberarPct: number;
  /** A duração do estado que o círculo deixa (a estátua, a natureza trocada). */
  estadoMs: number;
  /** Natureza: a fraqueza ao elemento novo e o tempo que ela fica depois de liberar. */
  fraquezaPct: number;
  fixarMs: number;
}

/** Um círculo no chão. Só primitivos e listas simples (clone explícito em estado.ts). */
export interface CirculoAlquimico {
  id: number;
  donoId: EntidadeId;
  equipeDono: string;
  habilidadeId: string;
  /** A chave compilada da skill no momento da inscrição (as leituras, os marcos e a runa dela). */
  chave: string;
  tipo: TipoCirculo;
  x: number;
  y: number;
  raio: number;
  desdeTick: number;
  ateTick: number;
  /** A soma dos pesos das alimentações (até `cargaMax`). */
  carga: number;
  cargaMax: number;
  /** O peso de cada parte da mistura (elemento ou neutro). */
  mistura: Partial<Record<ParteDaMistura, number>>;
  /** O que o tipo acumula: fragmentos guardados, doses condensadas, espessura do espelho. */
  guardado: number;
  /** Petrificação e Natureza: a dose em cada hostil (id > dose). */
  doses: Record<EntidadeId, number>;
  /** O elemento da runa do encaixe da skill (o frasco básico alimenta com ele). */
  runa: Elemento | null;
  /** Transposição: o outro círculo do par. */
  parId?: number;
  /** Caminho de Prata: o círculo ligado a este divide a alimentação até o tick. */
  ligadoA?: number;
  ligadoAteTick?: number;
  /** A recarga cheia da skill (com o perfil de quem inscreveu), que começa ao liberar ou ao sumir. */
  recargaMs: number;
  /** As alimentações ainda no ar (o frasco em arco até o centro), resolvidas no tick delas. */
  pendentes: AlimentacaoPendente[];
  /** A força de quem inscreveu, congelada na inscrição (como a do solo): as respostas e o liberar ferem com ela. */
  fonte: FonteDoCirculo;
  /** A Refração (05/12/2026): os respingos do golpe que voam do centro aos hostis e ferem quando chegam. */
  respingos?: RespingoEmVoo[];
  /**
   * 06/12/2026: o círculo que a ultimate atingiu vira círculo da ultimate (combat/circulos/ultimate.ts): guarda a ultimate
   * (a chave compilada, o elemento e a força de base), não responde nem muda de elemento ao ser alimentado, e o Liberar
   * solta a ultimate a partir do centro, mais forte e maior quanto mais cheio.
   */
  ultimate?: UltimateNoCirculo;
}

/** A ultimate guardada no círculo. Só primitivos. */
export interface UltimateNoCirculo {
  id: string;
  chave: string;
  elemento: Elemento | null;
  /** A força com o círculo vazio, em % da ultimate (a de base dividida entre os círculos que ela atingiu). */
  basePct: number;
}

export type FonteDoCirculo = Omit<FonteDeDano, 'id' | 'equipe'>;

/** Um respingo da Refração no ar: o hostil, o tick em que chega, a força e o elemento do golpe que o soltou. */
export interface RespingoEmVoo {
  alvoId: EntidadeId;
  tick: number;
  pct: number;
  elemento: Elemento | null;
  indice: number;
}

/** Uma alimentação que ainda está no ar. */
export interface AlimentacaoPendente {
  tick: number;
  peso: number;
  /** As partes do golpe (a fusão traz várias; o peso se divide entre elas). */
  partes: ParteDaMistura[];
  origemId: EntidadeId;
  /** A alimentação veio de um golpe direto (o frasco no círculo), que não feriu ninguém. */
  direta: boolean;
}

/** O que o Alquimista (e quem tem a natureza trocada) carrega entre os ticks. Só primitivos. */
export interface EstadoAlquimico {
  /** O círculo escolhido como alvo (os golpes vão a ele e nunca erram). */
  alvoCirculo?: number;
  /**
   * 06/12/2026: o círculo escolhido até o qual anda (fora do alcance do básico) e o que o direcional cancelou (até ser
   * escolhido de novo). combat/circulos/rumo.ts.
   */
  rumoCirculo?: number;
  rumoCanceladoDe?: number;
  /** 06/12/2026: a ultimate pedida com este círculo escolhido vai para ele (combat/circulos/ultimate.ts). */
  ultimateNoCirculo?: number;
  /** O sustento: o último tick em que curou e o que a dor já alimentou no segundo corrente. */
  curaTick?: number;
  dorSegundo?: number;
  dorPeso?: number;
  /** Até quando vale o Círculo Maior (os golpes dos aliados alimentam). */
  maiorAteTick?: number;
  /** Andarilho de Prata: até quando o sustento segue depois de sair do círculo. */
  foraAteTick?: number;
  /** O frasco de oricalco: quantos lances já alternou. */
  alternados?: number;
  /** A natureza trocada pelo círculo da Natureza (no hostil): o elemento novo e a fraqueza a ele. */
  natureza?: { elemento: Elemento; ateTick: number; pct: number };
  /** Artífice (05/12/2026): o aliado no círculo leva na arma o elemento do último frasco, até o tick. */
  armaAlquimica?: { elemento: Elemento; ateTick: number };
  /** Caminho de Prata (05/12/2026): o rio de mercúrio que ficou no chão, as células dele e até quando dura. */
  /** Pontos contínuos do percurso, da saída até os pés. A dose vale por toda a trilha. */
  rio?: { celulas: { x: number; y: number }[]; ateTick: number; resina?: boolean };
}

export function clonarAlquimico(a: EstadoAlquimico): EstadoAlquimico {
  return { ...a, ...(a.natureza && { natureza: { ...a.natureza } }), ...(a.armaAlquimica && { armaAlquimica: { ...a.armaAlquimica } }), ...(a.rio && { rio: { ...a.rio, celulas: a.rio.celulas.map((c) => ({ ...c })) } }) };
}

/** `balance.circulosAlquimicos`. */
export interface RegrasCirculos {
  pesos: { direta: number; passagem: number; dentro: number };
  rearmeMs: number;
  selecaoRaio: number;
  velocidadeFrasco: number;
  mistura: { secundarioPct: number; parPct: number; maxElementos: number };
  sustento: { reducaoPct: number; curaVidaPerdidaPct: number; curaIntervaloMs: number; alimentaPeso: number; alimentaPorSegundo: number };
  escudo: { porCargaPct: number; duracaoMs: number };
  liberar: { estadoSecundarioMs: number; vazioPct: number };
  espelho: { espessuraInicial: number; gastoPorTiro: number; empurrao: number };
  /** A Refração: os fragmentos guardados por carga e a velocidade do respingo (células por segundo). */
  refracao: { guardadosPorCarga: number; velocidadeRespingo: number; sobraPct: number; sobraMaxPct: number };
  condensacao: { porDosePct: number };
  /** O Véu: até onde o chefe de uma dimensão sente quem está vestido; a emboscada ao sair, pelo chão em que ele está. */
  veu: { chefeRaio: number; emboscadaRaio: number; emboscadaPct: number; porTerreno: Partial<Record<string, Elemento>> };
  /** O rio do Caminho de Prata: a lentidão nos hostis, quanto dura, a velocidade dos aliados e o pulso que aplica. */
  prata: { lentidaoPct: number; lentidaoMs: number; rastroMs: number; ligadoMs: number; aliadosPct: number; pulsoMs: number };
  /** O Solve et Coagula: quanto o frasco dele alimenta e até onde vai sem partir de dentro de um círculo (células). */
  coagula: { alimentaPeso: number; alcanceSemCirculo: number };
  /**
   * 06/12/2026: a ultimate e os círculos. `diretaPct`: a força da ultimate que não vai a um círculo; o círculo da
   * ultimate dura `duracaoMs`, solta `vazioPct` % (dividido entre os círculos atingidos) vazio e mais até `cheioPct`
   * cheio, e a área e o alcance crescem até `raioMaisCheio` células.
   */
  ultimate: { diretaPct: number; duracaoMs: number; vazioPct: number; cheioPct: number; raioMaisCheio: number };
  /** O Artífice: quanto dura o elemento do frasco na arma dos aliados de dentro. */
  artifice: { armaMs: number };
  /** 13/12/2026 (D-226): o chão amaldiçoado que o Liberar deixa (combat/circulos/chao.ts). */
  chao: import('./chao').RegrasDoChao;
}

export function lerCirculo(l: Leitor, v: unknown): DefinicaoCirculo | undefined {
  if (v === undefined) return undefined;
  const o = l.objeto(v, 'circulo');
  const n = (k: string, padrao: number, max: number) => (o[k] === undefined ? padrao : l.numero(o, k, { min: 0, max }));
  return {
    tipo: l.opcao(o, 'tipo', TIPOS_CIRCULO),
    duracaoMs: n('duracaoMs', 12000, 60_000),
    cargaMax: n('cargaMax', 6, 20),
    busca: n('busca', 0, 10),
    quantidade: n('quantidade', 1, 10),
    respostaPct: n('respostaPct', 60, 500),
    liberarPct: n('liberarPct', 100, 500),
    estadoMs: n('estadoMs', 2000, 30_000),
    fraquezaPct: n('fraquezaPct', 0, 100),
    fixarMs: n('fixarMs', 0, 60_000),
  };
}

/** Quanto o círculo está cheio, de 0 a 1. */
export const cheioDe = (c: Pick<CirculoAlquimico, 'carga' | 'cargaMax'>): number => Math.max(0, Math.min(1, c.carga / Math.max(1, c.cargaMax)));

/** Distância euclidiana do ponto ao centro do círculo. */
export const distanciaAoCentro = (c: Pick<CirculoAlquimico, 'x' | 'y'>, p: { x: number; y: number }): number => Math.hypot(p.x - c.x, p.y - c.y);

/** O ponto (ou a célula) está dentro do círculo (a borda da célula conta). */
export const dentroDoCirculo = (c: Pick<CirculoAlquimico, 'x' | 'y' | 'raio'>, p: { x: number; y: number }): boolean => distanciaAoCentro(c, p) <= c.raio + 0.5;

/**
 * 12/12/2026: quem está dentro do círculo, pela posição contínua do corpo (a que a tela mostra). Pela célula ocupada,
 * alguém que se via dentro do anel desenhado podia contar como fora (e o contrário), até meia célula de diferença.
 */
export const corpoNoCirculo = (c: Pick<CirculoAlquimico, 'x' | 'y' | 'raio'>, e: { px: number; py: number }): boolean => dentroDoCirculo(c, { x: e.px, y: e.py });

/** O segmento de `a` a `b` cruza o círculo (a menor distância do centro ao segmento cabe no raio). */
export function segmentoCruza(c: Pick<CirculoAlquimico, 'x' | 'y' | 'raio'>, a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const comp = dx * dx + dy * dy;
  const t = comp === 0 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / comp));
  return Math.hypot(a.x + t * dx - c.x, a.y + t * dy - c.y) <= c.raio + 0.5;
}

/** As partes da mistura em proporção (0 a 1), da maior para a menor; o neutro conta, mas não vira elemento. */
export function proporcoes(c: Pick<CirculoAlquimico, 'mistura'>): { parte: ParteDaMistura; pct: number }[] {
  const total = Object.values(c.mistura).reduce((s, v) => s + v, 0);
  if (total <= 0) return [];
  return (Object.entries(c.mistura) as [ParteDaMistura, number][])
    .filter(([, v]) => v > 0)
    .map(([parte, v]) => ({ parte, pct: v / total }))
    .sort((a, b) => b.pct - a.pct || (a.parte < b.parte ? -1 : 1));
}

/** Clone explícito de um círculo (estado só com dados). */
export function clonarCirculo(c: CirculoAlquimico): CirculoAlquimico {
  return { ...c, mistura: { ...c.mistura }, doses: { ...c.doses }, pendentes: c.pendentes.map((p) => ({ ...p, partes: [...p.partes] })), fonte: { ...c.fonte }, ...(c.respingos && { respingos: c.respingos.map((r) => ({ ...r })) }), ...(c.ultimate && { ultimate: { ...c.ultimate } }) };
}
