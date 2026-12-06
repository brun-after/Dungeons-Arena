// D-174 (14/11/2026): o toque da afinidade dominante do personagem. Marco 59 (06/12/2026, D-214): a assinatura da
// classe e o sinal do estilo por cima da família de ultimate saíram com as famílias (o círculo de conjuração de cada
// ultimate já traz a classe e o estilo); o toque da afinidade ficou aqui. Só desenho.

import { tween } from './blocos';
import type { CenaVfx, P } from './cena';
import { conjuracaoDaRuna, COR_DA_RUNA, materiaDaRuna, type Runa } from './manifestacao-runa';
import { sai } from './pincel';

/**
 * O toque da afinidade dominante do personagem (a mais forte, quando se destaca e não é a da própria skill): um fio da
 * matéria dela no golpe ou em volta da ultimate, mais presente quanto mais forte ela é.
 */
export function toqueDominante(c: CenaVfx, runa: Runa, faixa: number, em2: P, largo: boolean): void {
  const i = Math.max(0, Math.min(10, faixa)) / 10;
  if (i <= 0) return;
  const cor = COR_DA_RUNA[runa];
  c.particulas.emitirLista(largo ? materiaDaRuna(runa, 0.4 + 0.6 * i) : conjuracaoDaRuna(runa, 0.5 + 0.5 * i), em2.x, em2.y, cor);
  if (largo) tween(c, { textura: 'choque', de: em2, s: [0.4, 1.6 + i], sy: [0.2, 0.8 + 0.5 * i], a: [0.7 * i + 0.2, 0], cor, aditivo: true, ms: 520, curva: sai, noChao: true });
}
