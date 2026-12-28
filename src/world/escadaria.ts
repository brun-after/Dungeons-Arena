// Marco 57 (28/11/2026, D-210): as escadarias (e as rampas) que levam de um lugar a outro andando. Uma escadaria é
// uma faixa reta de células que muda de altura passo a passo, do lado do chão (o passo 0) ao lado do fim (o último
// passo), onde fica o gatilho: quem pisa no fim troca de lugar sem apertar nada. A troca acontece no meio da descida:
// do lado de cá se anda a primeira metade; do lado de lá se chega na outra metade (`passoDeChegada`) e se termina de
// andar. Vale para a entrada das estruturas no exterior, a chegada e a descida de cada andar e a saída do último.
// A forma é só o jeito (degraus de pedra ou a rampa acidentada da caverna); a regra de andar é o relevo (world/relevo.ts).
// Puro.

import type { Celula } from '../core/comandos';

/** Os degraus esculpidos (as construções) ou a rampa de terra e rocha (as cavernas e as minas). */
export type FormaDaDescida = 'degraus' | 'rampa';

/** Para que serve: chegar ao andar (vem de cima), descer ao próximo, sair (o fim do último), entrar (no exterior) ou
 * ligar dois níveis do mesmo andar (a interna, sem gatilho). */
export type PapelDaEscadaria = 'chegada' | 'descida' | 'saida' | 'entrada' | 'interna';

export interface Escadaria {
  papel: PapelDaEscadaria;
  forma: FormaDaDescida;
  /** O centro do passo 0 (o lado do chão). */
  x: number;
  y: number;
  /** O sentido do passo 0 para o fim (uma das quatro direções). */
  dx: number;
  dy: number;
  comprimento: number;
  /** Quantas células de largura (ímpar; a rampa pode ter as bordas tortas, ver `bordas`). */
  largura: number;
  /** A altura do chão de onde ela parte e a do fim (maior que o chão: sobe; menor: desce). */
  chao: number;
  fim: number;
  /** A entrada no exterior: o id da estrutura a que ela leva. */
  ref?: string;
  /** A entrada no exterior: a fachada (o tipo, o canto relativo ao passo 0 e o tamanho), para a peça de arte desenhar
   * as duas juntas (relativo: a escadaria muda de lugar no atlas e a fachada vai junto). */
  estrutura?: { tipo: string; ox: number; oy: number; largura: number; altura: number };
  /** A rampa: as células a mais (ou a menos) de cada lado, passo a passo (o contorno acidentado). */
  bordas?: readonly (readonly [number, number])[];
}

/** O sentido de quem anda do chão para o fim. */
export function sobe(e: Pick<Escadaria, 'chao' | 'fim'>): boolean {
  return e.fim > e.chao;
}

/** A altura do passo `i` (0 a comprimento − 1): reparte o desnível por igual, o último na altura do fim. */
export function alturaDoPasso(e: Pick<Escadaria, 'chao' | 'fim' | 'comprimento'>, i: number): number {
  const t = (Math.max(0, Math.min(e.comprimento - 1, i)) + 1) / e.comprimento;
  return Math.round(e.chao + (e.fim - e.chao) * t);
}

/** O centro do passo `i`. */
export function centroDoPasso(e: Pick<Escadaria, 'x' | 'y' | 'dx' | 'dy'>, i: number): Celula {
  return { x: e.x + e.dx * i, y: e.y + e.dy * i };
}

/** As células da escadaria, passo a passo, com o deslocamento lateral de cada uma (0 no meio). */
export function celulasDaEscadaria(e: Escadaria): { x: number; y: number; passo: number; lado: number }[] {
  const meia = Math.floor(e.largura / 2);
  // O lado perpendicular ao sentido.
  const px = -e.dy;
  const py = e.dx;
  const r: { x: number; y: number; passo: number; lado: number }[] = [];
  for (let i = 0; i < e.comprimento; i++) {
    const c = centroDoPasso(e, i);
    const [menos, mais] = e.bordas?.[i] ?? [0, 0];
    for (let l = -meia - menos; l <= meia + mais; l++) r.push({ x: c.x + px * l, y: c.y + py * l, passo: i, lado: l });
  }
  return r;
}

/** Faixa livre antes do primeiro degrau e, nas internas, depois do último. */
export function patamares(e: Escadaria): Celula[] {
  const pontos: Celula[] = [];
  const meia = Math.floor(e.largura / 2);
  for (const passo of e.papel === 'interna' ? [-1, e.comprimento] : [-1]) {
    const centro = centroDoPasso(e, passo);
    for (let l = -meia; l <= meia; l++) pontos.push({ x: centro.x - e.dy * l, y: centro.y + e.dx * l });
  }
  return pontos;
}

/** O passo do fim: quem pisa nele troca de lugar. */
export function ehDoGatilho(e: Escadaria, x: number, y: number): boolean {
  return passoEm(e, x, y) === e.comprimento - 1;
}

/** O passo da escadaria em (x, y), ou null fora dela. */
export function passoEm(e: Escadaria, x: number, y: number): number | null {
  const ix = Math.round(x);
  const iy = Math.round(y);
  for (const c of celulasDaEscadaria(e)) if (c.x === ix && c.y === iy) return c.passo;
  return null;
}

/**
 * Onde se chega vindo do outro lado: a célula do meio, a `recuo` passos do fim (a outra metade da descida, que se
 * termina andando). Longe o bastante do gatilho para não voltar na hora.
 */
export function passoDeChegada(e: Pick<Escadaria, 'x' | 'y' | 'dx' | 'dy' | 'comprimento'>, recuo = 3): Celula {
  return centroDoPasso(e, Math.max(0, e.comprimento - 1 - recuo));
}

/** A primeira escadaria com o papel, se houver. */
export function escadariaDoPapel(lista: readonly Escadaria[] | undefined, papel: PapelDaEscadaria): Escadaria | null {
  return lista?.find((e) => e.papel === papel) ?? null;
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
export function escadariaSob(fase: { escadarias?: readonly Escadaria[] }, e: Celula): Escadaria | null {
  if (!fase.escadarias?.length) return null;
  return gatilhosDe(fase.escadarias).get(chaveDaCelula(Math.round(e.x), Math.round(e.y))) ?? null;
}
