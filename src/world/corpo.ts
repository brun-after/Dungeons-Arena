// Marco 26 (25/10/2026, D-104): o corpo redondo do movimento livre. Puro e determinístico (só soma, produto, divisão
// e raiz): o mesmo resultado no cliente (predição) e no servidor.
// - a célula (i, j) ocupa o quadrado [i − 0,5, i + 0,5] × [j − 0,5, j + 0,5]; o centro é o inteiro;
// - o corpo é um círculo de raio r; ele cabe num ponto se não encosta em nenhuma célula bloqueada;
// - a linha de visão do corpo é a faixa do segmento com o raio, amostrada a cada `PASSO_AMOSTRA`;
// - suavizar o caminho é puxar a corda: de cada ponto, o nó mais distante que o corpo alcança em linha reta.

import type { Celula } from '../core/comandos';
import { passavel, type Fase } from './fase';

/** Distância entre amostras da linha de visão, em células (menor que o raio: nenhuma quina passa entre duas). */
const PASSO_AMOSTRA = 0.2;
/** Quantos nós à frente a suavização olha de cada ponto (trechos retos de até ~24 células). */
const ALCANCE_SUAVIZAR = 24;

/** Quais células barram o corpo além do terreno (as muralhas táticas, o perigo que a IA evita). */
export type Barreira = (x: number, y: number) => boolean;

/** Distância até sair do círculo no rumo unitário (ux, uy). O ponto (dx, dy) é relativo ao centro. */
export function distanciaAteBorda(dx: number, dy: number, ux: number, uy: number, raio: number): number {
  const folga = raio ** 2 - dx * dx - dy * dy;
  if (folga < -1e-9) return 0;
  const projecao = dx * ux + dy * uy;
  return Math.sqrt(projecao ** 2 + Math.max(0, folga)) - projecao;
}

/** A distância ao quadrado de (x, y) até o ponto mais próximo da célula (i, j). */
function distancia2(x: number, y: number, i: number, j: number): number {
  const qx = Math.max(i - 0.5, Math.min(x, i + 0.5));
  const qy = Math.max(j - 0.5, Math.min(y, j + 0.5));
  return (x - qx) * (x - qx) + (y - qy) * (y - qy);
}

/** O círculo toca a célula (i, j) e se aproxima dela? Quem já encostava pode se afastar ou passar de lado. */
export function invadeCelula(x: number, y: number, r: number, i: number, j: number, origem: Celula | null): boolean {
  const depois = distancia2(x, y, i, j);
  return depois < r * r && (!origem || depois < distancia2(origem.x, origem.y, i, j));
}

/** O corpo de raio `r` cabe em (x, y): não encosta em célula intransitável nem barrada. */
export function corpoCabe(fase: Fase, x: number, y: number, r: number, barreira: Barreira | null = null, liberada: Barreira | null = null, origem: Celula | null = null): boolean {
  for (let j = Math.round(y - r); j <= Math.round(y + r); j++) {
    for (let i = Math.round(x - r); i <= Math.round(x + r); i++) {
      // Marco 40 (13/11/2026, D-164): `liberada` abre células fechadas (o telhado, para quem voa).
      const barra = (!passavel(fase, i, j) && !liberada?.(i, j)) || barreira?.(i, j);
      if (barra && invadeCelula(x, y, r, i, j, origem)) return false;
    }
  }
  return true;
}

/** O corpo vai de `a` a `b` em linha reta sem encostar em nada (amostrado ao longo do segmento). */
export function linhaLivre(fase: Fase, a: Celula, b: Celula, r: number, barreira: Barreira | null = null): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / PASSO_AMOSTRA));
  for (let k = 1; k <= n; k++) {
    if (!corpoCabe(fase, a.x + (dx * k) / n, a.y + (dy * k) / n, r, barreira)) return false;
  }
  return true;
}

/**
 * Puxa a corda do caminho de células (sem a origem): devolve só os pontos onde o corpo muda de rumo, cada trecho em
 * linha reta. Sem atalho possível, o caminho fica nó a nó (o corpo nunca é mandado por onde não passa).
 */
export function suavizarCaminho(fase: Fase, origem: Celula, celulas: readonly Celula[], r: number, barreira: Barreira | null = null): Celula[] {
  const saida: Celula[] = [];
  let de = origem;
  let i = 0;
  while (i < celulas.length) {
    // Avança enquanto o nó seguinte ainda é visível a partir de `de` (até `ALCANCE_SUAVIZAR` nós: custo linear).
    let ate = i;
    for (let k = i + 1; k < Math.min(celulas.length, i + ALCANCE_SUAVIZAR); k++) {
      const c = celulas[k];
      if (!c || !linhaLivre(fase, de, c, r, barreira)) break;
      ate = k;
    }
    const ponto = celulas[ate];
    if (!ponto) break;
    saida.push({ x: ponto.x, y: ponto.y });
    de = ponto;
    i = ate + 1;
  }
  return saida;
}
