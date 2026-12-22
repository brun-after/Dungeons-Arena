// 22/12/2026. As duas cenas fecham as mesmas arestas, inclusive as montanhas que a colisão trata como paredes.
// A divisão é feita sobre os cantos da malha já alisada, em níveis, para também fechar os triângulos nas pontas.
import type { Bioma } from '../mundo/reino';
import { tipoEm, type Fase } from '../world/fase';
import type { RelevoDaTela } from './relevo-tela';

const ROCHA: Readonly<Record<Bioma, { rocha: number; borda: number }>> = {
  campo: { rocha: 0x4e4a44, borda: 0x3f5428 },
  floresta: { rocha: 0x45433c, borda: 0x324a28 },
  pantano: { rocha: 0x3e3c32, borda: 0x3c4428 },
  colinas: { rocha: 0x544c42, borda: 0x56602f },
  ruinas: { rocha: 0x4c4944, borda: 0x4a4a34 },
  neve: { rocha: 0x5a5e6a, borda: 0xd8e0ea },
  deserto: { rocha: 0x8a6a46, borda: 0xb8986a },
};

const SUBSOLO = { caverna: { rocha: 0x4d4842, borda: 0x5d5850 }, construido: { rocha: 0x7a7266, borda: 0x8a8276 } };

export function estiloDoPenhasco(fase: Fase) {
  if (fase.subsolo) return SUBSOLO[fase.subsolo];
  return fase.bioma && Object.hasOwn(ROCHA, fase.bioma) ? ROCHA[fase.bioma as Bioma] : ROCHA.campo;
}

export function temPiso(fase: Fase, cobertas: ReadonlySet<number>, x: number, y: number) {
  const t = tipoEm(fase, x, y);
  // O teto das cavernas, o vazio e os degraus que já têm peça de arte não participam da malha.
  return t !== 'vazio' && !(fase.subsolo && t === 'parede') && !cobertas.has(y * fase.largura + x);
}

export interface FaceDoPenhasco {
  x: number;
  y: number;
  sul: boolean;
  /** Na borda exterior a rocha desce por trás do terreno da região vizinha, até o nível zero. */
  limite: boolean;
  /** Sentido da face. Uma virada para norte ou oeste é invisível no isométrico. */
  frente: boolean;
  /** Intervalo ao longo da aresta, normalmente a célula inteira. */
  inicio: number;
  fim: number;
  altoA: number;
  altoB: number;
  peA: number;
  peB: number;
}

type Emitir = (f: FaceDoPenhasco) => void;

function aresta(emitir: Emitir, x: number, y: number, sul: boolean, limite: boolean, a: number, b: number, c: number, d: number) {
  const da = a - c;
  const db = b - d;
  if (!da && !db) return;
  if (da * db < 0) {
    // As duas rampas cruzam. Um único quadrilátero torcido renderizaria parte da face acima do piso.
    const t = da / (da - db);
    const h = a + t * (b - a);
    emitir({ x, y, sul, limite, frente: da > 0, inicio: 0, fim: t, altoA: Math.max(a, c), altoB: h, peA: Math.min(a, c), peB: h });
    emitir({ x, y, sul, limite, frente: db > 0, inicio: t, fim: 1, altoA: h, altoB: Math.max(b, d), peA: h, peB: Math.min(b, d) });
    return;
  }
  emitir({ x, y, sul, limite, frente: da + db > 0, inicio: 0, fim: 1,
    altoA: Math.max(a, c), altoB: Math.max(b, d), peA: Math.min(a, c), peB: Math.min(b, d) });
}

/** Cada aresta pertence à célula ao norte ou a oeste dela, mesmo quando a outra está em outro bloco. */
export function facesDaCelula(fase: Fase, r: RelevoDaTela, cobertas: ReadonlySet<number>, x: number, y: number, emitir: Emitir) {
  const { cantos: c, largura: w, altura: h } = r;
  const i = (y * w + x) * 4;
  const se = c[i + 2] ?? 0;
  const so = c[i + 3] ?? 0;
  const ne = c[i + 1] ?? 0;
  if (y + 1 === h) {
    if (fase.exterior) aresta(emitir, x, y + 1, true, true, so, se, 0, 0);
  } else {
    const j = i + w * 4;
    const a = c[j] ?? 0;
    const b = c[j + 1] ?? 0;
    if ((so !== a || se !== b) && temPiso(fase, cobertas, x, y + 1)) aresta(emitir, x, y + 1, true, false, so, se, a, b);
  }
  if (x + 1 === w) {
    if (fase.exterior) aresta(emitir, x + 1, y, false, true, ne, se, 0, 0);
  } else {
    const a = c[i + 4] ?? 0;
    const b = c[i + 7] ?? 0;
    if ((ne !== a || se !== b) && temPiso(fase, cobertas, x + 1, y)) aresta(emitir, x + 1, y, false, false, ne, se, a, b);
  }
}
