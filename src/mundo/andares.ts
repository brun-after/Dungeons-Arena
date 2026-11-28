// Marco 56 (27/11/2026, D-209): os andares das masmorras do Mundo. Cada andar é uma fase gerada à parte (a semente
// leva o andar), com as salas da masmorra repartidas entre eles: o chefe só no último. Marco 57 (28/11/2026, D-210):
// cada andar é um lugar só, contínuo (world/subsolo/), na forma que o tipo da estrutura pede naquela profundidade (a
// cripta que vira caverna lá embaixo); chega-se por uma escadaria (ou rampa) que vem de cima e desce-se pela outra,
// andando. Quanto mais fundo, mais alto o nível dos monstros, mais deles e menos luz. Puro.

import { BALANCE_PADRAO, type Balance } from '../core/contexto';
import type { FormaDaDescida } from '../world/escadaria';
import type { FormaDoAndar, PedidoDoAndar, RegrasDoSubsolo } from '../world/subsolo/andar';
import type { DescidaPedida } from '../world/subsolo/esboco';
import type { MasmorraDoMundo } from './reino';

export interface RegrasDosAndares {
  salasPorAndar: number;
  raioDoGrupo: number;
  subsolo: RegrasDoSubsolo;
  /** A escadaria entre os andares (e a de saída) e a da entrada no exterior: o comprimento e o desnível. */
  descida: { comprimento: number; desnivel: number };
  entrada: { comprimento: number; desnivel: number };
  /** O perigo pela profundidade: níveis a mais por andar, um inimigo a mais por área a cada tantos andares. */
  nivelPorAndar: number;
  inimigosExtraACada: number;
  /** A luz de quem anda cai isto por andar abaixo do primeiro, até o mínimo (%). */
  luzPctPorAndar: number;
  luzPctMin: number;
  /** Pelo tipo da estrutura: a forma da entrada e a de cada andar (o último vale para os de baixo). */
  tipos: Readonly<Record<string, { entrada: FormaDaDescida; andares: readonly FormaDoAndar[] }>>;
}

/** O andar só existe com pelo menos 3 salas (o último precisa de 3 para ter o chefe). */
const SALAS_MIN_POR_ANDAR = 3;

/** Quantos andares a masmorra tem: o do reino, ou um a cada `salasPorAndar` salas. */
export function andaresDe(m: Pick<MasmorraDoMundo, 'salas' | 'andares'>, balance: Balance = BALANCE_PADRAO): number {
  const pedido = m.andares ?? Math.ceil(m.salas / Math.max(1, balance.mundo.andares.salasPorAndar));
  return Math.max(1, Math.min(pedido, Math.floor(m.salas / SALAS_MIN_POR_ANDAR)));
}

/** As salas do andar `n` (1 é o de cima): a divisão por igual, a sobra nos de cima. */
export function salasDoAndar(salas: number, n: number, total: number): number {
  const base = Math.floor(salas / total);
  return base + (n <= salas % total ? 1 : 0);
}

const PADRAO = { entrada: 'degraus', andares: ['construido'] } as const;

/** A forma do andar `n` da estrutura do tipo dado. */
export function formaDoAndar(r: RegrasDosAndares, tipo: string, n: number): FormaDoAndar {
  const lista = (r.tipos[tipo] ?? PADRAO).andares;
  return lista[Math.min(n - 1, lista.length - 1)] ?? 'construido';
}

/** A escadaria de um andar segue a forma dele: degraus na construção, rampa na caverna. */
export function formaDaEscada(f: FormaDoAndar): FormaDaDescida {
  return f === 'caverna' ? 'rampa' : 'degraus';
}

/** A forma da entrada (no exterior) da estrutura do tipo dado. */
export function formaDaEntrada(r: RegrasDosAndares, tipo: string): FormaDaDescida {
  return (r.tipos[tipo] ?? PADRAO).entrada;
}

/**
 * O pedido do andar `n` de `total`: a chegada vem de cima na forma da escada de baixo do andar de cima (a mesma
 * escada, a outra metade); a de baixo desce ao próximo ou, no último, é a saída (que sobe de volta). Na torre, tudo
 * ao contrário: sobe-se para o próximo andar.
 */
export function pedidoDoAndar(r: RegrasDosAndares, o: { tipo: string; torre: boolean; numero: number; total: number; semente: number; salas: number }): PedidoDoAndar {
  const forma = formaDoAndar(r, o.tipo, o.numero);
  const acima: FormaDaDescida = o.numero === 1 ? formaDaEntrada(r, o.tipo) : formaDaEscada(formaDoAndar(r, o.tipo, o.numero - 1));
  const sentido = o.torre ? -1 : 1;
  const escada = (f: FormaDaDescida, desnivel: number): DescidaPedida => ({ forma: f, comprimento: r.descida.comprimento, desnivel });
  return {
    semente: o.semente,
    salas: o.salas,
    forma,
    chegada: escada(acima, r.descida.desnivel * sentido),
    baixo: o.numero < o.total ? { papel: 'descida', pedida: escada(formaDaEscada(forma), -r.descida.desnivel * sentido) } : { papel: 'saida', pedida: escada(formaDaEscada(forma), r.descida.desnivel * sentido) },
  };
}

/** O perigo do andar: os níveis a mais e os inimigos a mais por área. */
export function perigoDoAndar(r: RegrasDosAndares, numero: number): { niveis: number; inimigosExtra: number } {
  const fundo = Math.max(0, numero - 1);
  return { niveis: fundo * r.nivelPorAndar, inimigosExtra: r.inimigosExtraACada > 0 ? Math.floor(fundo / r.inimigosExtraACada) : 0 };
}

/** A fração da luz de quem anda no andar (1 no primeiro). */
export function luzDoAndar(r: RegrasDosAndares, numero: number): number {
  return Math.max(r.luzPctMin, 100 - Math.max(0, numero - 1) * r.luzPctPorAndar) / 100;
}
