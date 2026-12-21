// O frasco do Alquimista em voo (marco 60, 05/12/2026, D-215): o vidro sobe numa parábola e cai no alvo, girando, com
// o líquido da cor do golpe por dentro e a sombra que corre no chão embaixo dele. Só desenho: a rota é a do núcleo (o
// tiro `porCima` só acerta na célula mirada); a altura sai da fração do caminho já feito.

import type { Graphics } from 'pixi.js';

/** Os ids dos básicos de frasco (as oito armas do Alquimista e o eco deles). */
export const ehFrasco = (habilidadeId: string): boolean => habilidadeId.startsWith('frasco_');

/** A altura do topo do arco, em px, para um voo de `celulas` células (curto sobe pouco, longo sobe mais). */
export const alturaDoArco = (celulas: number): number => Math.min(56, 10 + 7 * celulas);

/** A fração do voo (0 na mão, 1 no chão) pelo que falta e pelo total. */
export function fracaoDoVoo(restante: number, total: number): number {
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - restante / total));
}

/**
 * Desenha o frasco em (x, yChao) erguido pela parábola: `t` é a fração do voo, `alto` o topo do arco, `giro` o ângulo
 * do vidro (gira no ar), `cor` o líquido.
 */
export function desenharFrascoEmVoo(g: Graphics, x: number, yChao: number, t: number, alto: number, giro: number, cor: number, escala = 1, elevacao = 0): void {
  const h = alto * 4 * t * (1 - t);
  // A sombra encolhe quando o frasco está alto.
  const s = 1 - (0.45 * h) / Math.max(1, alto);
  g.ellipse(x, yChao, 4.2 * s * escala, 1.8 * s * escala).fill({ color: 0x1c1a14, alpha: 0.45 * s });
  const y = yChao - h - elevacao;
  const c = Math.cos(giro);
  const sn = Math.sin(giro);
  const p = (u: number, v: number): [number, number] => [x + (u * c - v * sn) * escala, y + (u * sn + v * c) * escala];
  // O bojo redondo (o vidro claro por fora, o líquido por dentro, abaixo do gargalo).
  const [bx, by] = p(0, 1.5);
  g.circle(bx, by, 4.6 * escala).fill({ color: 0xe8f4f0, alpha: 0.55 }).stroke({ width: 1, color: 0xf8fffc, alpha: 0.85 });
  const [lx, ly] = p(0, 2.4);
  g.circle(lx, ly, 3.4 * escala).fill({ color: cor, alpha: 0.9 });
  // O gargalo e a rolha.
  g.poly([...p(-1.4, -2.2), ...p(1.4, -2.2), ...p(1.4, -6), ...p(-1.4, -6)]).fill({ color: 0xe8f4f0, alpha: 0.7 });
  g.poly([...p(-1.7, -6), ...p(1.7, -6), ...p(1.5, -8.2), ...p(-1.5, -8.2)]).fill({ color: 0x8a6a44 });
  // O brilho do vidro (fica do mesmo lado, como a luz).
  g.circle(bx - 1.8 * escala, by - 1.6 * escala, 1.1 * escala).fill({ color: 0xffffff, alpha: 0.85 });
}
