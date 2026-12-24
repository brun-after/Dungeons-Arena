// Runas das classes (marco 26, 28/10/2026, D-116). Um símbolo por classe, desenhado em traços num quadro de 100 × 100
// com a cor da classe. Refeitas em 23/12/2026 (D-232) com o traço de lâmina (tracos-lamina.ts) e um losango, a alma, em
// todas; as dos elementos seguem em linhas de espessura única. A mesma fonte desenha no DOM (ui/runa-dom.ts:
// seleção de classe, livros e skills de classe) e no Pixi (sobre a cabeça dos jogadores, render/sprites.ts).
// `coresDasRunas` dá cores diferentes aos jogadores da mesma classe, iguais em todos os clientes.

import type { Graphics } from 'pixi.js';
import type { Entidade } from '../entities/entidade';
import { arco, espelhar, forma, girar, gota, losango, talho } from './tracos-lamina';

/** Um traço da runa: linha por pontos (fechada ou não), curva quadrática, círculo ou forma cheia (x, y, x, y…). */
export type Traco =
  | { t: 'linha'; p: readonly number[]; fechar?: boolean }
  | { t: 'curva'; de: readonly [number, number]; controle: readonly [number, number]; ate: readonly [number, number] }
  | { t: 'circulo'; x: number; y: number; r: number; cheio?: boolean }
  | { t: 'forma'; p: readonly number[] };

/** A espessura do traço no quadro de 100. */
export const TRACO_RUNA = 5;

export interface Runa {
  cor: number;
  tracos: readonly Traco[];
}

export const RUNAS: Readonly<Record<string, Runa>> = {
  // A espada cravada, com a guarda em chifres e os dois talhos da fúria.
  guerreiro: {
    cor: 0xc0392b,
    tracos: [
      forma([50, 95], [44.5, 82], [45.5, 40], [54.5, 40], [55.5, 82]),
      talho([5, 5], [50, 40], [50, 20]),
      losango(50, 13, 6, 7),
      ...espelhar(talho([8, 7, 0.5], [50, 40], [22, 44], [24, 26], [12, 10]), talho([0.5, 6, 0.5], [22, 54], [26, 72], [39, 86])),
    ],
  },
  // O triângulo com um elemento em cada ponta, o círculo rompido e o núcleo aceso.
  mago: {
    cor: 0x4a7fd6,
    tracos: [
      ...girar([0, 120, 240], [talho([3, 7.5, 3], [50, 17], [54, 45], [82, 72.5]), arco(50, 54, 37, -64, 4, [0.5, 6, 0.5]), losango(50, 10, 6, 9)], 50, 54),
      losango(50, 54, 7, 11),
    ],
  },
  // A flecha que atravessa a mira partida.
  arqueiro: {
    cor: 0xd4ac0d,
    tracos: [
      forma([50, 3], [61, 27], [50, 21], [39, 27]),
      talho([5, 5], [50, 21], [50, 86]),
      losango(50, 54, 8, 11),
      ...espelhar(arco(50, 54, 25, -62, 62, [0.5, 6.5, 0.5]), talho([5, 0.5], [75, 54], [95, 54]), talho([6, 0.5], [50, 84], [37, 97]), talho([5, 0.5], [50, 74], [40, 85])),
    ],
  },
  // As três almas que se erguem da foice.
  necromante: {
    cor: 0x8b68d9,
    tracos: [
      talho([0.5, 11, 0.5], [10, 48], [50, 108], [90, 48]),
      talho([5, 3], [50, 76], [50, 36]),
      gota(50, 22, 32, 8),
      ...espelhar(talho([4, 2.5], [31, 70], [31, 48]), gota(31, 38, 26, 6.5)),
      losango(50, 91, 4.5, 7),
    ],
  },
  // Marco 60 (05/12/2026, D-215): o Alquimista: o sinal do mercúrio (a matéria que muda) dentro do círculo traçado.
  alquimista: {
    cor: 0x7cb342,
    tracos: [
      talho([0.5, 8, 0.5], [28, 6], [50, 42], [72, 6]),
      { t: 'circulo', x: 50, y: 39, r: 14 },
      losango(50, 39, 4.5, 6),
      talho([5.5, 5.5, 0.5], [50, 53], [50, 98]),
      talho([0.5, 5.5, 0.5], [31, 70], [69, 70]),
      ...espelhar(arco(50, 46, 40, 82, 0, [1, 6.5, 0.5]), losango(90, 36, 4, 5)),
    ],
  },
  // O Artífice (marco 63, 23/12/2026, D-239): a engrenagem aberta em duas, presa por um eixo, com a alma no meio dela.
  tecnoartifice: {
    cor: 0xd86fb8,
    tracos: [
      losango(50, 50, 8, 12),
      forma([50, 3], [57, 16], [50, 27], [43, 16]),
      forma([50, 97], [57, 84], [50, 73], [43, 84]),
      ...espelhar(
        arco(50, 50, 29, -66, 66, [1, 9, 1]),
        talho([8, 5], [76, 50], [97, 50]),
        talho([7, 4.5], [70, 30], [86, 14]),
        talho([7, 4.5], [70, 70], [86, 86]),
        talho([0.5, 4, 0.5], [58, 38], [66, 50], [58, 62]),
      ),
    ],
  },
  // O Druida (marco 61): a galhada, o tronco e a raiz em garras, com a alma entre os galhos.
  aventureiro: {
    cor: 0x3f9d8f,
    tracos: [
      ...espelhar(
        talho([6, 7, 5, 0.5], [50, 64], [8, 62], [6, 26], [27, 3]),
        talho([5, 0.5], [30, 58], [31, 34]),
        talho([5, 0.5], [18, 46], [3, 32]),
        talho([4, 0.5], [16, 27], [35, 17]),
        talho([6, 5, 0.5], [50, 72], [32, 76], [27, 96]),
      ),
      losango(50, 36, 7, 12),
      talho([5, 9, 6, 0.5], [50, 58], [50, 72], [50, 84], [50, 98]),
    ],
  },
};

export const runaDe = (classeId: string | null | undefined): Runa | null => (classeId ? (RUNAS[classeId] ?? null) : null);

/** Gira a matiz de uma cor (em graus), mantendo saturação e luminosidade. */
export function girarMatiz(cor: number, graus: number): number {
  const r = ((cor >> 16) & 0xff) / 255;
  const g = ((cor >> 8) & 0xff) / 255;
  const b = (cor & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + graus) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const canal = (v: number) => Math.round((v + m) * 255);
  return (canal(r1) << 16) | (canal(g1) << 8) | canal(b1);
}

/** Os giros de matiz do 2º, 3º… jogador da mesma classe (bem separados entre si e da cor da classe). */
const GIROS = [180, 90, 270, 45, 225, 135, 315] as const;

/**
 * A cor da runa de cada jogador (pura e determinística): os jogadores de cada classe, em ordem de id; o primeiro fica
 * com a cor da classe, os seguintes com a matiz girada.
 */
export function coresDasRunas(entidades: readonly Entidade[]): Map<string, number> {
  const porClasse = new Map<string, string[]>();
  for (const e of entidades) {
    if (e.controlador === 'ia' || e.invocacao || !runaDe(e.classeId)) continue;
    const classe = e.classeId ?? '';
    const lista = porClasse.get(classe) ?? [];
    lista.push(e.id);
    porClasse.set(classe, lista);
  }
  const cores = new Map<string, number>();
  for (const [classe, ids] of porClasse) {
    const base = RUNAS[classe]?.cor ?? 0xffffff;
    [...ids].sort().forEach((id, i) => cores.set(id, i === 0 ? base : girarMatiz(base, GIROS[(i - 1) % GIROS.length] ?? 180)));
  }
  return cores;
}

function caminho(g: Graphics, runa: Runa, escala: number, ox: number, oy: number): void {
  const px = (v: number) => ox + v * escala;
  for (const tr of runa.tracos) {
    if (tr.t === 'forma') continue;
    if (tr.t === 'circulo') {
      g.circle(px(tr.x), oy + tr.y * escala, tr.r * escala);
      continue;
    }
    if (tr.t === 'curva') {
      g.moveTo(px(tr.de[0]), oy + tr.de[1] * escala).quadraticCurveTo(px(tr.controle[0]), oy + tr.controle[1] * escala, px(tr.ate[0]), oy + tr.ate[1] * escala);
      continue;
    }
    g.moveTo(px(tr.p[0] ?? 0), oy + (tr.p[1] ?? 0) * escala);
    for (let i = 2; i + 1 < tr.p.length; i += 2) g.lineTo(px(tr.p[i] ?? 0), oy + (tr.p[i + 1] ?? 0) * escala);
    if (tr.fechar) g.closePath();
  }
}

/**
 * Desenha a runa centrada em (0, 0) com `tamanho` px de lado: um contorno escuro por baixo (legível sobre qualquer
 * chão) e o traço na cor. Os círculos cheios ganham preenchimento.
 */
export function desenharRuna(g: Graphics, classeId: string, cor: number, tamanho: number): void {
  const runa = runaDe(classeId);
  if (runa) desenharTracos(g, runa, cor, tamanho);
}

/**
 * As formas cheias em tamanho pequeno (a runa sobre a cabeça e o selo do chefe): a ponta fina do talho fica com menos de
 * 1 px e o contorno escuro fecha os vãos. Abaixo de `atePx`, a cor ganha um reforço e o contorno afina.
 */
const FORMA_PEQUENA = { atePx: 40, reforco: 0.6, contorno: 2.4 } as const;
const CONTORNO = 3;

/** Os traços de uma runa qualquer (as das classes, as dos elementos e as das dimensões). */
export function desenharTracos(g: Graphics, runa: Runa, cor: number, tamanho: number): void {
  const escala = tamanho / 100;
  const o = -tamanho / 2;
  const largura = TRACO_RUNA * escala;
  const pequena = tamanho < FORMA_PEQUENA.atePx;
  const reforco = pequena ? FORMA_PEQUENA.reforco : 0;
  const contorno = (pequena ? FORMA_PEQUENA.contorno : CONTORNO) + reforco;
  const linhas = runa.tracos.some((tr) => tr.t !== 'forma');
  const formas = runa.tracos.flatMap((tr) => (tr.t === 'forma' ? [tr.p.map((v) => o + v * escala)] : []));
  if (linhas) {
    caminho(g, runa, escala, o, o);
    g.stroke({ width: largura + CONTORNO, color: 0x0b0a10, alpha: 0.85, cap: 'round', join: 'round' });
  }
  for (const p of formas) g.poly(p, true).stroke({ width: contorno, color: 0x0b0a10, alpha: 0.85, cap: 'round', join: 'round' });
  if (linhas) {
    caminho(g, runa, escala, o, o);
    g.stroke({ width: largura, color: cor, cap: 'round', join: 'round' });
  }
  for (const p of formas) {
    g.poly(p, true).fill(cor);
    if (reforco) g.poly(p, true).stroke({ width: reforco, color: cor, cap: 'round', join: 'round' });
  }
  for (const tr of runa.tracos) if (tr.t === 'circulo' && tr.cheio) g.circle(o + tr.x * escala, o + tr.y * escala, tr.r * escala).fill(cor);
}
