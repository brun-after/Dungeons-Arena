// Marco 57 (28/11/2026, D-210): o esboço de um andar do subsolo do Mundo (as masmorras e os covis). Um andar é um
// lugar só, contínuo: a caverna de forma natural (subsolo/caverna.ts) ou a construção de salões com níveis
// (subsolo/construido.ts), os dois com relevo de verdade (`alturas`). Aqui fica o que os dois têm em comum: a grade com
// a margem de rocha em volta, as áreas para povoar (em ordem de distância da chegada: a última é a do chefe), e as
// escadarias cavadas da borda do andar para fora, pela rocha: a de chegada (vem de cima) e a de descida (ou a de
// saída, no último andar), cada uma com o gatilho no fim (world/escadaria.ts). Puro e semeado.

import type { Celula } from '../../core/comandos';
import { alturaDoPasso, celulasDaEscadaria, patamares, passoDeChegada, type Escadaria, type FormaDaDescida, type PapelDaEscadaria } from '../escadaria';

export interface Sala {
  x: number;
  y: number;
  l: number;
  a: number;
}

/** Uma escadaria pedida ao esboço: a forma e quanto ela sobe (positivo) ou desce (negativo) até o fim. */
export interface DescidaPedida {
  forma: FormaDaDescida;
  desnivel: number;
  comprimento: number;
}

export interface EsbocoDoSubsolo {
  forma: 'caverna' | 'construido';
  largura: number;
  altura: number;
  /** '#' rocha ou parede, '.' chão. */
  grade: string[][];
  alturas: Uint8Array;
  /** As áreas para povoar, da mais perto da chegada à mais longe (a do chefe). */
  salas: Sala[];
  /** Onde se chega (a outra metade da escadaria de chegada). */
  inicio: Celula;
  /** O fim da escadaria de baixo (a descida ou a saída), onde fica a saída da fase. */
  fim: Celula | null;
  escadarias: Escadaria[];
}

export const VIZ4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** A grade toda de rocha, com o chão do andar todo em `base`. */
export function gradeDeRocha(largura: number, altura: number, base: number): { grade: string[][]; alturas: Uint8Array } {
  return { grade: Array.from({ length: altura }, () => Array.from({ length: largura }, () => '#')), alturas: new Uint8Array(largura * altura).fill(base) };
}

export function chao(grade: readonly (readonly string[])[], x: number, y: number): boolean {
  return grade[y]?.[x] === '.';
}

/** A distância a pé (passos em 4 direções) de `de` a cada célula de chão (−1 onde não se chega). */
export function distancias(grade: readonly (readonly string[])[], largura: number, altura: number, de: Celula): Int32Array {
  const d = new Int32Array(largura * altura).fill(-1);
  if (!chao(grade, de.x, de.y)) return d;
  const fila = [de.y * largura + de.x];
  d[fila[0] as number] = 0;
  for (let i = 0; i < fila.length; i++) {
    const k = fila[i] as number;
    const x = k % largura;
    const y = (k - x) / largura;
    for (const [dx, dy] of VIZ4) {
      const nx = x + dx;
      const ny = y + dy;
      const nk = ny * largura + nx;
      if (nx < 0 || ny < 0 || nx >= largura || ny >= altura || d[nk] !== -1 || !chao(grade, nx, ny)) continue;
      d[nk] = (d[k] ?? 0) + 1;
      fila.push(nk);
    }
  }
  return d;
}

/** Só a maior mancha de chão fica; o resto vira rocha. Devolve quantas células ficaram. */
export function soAMaiorMancha(grade: string[][], largura: number, altura: number): number {
  const marca = new Int32Array(largura * altura).fill(-1);
  let melhor = -1;
  let tamanhoMelhor = 0;
  let id = 0;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (marca[y * largura + x] !== -1 || !chao(grade, x, y)) continue;
      const fila = [y * largura + x];
      marca[fila[0] as number] = id;
      for (let i = 0; i < fila.length; i++) {
        const k = fila[i] as number;
        const cx = k % largura;
        const cy = (k - cx) / largura;
        for (const [dx, dy] of VIZ4) {
          const nx = cx + dx;
          const ny = cy + dy;
          const nk = ny * largura + nx;
          if (nx < 0 || ny < 0 || nx >= largura || ny >= altura || marca[nk] !== -1 || !chao(grade, nx, ny)) continue;
          marca[nk] = id;
          fila.push(nk);
        }
      }
      if (fila.length > tamanhoMelhor) {
        tamanhoMelhor = fila.length;
        melhor = id;
      }
      id++;
    }
  }
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (chao(grade, x, y) && marca[y * largura + x] !== melhor) (grade[y] as string[])[x] = '#';
  return tamanhoMelhor;
}

/** Uma linha reta da escadaria cabe a partir de `c` no sentido (dx, dy): toda de rocha e dentro do mapa, com folga. */
function cabe(grade: readonly (readonly string[])[], largura: number, altura: number, c: Celula, dx: number, dy: number, comprimento: number, meia: number): boolean {
  for (let i = 1; i <= comprimento + 1; i++) {
    for (let l = -meia - 1; l <= meia + 1; l++) {
      const x = c.x + dx * i - dy * l;
      const y = c.y + dy * i + dx * l;
      if (x < 1 || y < 1 || x >= largura - 1 || y >= altura - 1 || chao(grade, x, y)) return false;
    }
  }
  return true;
}

/**
 * Cava a escadaria a partir da célula de chão `de`, para fora (pela rocha), no sentido dado: o passo 0 encosta no
 * chão do andar, e o fim fica fechado pela rocha. As alturas vão do chão de `de` ao fim pedido.
 */
export function cavarEscadaria(esb: Pick<EsbocoDoSubsolo, 'grade' | 'alturas' | 'largura'>, de: Celula, dx: number, dy: number, papel: PapelDaEscadaria, pedida: DescidaPedida, largura: number): Escadaria {
  const h0 = esb.alturas[de.y * esb.largura + de.x] ?? 0;
  const e: Escadaria = { papel, forma: pedida.forma, x: de.x + dx, y: de.y + dy, dx, dy, comprimento: pedida.comprimento, largura, chao: h0, fim: h0 + pedida.desnivel };
  // A abertura usa a largura inteira, mesmo no contorno irregular de uma caverna.
  for (const c of patamares(e)) {
    const linha = esb.grade[c.y];
    if (linha) linha[c.x] = '.';
    esb.alturas[c.y * esb.largura + c.x] = h0;
  }
  for (const c of celulasDaEscadaria(e)) {
    const linha = esb.grade[c.y];
    if (!linha || c.x < 1 || c.x >= linha.length - 1) continue;
    linha[c.x] = '.';
    esb.alturas[c.y * esb.largura + c.x] = Math.max(0, alturaDoPasso(e, c.passo));
  }
  return e;
}

/**
 * O ponto de onde sai uma escadaria para fora do andar: entre as células de chão aceitas, a mais avançada num sentido
 * em que a linha da escadaria (com a largura e uma célula de folga) passa só por rocha. Tenta os sentidos na ordem dada.
 */
export function pontaPara(grade: readonly (readonly string[])[], largura: number, altura: number, aceita: (x: number, y: number) => boolean, sentidos: readonly (readonly [number, number])[], comprimento: number, larguraDaEscada: number, reservadas: ReadonlySet<number>): { de: Celula; dx: number; dy: number } | null {
  const meia = Math.floor(larguraDaEscada / 2);
  let alternativa = null;
  for (const [dx, dy] of sentidos) {
    const candidatos: Celula[] = [];
    for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (chao(grade, x, y) && aceita(x, y)) candidatos.push({ x, y });
    // Os mais avançados no sentido primeiro.
    candidatos.sort((a, b) => b.x * dx + b.y * dy - (a.x * dx + a.y * dy) || a.y - b.y || a.x - b.x);
    for (const c of candidatos) {
      if (!cabe(grade, largura, altura, c, dx, dy, comprimento, meia)) continue;
      let livre = true, amplo = true;
      for (let l = -meia; l <= meia; l++) {
        const x = c.x - dy * l, y = c.y + dx * l;
        if (reservadas.has(y * largura + x)) livre = false;
        if (!chao(grade, x, y) || !chao(grade, x - dx, y - dy)) amplo = false;
      }
      if (!livre) continue;
      if (amplo) return { de: c, dx, dy };
      alternativa ??= { de: c, dx, dy };
    }
  }
  return alternativa;
}

/** Ordena as áreas pela distância a pé da chegada (a primeira a mais perto). */
export function ordenarSalas(salas: Sala[], d: Int32Array, largura: number): Sala[] {
  const dist = (s: Sala) => {
    let m = Infinity;
    for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) {
      const v = d[y * largura + x] ?? -1;
      if (v >= 0 && v < m) m = v;
    }
    return m;
  };
  return salas.map((s) => ({ s, d: dist(s) })).filter((x) => Number.isFinite(x.d)).sort((a, b) => a.d - b.d).map((x) => x.s);
}

/** A chegada: o passo de chegada da escadaria (a outra metade dela). */
export function inicioDa(e: Escadaria): Celula {
  return passoDeChegada(e, Math.min(3, Math.floor(e.comprimento / 2)));
}
