// A escala da cena 3D (protótipo da cena inteira em three.js, 09/12/2026, D-220). Uma unidade do mundo 3D é uma
// célula; a célula (x, y) da grade vira o ponto (x, altura, y): a câmera ortográfica fica a 45° de giro e 30° de
// elevação, a mesma do palco vivo e das ferramentas de sprites (tools/objetos/pagina.ts), e o chão sai 2:1 como na
// matriz iso de render/projecao.ts. No zoom 1 cabem CELULA_PX px de tela por unidade na horizontal.
// As alturas da cena 2D são px de tela (o relevo sobe `pxPorNivel` por nível; a parede, `paredeIso.altura` células
// de tela). Uma altura h do mundo 3D aparece h·cos30° na tela: as de lá viram unidades dividindo por cos30°.
// Puro (sem three nem DOM): os testes usam igual.

import { CELULA_PX } from '../camera-calculo';

/** A elevação da câmera (30°) e o giro (45°): os mesmos do palco vivo. */
export const ELEVACAO_3D = Math.PI / 6;
export const COS_ELEVACAO = Math.cos(ELEVACAO_3D);

/** Unidades do mundo 3D por nível de relevo (a mesma altura na tela que a cena 2D). */
export function unidadesPorNivel(pxPorNivel: number): number {
  return pxPorNivel / (CELULA_PX * COS_ELEVACAO);
}

/** A altura da parede em unidades (`altura` é a de render/paredes-iso.ts, em células de tela). */
export function alturaDaParede(altura: number): number {
  return altura / COS_ELEVACAO;
}

/** A posição da câmera (direção unitária, do alvo para a câmera): x e z iguais, y pela elevação. */
export function direcaoDaCamera(): { x: number; y: number; z: number } {
  return { x: COS_ELEVACAO * Math.SQRT1_2, y: Math.sin(ELEVACAO_3D), z: COS_ELEVACAO * Math.SQRT1_2 };
}

/**
 * A meia largura e a meia altura da vista (unidades) para uma tela de `largura`×`altura` px no `zoom`: a horizontal
 * da câmera mede CELULA_PX·zoom px por unidade, como a cena 2D.
 */
export function meiaVista(largura: number, altura: number, zoom: number): { x: number; y: number } {
  const porUnidade = CELULA_PX * zoom;
  return { x: largura / 2 / porUnidade, y: altura / 2 / porUnidade };
}

/**
 * 10/12/2026 (D-221): o ponto do chão no nível zero (células) que a câmera 2D põe no centro da tela. A câmera do Pixi
 * escala o mundo por `zoom` e o desloca por (`posX`, `posY`); a projeção iso leva o plano à tela com o deslocamento
 * `tx` (render/projecao.ts). Desfazendo as duas, a cena 3D olha para o mesmo ponto.
 */
export function centroNoChao(zoom: number, posX: number, posY: number, largura: number, altura: number, tx: number): { x: number; y: number } {
  const px = (largura / 2 - posX) / zoom;
  const py = (altura / 2 - posY) / zoom;
  const u = (px - tx) / Math.SQRT1_2;
  const v = (2 * py) / Math.SQRT1_2;
  return { x: (u + v) / 2 / CELULA_PX, y: (v - u) / 2 / CELULA_PX };
}

/**
 * As células que a vista alcança: o retângulo da grade que contém o losango visto (com folga), para carregar o chão,
 * o cenário e as construções por bloco. `cx`, `cy` é o centro (células).
 */
export function celulasDaVista(cx: number, cy: number, largura: number, altura: number, zoom: number, folga = 4): [number, number, number, number] {
  const m = meiaVista(largura, altura, zoom);
  // Na tela, a horizontal anda (x − y)/√2 e a vertical (x + y)·sen30°/√2: o retângulo da tela cobre, na grade,
  // um losango de meias diagonais √2·m.x e √2·m.y / sen30°.
  const a = Math.SQRT2 * m.x;
  const b = (Math.SQRT2 * m.y) / Math.sin(ELEVACAO_3D);
  const r = (a + b) / 2 + folga;
  return [Math.floor(cx - r), Math.floor(cy - r), Math.ceil(cx + r), Math.ceil(cy + r)];
}
