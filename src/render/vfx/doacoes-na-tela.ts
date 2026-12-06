// O que cada doação mostra na tela (marco 59, 06/12/2026, D-214). A fusão pela doação desenha o quadro de quem conduz
// (a figura de cada pulso, em fenomeno-alquimico.ts) e, por cima, só o que o outro doou: a peça que voa vestida da
// matéria dele, o que fica no caminho e o que volta a quem lançou. Só desenho.

import type { Fenomeno } from '../../combat/fusao/fenomenos';
import { brotar, feixe, orbitar, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import { sai } from './pincel';
import type { TexturaRica } from './texturas';

/** No primeiro pulso, o caminho da doação de `de` até `centro`. */
export function desenharDoacao(c: CenaVfx, f: Fenomeno, de: P, centro: P, cor: number, materia: TexturaRica, primeiro: boolean): void {
  if (!f.doado) return;
  const passos = Math.max(1, Math.round(Math.hypot(centro.x - de.x, centro.y - de.y)));
  const ao = (i: number): P => ({ x: de.x + ((centro.x - de.x) * i) / passos, y: de.y + ((centro.y - de.y) * i) / passos });
  if (primeiro && f.ancora === 'mira') {
    // A peça que voa até a mira, já vestida da matéria doada.
    tween(c, { textura: materia, de, para: centro, s: [0.9, 1.1], a: [1, 0.9], cor, aditivo: true, ms: 160, curva: sai, ...(f.traco === 'queda' && { subir: -40 }) });
  }
  if (primeiro) {
    switch (f.traco) {
      case 'filamento': feixe(c, de, centro, cor, 0.5, 320); break;
      case 'ponta': tween(c, { textura: 'lamina', de: centro, para: { x: centro.x + (centro.x - de.x) / passos, y: centro.y + (centro.y - de.y) / passos }, s: [0.8, 0.6], a: [1, 0], cor, aditivo: true, ms: 200 }); break;
      case 'sulco': for (let i = 1; i < passos; i++) brotar(c, ao(i), 'espinho', cor, 0.55, 420, false, i * 30); break;
      case 'vinculo': orbitar(c, () => centro, 'elo', cor, { n: c.reduzido ? 3 : 6, raio: 0.9, ms: 500, voltas: 0.5 }); break;
      case 'salto': feixe(c, centro, { x: centro.x + 2, y: centro.y - 1 }, cor, 0.4, 220); break;
      default: break;
    }
  }
  // O que volta a quem lançou: a vida tirada sobe como gotas até a origem.
  if (f.efeito === 'roubo_de_vida' || f.traco === 'sifao') {
    for (let i = 0; i < (c.reduzido ? 1 : 3); i++) tween(c, { textura: 'gota_viva', de: centro, para: de, s: [0.5, 0.25], a: [0.9, 0.4], cor: 0xd84050, ms: 360, atrasoMs: i * 70, curva: sai, subir: -18 });
  }
  if (f.sustento && primeiro) orbitar(c, () => centro, 'hexagono', cor, { n: c.reduzido ? 3 : 6, raio: 1.1, ms: 600, voltas: 0.3, aditivo: true });
}
