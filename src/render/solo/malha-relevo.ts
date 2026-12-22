// O chão assado sobre o relevo (marco 43, 15/11/2026, D-177). O canvas do bloco continua o mesmo (pintado de cima,
// sem altura); em vez do sprite plano, vira uma malha de um quadrado por célula, com os quatro cantos erguidos pela
// altura de render/relevo-tela.ts. A camada do chão tem a matriz do isométrico, então erguer um ponto na tela é
// deslocá-lo no plano por (−d, −d), com d = altura / k (k = 1/√2): só o y da tela muda.
// Os quadrados não dividem os cantos: entre duas células de alturas diferentes além da encosta fica o vão, que a face
// do penhasco cobre (render/relevo-iso.ts).

import { MeshSimple, type Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import type { RelevoDaTela } from '../relevo-tela';

const K = Math.SQRT1_2;

/** Quanto deslocar no plano (x e y) para subir `px` na tela. */
export function deslocamentoNoPlano(px: number): number {
  return px / K;
}

export interface RecorteDoBloco {
  bx: number;
  by: number;
  fimX: number;
  fimY: number;
}

/** Mesmo contorno no solo provisório e na textura pronta, inclusive na junção de dois blocos. */
export function verticesDaCelula(relevo: RelevoDaTela, x: number, y: number): number[] {
  const k = (y * relevo.largura + x) * 4;
  const d = (c: number) => deslocamentoNoPlano((relevo.cantos[k + c] ?? 0) * relevo.pxPorNivel);
  const no = d(0), ne = d(1), se = d(2), so = d(3);
  const px = x * CELULA_PX;
  const py = y * CELULA_PX;
  const fimX = px + CELULA_PX;
  const fimY = py + CELULA_PX;
  return [px - no, py - no, fimX - ne, py - ne, fimX - se, fimY - se, px - so, fimY - so];
}

export function malhaDoBloco(textura: Texture, relevo: RelevoDaTela, r: RecorteDoBloco): MeshSimple {
  const colunas = r.fimX - r.bx;
  const linhas = r.fimY - r.by;
  const total = colunas * linhas;
  const vertices = new Float32Array(total * 8);
  const uvs = new Float32Array(total * 8);
  const indices = new Uint32Array(total * 6);
  let i = 0;
  for (let y = r.by; y < r.fimY; y++) {
    for (let x = r.bx; x < r.fimX; x++) {
      vertices.set(verticesDaCelula(relevo, x, y), i * 8);
      const u0 = (x - r.bx) / colunas;
      const u1 = (x + 1 - r.bx) / colunas;
      const v0 = (y - r.by) / linhas;
      const v1 = (y + 1 - r.by) / linhas;
      uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
      const v = i * 4;
      indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
      i++;
    }
  }
  return new MeshSimple({ texture: textura, vertices, uvs, indices });
}

/** O deslocamento no plano do centro da célula (para o que se desenha por célula no chão: água, enfeites). */
export function deslocamentoDaCelula(relevo: RelevoDaTela | null, x: number, y: number): number {
  if (!relevo) return 0;
  return deslocamentoNoPlano(relevo.alturaPx((x + 0.5) * CELULA_PX, (y + 0.5) * CELULA_PX));
}
