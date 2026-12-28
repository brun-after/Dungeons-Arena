// Marco 57 (28/11/2026, D-210): o andar construído (a cripta, o templo, o castelo, a torre). Não são salas ligadas por
// corredores: é um salão só, de contorno recortado (cantos de rocha que entram), dividido em terraços de alturas
// diferentes (a partição em pedaços, cada um num nível). Onde dois terraços se encontram em alturas diferentes, a borda
// é um pequeno penhasco de alvenaria (o balcão de onde se vê o de baixo), com escadarias largas descendo por ela; onde
// têm a mesma altura, às vezes uma arcada (o muro com os vãos) os separa. Os terraços grandes ganham colunatas. As áreas
// para povoar são os terraços. Puro e semeado.

import { aleatorio, escolher, inteiro, type EstadoRng } from '../../core/rng';
import { alturaDoPasso, celulasDaEscadaria, patamares, type Escadaria } from '../escadaria';
import { chao, gradeDeRocha, soAMaiorMancha, type Sala } from './esboco';

export interface ParametrosConstruido {
  largura: number;
  altura: number;
  margem: number;
  base: number;
  /** Os desníveis possíveis de um terraço para a base (sorteados por terraço). */
  niveis: readonly number[];
  /** O dragão: o terraço e o vão mínimos para ele passar (world/porte-dragoes.ts). */
  porte?: { sala: number; corredor: number };
}

/** O menor lado de um terraço. */
const LADO_MIN = 7;

interface No {
  x: number;
  y: number;
  l: number;
  a: number;
}

function partir(rng: EstadoRng, no: No, folhas: No[], ladoMin: number): void {
  const podeL = no.l >= ladoMin * 2;
  const podeA = no.a >= ladoMin * 2;
  if ((!podeL && !podeA) || (no.l * no.a < ladoMin * ladoMin * 5 && aleatorio(rng) < 0.25)) {
    folhas.push(no);
    return;
  }
  const vertical = podeL && (!podeA || no.l > no.a || (no.l === no.a && aleatorio(rng) < 0.5));
  if (vertical) {
    const corte = inteiro(rng, ladoMin, no.l - ladoMin);
    partir(rng, { x: no.x, y: no.y, l: corte, a: no.a }, folhas, ladoMin);
    partir(rng, { x: no.x + corte, y: no.y, l: no.l - corte, a: no.a }, folhas, ladoMin);
  } else {
    const corte = inteiro(rng, ladoMin, no.a - ladoMin);
    partir(rng, { x: no.x, y: no.y, l: no.l, a: corte }, folhas, ladoMin);
    partir(rng, { x: no.x, y: no.y + corte, l: no.l, a: no.a - corte }, folhas, ladoMin);
  }
}

/** A fronteira entre dois terraços: a linha (x ou y fixo, a primeira célula do segundo) e o trecho em comum. */
interface Fronteira {
  a: number;
  b: number;
  vertical: boolean;
  linha: number;
  de: number;
  ate: number;
}

function fronteiras(folhas: readonly No[]): Fronteira[] {
  const r: Fronteira[] = [];
  folhas.forEach((a, i) => { folhas.forEach((b, j) => {
    if (a.x + a.l === b.x) {
      const de = Math.max(a.y, b.y);
      const ate = Math.min(a.y + a.a, b.y + b.a) - 1;
      if (ate - de >= 2) r.push({ a: i, b: j, vertical: true, linha: b.x, de, ate });
    }
    if (a.y + a.a === b.y) {
      const de = Math.max(a.x, b.x);
      const ate = Math.min(a.x + a.l, b.x + b.l) - 1;
      if (ate - de >= 2) r.push({ a: i, b: j, vertical: false, linha: b.y, de, ate });
    }
  }); });
  return r;
}

/** O andar construído: a grade, as alturas, os terraços (para povoar) e as escadarias entre eles. */
export function gerarConstruido(rng: EstadoRng, p: ParametrosConstruido): { grade: string[][]; alturas: Uint8Array; salas: Sala[]; internas: Escadaria[]; largura: number; altura: number } {
  const largura = p.largura + p.margem * 2;
  const altura = p.altura + p.margem * 2;
  const { grade, alturas } = gradeDeRocha(largura, altura, p.base);
  const m = p.margem;
  const ladoMin = Math.max(LADO_MIN, (p.porte?.sala ?? 0) + 2);
  const por = (x: number, y: number, ch: string) => {
    const linha = grade[y];
    if (linha && x >= 1 && y >= 1 && x < largura - 1 && y < altura - 1) linha[x] = ch;
  };
  // O salão todo e os cantos de rocha que entram nele (o contorno em L, em T, em cruz).
  for (let y = m; y < m + p.altura; y++) for (let x = m; x < m + p.largura; x++) por(x, y, '.');
  if (!p.porte) {
    for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      if (aleatorio(rng) < 0.45) continue;
      const l = inteiro(rng, 3, Math.floor(p.largura * 0.35));
      const a = inteiro(rng, 3, Math.floor(p.altura * 0.35));
      const x0 = cx === 0 ? m : m + p.largura - l;
      const y0 = cy === 0 ? m : m + p.altura - a;
      for (let y = y0; y < y0 + a; y++) for (let x = x0; x < x0 + l; x++) por(x, y, '#');
    }
  }
  // Os terraços, cada um num nível.
  const folhas: No[] = [];
  partir(rng, { x: m, y: m, l: p.largura, a: p.altura }, folhas, ladoMin);
  // 29/11/2026: o andar do dragão também tem níveis (o salão todo plano era um vazio): o dragão voa, e as escadarias
  // têm a largura do corredor dele.
  const nivel = folhas.map(() => p.base + escolher(rng, p.niveis));
  folhas.forEach((f, i) => {
    for (let y = f.y; y < f.y + f.a; y++) for (let x = f.x; x < f.x + f.l; x++) alturas[y * largura + x] = nivel[i] ?? p.base;
  });
  const internas: Escadaria[] = [];
  const nasEscadas = new Set<number>();
  const pisar = (e: Escadaria, acima: number) => {
    // Testa toda a largura e os dois patamares antes de alterar qualquer altura.
    const faixa = celulasDaEscadaria({ ...e, x: e.x - e.dx, y: e.y - e.dy, comprimento: e.comprimento + 2 });
    for (const c of faixa) {
      const k = c.y * largura + c.x;
      if (!chao(grade, c.x, c.y) || nasEscadas.has(k) || alturas[k] !== (c.passo <= acima ? e.chao : e.fim)) return false;
    }
    internas.push(e);
    for (const c of patamares(e)) nasEscadas.add(c.y * largura + c.x);
    for (const c of celulasDaEscadaria(e)) {
      alturas[c.y * largura + c.x] = alturaDoPasso(e, c.passo);
      nasEscadas.add(c.y * largura + c.x);
    }
    return true;
  };
  for (const fr of fronteiras(folhas)) {
    const ha = nivel[fr.a] ?? p.base;
    const hb = nivel[fr.b] ?? p.base;
    // A célula da fronteira no terraço `a` (antes da linha) e no `b` (na linha).
    const celula = (t: number, lado: 'a' | 'b') => (fr.vertical ? { x: lado === 'a' ? fr.linha - 1 : fr.linha, y: t } : { x: t, y: lado === 'a' ? fr.linha - 1 : fr.linha });
    const aberto = (t: number) => { const ca = celula(t, 'a'); const cb = celula(t, 'b'); return chao(grade, ca.x, ca.y) && chao(grade, cb.x, cb.y); };
    if (ha === hb) {
      // A arcada: o muro na fronteira, com vãos de duas células a cada quatro (nunca fecha a passagem); para o dragão,
      // vãos da largura do corredor dele.
      if (aleatorio(rng) < 0.55) continue;
      const vao = p.porte?.corredor ?? 2;
      for (let t = fr.de + 1; t < fr.ate; t++) if ((t - fr.de) % (vao + 2) >= vao && aberto(t)) {
        const c = celula(t, 'a');
        if (!nasEscadas.has(c.y * largura + c.x)) por(c.x, c.y, '#');
      }
      continue;
    }
    // As escadarias largas pela borda: uma, ou duas na fronteira longa, do terraço alto para o baixo.
    const altoEhA = ha > hb;
    const passos = Math.abs(ha - hb);
    const quantas = fr.ate - fr.de > 14 && !p.porte ? 2 : 1;
    for (let q = 0; q < quantas; q++) {
      const largo = Math.max(p.porte?.corredor ?? 3, escolher(rng, [3, 3, 5]));
      const trecho = Math.floor((fr.ate - fr.de + 1) / quantas);
      const sentido = altoEhA ? 1 : -1;
      const dx = fr.vertical ? sentido : 0, dy = fr.vertical ? 0 : sentido;
      // Desloca a escada ao longo da borda e distribui os degraus pelos dois terraços.
      // Se não couber uma larga, ainda pode caber a de três células.
      const inicioTrecho = fr.de + q * trecho;
      const folga = Math.floor(largo / 2) + 1;
      const meio = trecho > 2 * folga ? inteiro(rng, folga, trecho - folga - 1) : Math.floor(trecho / 2);
      colocar: for (const largura of largo > 3 && !p.porte ? [largo, 3] : [largo]) {
        for (let i = 0; i < trecho; i++) {
          const t = (meio + i) % trecho;
          if (t < Math.floor(largura / 2) || t >= trecho - Math.floor(largura / 2)) continue;
          const borda = celula(inicioTrecho + t, altoEhA ? 'a' : 'b');
          for (let acima = 1; acima <= passos; acima++) {
            const x = borda.x - dx * (acima - 1), y = borda.y - dy * (acima - 1);
            if (pisar({ papel: 'interna', forma: 'degraus', x, y, dx, dy, comprimento: passos, largura, chao: Math.max(ha, hb), fim: Math.min(ha, hb) }, acima)) break colocar;
          }
        }
      }
    }
  }
  // As colunatas dos terraços grandes: só no chão plano em volta (nunca numa escadaria nem na borda).
  folhas.forEach((f, i) => {
    if (f.l < 9 || f.a < 8 || aleatorio(rng) < 0.35) return;
    const h = nivel[i];
    // Para o dragão, o vão entre as colunas passa ele (corredor).
    const passo = p.porte ? p.porte.corredor + escolher(rng, [1, 2]) : escolher(rng, [3, 4]);
    for (let y = f.y + 2; y < f.y + f.a - 2; y += passo) {
      for (let x = f.x + 2; x < f.x + f.l - 2; x += passo) {
        let plano = true;
        for (let dy = -1; dy <= 1 && plano; dy++) for (let dx = -1; dx <= 1 && plano; dx++) {
          const k = (y + dy) * largura + x + dx;
          plano = chao(grade, x + dx, y + dy) && alturas[k] === h && !nasEscadas.has(k);
        }
        if (plano) por(x, y, '#');
      }
    }
  });
  // Recortes e arcadas não podem deixar bolsões sem acesso no mapa.
  soAMaiorMancha(grade, largura, altura);
  const salas: Sala[] = folhas.map((f) => ({ x: f.x, y: f.y, l: f.l, a: f.a }));
  return { grade, alturas, salas, internas, largura, altura };
}
