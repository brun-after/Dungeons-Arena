// As runas da tecnomagia: uma por construto, em duas versões (A e B) para escolha. Classe leva o losango, dimensão leva a
// fenda; a tecnomagia leva a porca sextavada no centro. Cada runa é desenhada só pela metade direita (x de 50 a 100) e
// se completa no espelho. No encaixe, cada peça entra com a metade dela e as duas se fecham na mesma porca.
import { arco, bezier, forma, quinas, talho, talhoPor, voltas, type Forma, type Ponto } from '@render/tracos-lamina';

export type Peca = 'canhao' | 'barreira' | 'bobina' | 'fole' | 'braco' | 'serra' | 'lente';
export type Versao = 'a' | 'b';
export const PECAS: readonly Peca[] = ['canhao', 'barreira', 'bobina', 'fole', 'braco', 'serra', 'lente'];
export const NOME_DA_RUNA: Readonly<Record<Peca, string>> = { canhao: 'Disparo', barreira: 'Guarda', bobina: 'Ruído', fole: 'Sopro', braco: 'Impacto', serra: 'Corte', lente: 'Foco' };

const hex = (r: number): Ponto[] => Array.from({ length: 6 }, (_, i): Ponto => [50 + Math.sin((i * Math.PI) / 3) * r, 50 - Math.cos((i * Math.PI) / 3) * r]);
/** A porca: igual em todas, é onde as metades se prendem. */
export const PORCA: readonly Forma[] = quinas(hex(9.5), 4.6, true);

/** Um dente de serra preso ao arco, com a ponta virada no sentido do giro. */
const dente = (g: number, r: number, alto: number): Forma => {
  const p = (a: number, d: number): Ponto => [50 + Math.cos((a * Math.PI) / 180) * d, 50 + Math.sin((a * Math.PI) / 180) * d];
  return forma(p(g - 13, r), ...bezier([p(g - 13, r), p(g - 2, r + alto * 0.35), p(g + 13, r + alto)]), ...bezier([p(g + 13, r + alto), p(g + 11, r + alto * 0.4), p(g + 9, r)]));
};

export const METADES: Readonly<Record<Peca, Readonly<Record<Versao, readonly Forma[]>>>> = {
  canhao: {
    // O canhão visto de cima, com o projétil saindo e a roda ao lado.
    a: [forma([50, 0], [58, 15], [50, 11]), talho([6, 6], [48, 22], [72, 22]), talho([5, 7.5], [64, 24], [68, 90]), talho([7, 7], [48, 93], [72, 93]), talho([5, 5], [68, 66], [86, 66]), talho([0.5, 10, 0.5], [89, 40], [89, 92])],
    // O clarão na boca do cano.
    b: [forma([50, 1], [55, 19], [50, 35]), talho([0.5, 8, 0.5], [59, 37], [82, 5]), talho([0.5, 8, 0.5], [65, 47], [98, 31]), talho([7, 7], [62, 63], [62, 97]), talho([6, 0.5], [60, 65], [88, 60])],
  },
  barreira: {
    // O escudo, com a segunda placa por dentro.
    a: [...quinas([[49, 10], [87, 17], [85, 58]], 7), talho([7, 7, 0.5], [85, 55], [80, 84], [49, 99]), talho([0.5, 5, 0.5], [70, 28], [72, 56], [59, 76])],
    // As placas encaixadas do muro.
    b: [...quinas([[48, 15], [80, 15], [80, 33], [64, 33]], 6.5), talho([7, 7], [68, 50], [97, 50]), ...quinas([[64, 67], [80, 67], [80, 85], [48, 85]], 6.5)],
  },
  bobina: {
    // O fio enrolado.
    a: quinas([[48, 5], [82, 16], [62, 29], [92, 40], [71, 50], [92, 60], [62, 71], [82, 84], [48, 95]], 5.5),
    // As ondas do ruído.
    b: [arco(50, 50, 20, -52, 52, [0.5, 6, 0.5]), arco(50, 50, 32, -56, 56, [0.5, 6.5, 0.5]), arco(50, 50, 45, -60, 60, [0.5, 7, 0.5]), talho([0.5, 5], [50, 8], [50, 36]), talho([0.5, 5], [50, 92], [50, 64])],
  },
  fole: {
    // O pulmão cheio.
    a: [talho([5, 5], [50, 1], [50, 22]), talho([5, 7, 9, 7, 0.5], [49, 21], [84, 8], [116, 92], [62, 108], [65, 68]), talho([0.5, 5, 0.5], [68, 42], [80, 52], [76, 76])],
    // O sopro que sobe e se enrola.
    b: [talhoPor([...bezier([[50, 97], [58, 72], [90, 78], [91, 44]]), ...voltas(73, 37, 18, 7, 20, -270).slice(1)], [3, 7, 7, 5, 0.5]), talho([0.5, 5, 0.5], [56, 34], [62, 18], [54, 3])],
  },
  braco: {
    // O braço dobrado, com o punho fechado em cima. No espelho são os dois braços de quem está dentro dele.
    a: [talho([6, 10, 8], [49, 75], [70, 68], [92, 72]), talho([8, 11], [93, 74], [82, 41]), talho([7.5, 7.5], [66, 33], [96, 33]), talho([7, 7], [69, 27], [69, 8]), talho([7, 7], [78.5, 27], [78.5, 3]), talho([7, 7], [88, 27], [88, 6]), talho([0.5, 5, 0.5], [57, 92], [73, 86], [90, 89])],
    // O punho que desce e racha o chão.
    b: [talho([6, 9], [58, 0], [62, 34]), talho([7, 7], [49, 66], [79, 66]), talho([8, 8], [54, 71], [54, 90]), talho([8, 8], [65, 71], [65, 88]), talho([7, 7], [75.5, 71], [75.5, 83]), talho([6, 0.5], [85, 72], [103, 54]), talho([6, 0.5], [85, 88], [104, 96])],
  },
  serra: {
    // O disco dentado.
    a: [arco(50, 50, 27, -90, 90, [6.5, 6.5]), ...[-74, -38, -2, 34, 70].map((g) => dente(g, 28, 19))],
    // As lâminas que giram.
    b: [forma(...bezier([[61, 44], [112, 36], [77, 0]]), ...bezier([[77, 0], [91, 27], [57, 37]])), forma(...bezier([[56, 61], [64, 112], [100, 77]]), ...bezier([[100, 77], [73, 91], [63, 57]]))],
  },
  lente: {
    // O raio que atravessa a lente e se divide em três.
    a: [talho([5, 6, 0.5], [50, 39], [50, 1]), talho([5, 7, 0.5], [57, 41], [94, 10]), talho([8, 6, 0.5], [49, 76], [78, 78], [96, 56]), talho([5, 0.5], [50, 78], [50, 99])],
    // A lupa.
    b: [arco(50, 42, 34, -90, 90, [6.5, 6.5]), arco(50, 42, 23, 12, 74, [0.5, 5, 0.5]), talho([9, 9], [50, 77], [50, 99]), talho([5, 0.5], [82, 42], [99, 42])],
  },
};

const espelho = (f: Forma): Forma => ({ t: 'forma', p: f.p.map((v, i) => (i % 2 ? v : 100 - v)) });
/** Os três grupos de uma runa: metade esquerda, metade direita e a porca. Um só construto usa a mesma peça dos dois lados. */
export const lados = (esq: Peca, dir: Peca, v: Readonly<Record<Peca, Versao>>): { esq: Forma[]; dir: readonly Forma[] } => ({ esq: METADES[esq][v[esq]].map(espelho), dir: METADES[dir][v[dir]] });
/** O sentido do polígono: todos iguais, para as peças que se tocam não abrirem buraco. */
const sentido = (p: readonly number[]): number => { let a = 0; for (let i = 0; i + 1 < p.length; i += 2) { const j = (i + 2) % p.length; a += (p[i] ?? 0) * (p[j + 1] ?? 0) - (p[j] ?? 0) * (p[i + 1] ?? 0); } return a; };
export const caminho = (fs: readonly Forma[]): string => fs.map((q) => { const f = sentido(q.p) < 0 ? { p: Array.from({ length: q.p.length / 2 }, (_, i) => q.p.slice(q.p.length - 2 * i - 2, q.p.length - 2 * i)).flat() } : q; let s = ''; for (let i = 0; i + 1 < f.p.length; i += 2) s += `${i ? 'L' : 'M'}${f.p[i]} ${f.p[i + 1]}`; return `${s}Z`; }).join('');
