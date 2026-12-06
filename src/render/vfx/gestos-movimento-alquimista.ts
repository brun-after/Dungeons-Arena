// Os gestos dos movimentos do Alquimista (marco 60, 05/12/2026, D-215), feitos à mão. Só desenho:
// - Solve et Coagula: o corpo se desfaz em gotas onde estava, o frasco voa em arco e, onde o vidro quebra, a matéria se
//   junta de volta (o corpo se refaz pela chegada em corpo-movimento.ts);
// - Caminho de Prata entre dois círculos: o fio de mercúrio liga os dois e ele atravessa por dentro dele;
// - a emboscada ao sair do Véu: o chão se ergue no material do terreno (pedra em estacas, a água em onda gelada, o mato
//   em bolhas de veneno) em volta e sob cada atingido.

import type { Elemento } from '../../combat/elementos';
import type { PontoVisual } from '../../entities/entidade';
import { cair, clarao, feixe, ondaDeChoque, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import { cercar, emVolta, estourar, fechar, subir } from './gestos-base';
import { sai } from './pincel';

const OURO = 0xd8c07a;
const PRATA = 0xdfe8f0;
const VIDRO = 0xe8f4f0;

/** O frasco que voa em arco de `de` a `para` e chama `aoChegar` quando quebra. */
function frascoEmArco(c: CenaVfx, de: P, para: P, cor: number, ms: number, aoChegar: () => void): void {
  const dist = Math.hypot(para.x - de.x, para.y - de.y);
  c.tocar({
    ms,
    aoFim: aoChegar,
    desenhar: (t, _ms, p) => {
      const chao = { x: de.x + (para.x - de.x) * t, y: de.y + (para.y - de.y) * t };
      const s = c.chao(chao);
      const ar = c.tela(chao);
      const h = Math.min(70, 14 + 6 * dist) * 4 * t * (1 - t);
      p.desenhar('ponto', s.x, s.y, { sx: 0.35, sy: 0.15, alpha: 0.35, cor: 0x1c1a14 });
      p.desenhar('frasco', ar.x, ar.y - h, { sx: 0.6, sy: 0.6, alpha: 1, rot: t * 10, cor });
    },
  });
}

/** Solve et Coagula: desfaz, voa, quebra e refaz. */
export function gestoDoSolve(c: CenaVfx, de: P, para: P, msDeVoo: number): void {
  // Solve: o corpo vira gotas douradas que sobem e somem.
  subir(c, de, 'gota_viva', OURO, 6, 0.9, 420, 0.35);
  estourar(c, de, 'cintilar', OURO, 6, 0.6, 300, 0.3);
  frascoEmArco(c, de, para, OURO, msDeVoo, () => {
    // Coagula: o vidro quebra e a matéria se junta no lugar.
    estourar(c, para, 'caco', VIDRO, 7, 0.8, 300, 0.35);
    fechar(c, para, 'gota_viva', OURO, 8, 1.1, 260, 0.4);
    tween(c, { textura: 'circulo_alquimico', de: para, s: [1.6, 0.6], a: [0.8, 0], rot: [0, 1.6], cor: OURO, aditivo: true, ms: 320, curva: sai, noChao: true });
    clarao(c, para, OURO, 1.1, 160);
  });
}

/** Caminho de Prata entre dois círculos: o fio de mercúrio e o corpo correndo por dentro dele. */
export function gestoDaPonteDePrata(c: CenaVfx, de: P, para: P): void {
  feixe(c, de, para, PRATA, 0.5, 520);
  for (let i = 0; i < 6; i++) {
    tween(c, { textura: 'gota_viva', de, para, s: [0.35, 0.25], a: [1, 0.2], cor: PRATA, aditivo: true, ms: 220, atrasoMs: i * 35 });
  }
  estourar(c, para, 'gota_viva', PRATA, 6, 0.8, 300, 0.3);
}

/** A emboscada do Véu: o chão se ergue no material do terreno. */
export function gestoDaEmboscada(c: CenaVfx, em: P, raio: number, elemento: Elemento | null, alvos: readonly PontoVisual[]): void {
  switch (elemento) {
    case 'gelo':
      // A água do chão vira onda e congela no fim.
      ondaDeChoque(c, em, 0x9fd8ff, raio + 1, 420, 'onda_som');
      for (const p of alvos) tween(c, { textura: 'gelo', de: p, s: [0.4, 0.9], sy: [0.3, 1.2], a: [1, 0], cor: 0xcfeeff, ms: 700, subir: -6 });
      break;
    case 'veneno':
      // O mato solta o veneno guardado em bolhas e névoa.
      for (const p of [em, ...alvos]) {
        c.marca('poca_veneno', p.x, p.y, 0x8fd14f, 0.9, 1200, true);
        subir(c, p, 'gota_viva', 0x8fd14f, 4, 1, 600, 0.3);
      }
      break;
    default:
      // Pedra e terra: as estacas brotam em anel e sob quem estava perto.
      cercar(c, em, 'espinho', 0x8a7258, 8, raio, 0.9, 800);
      for (const p of alvos) {
        tween(c, { textura: 'espinho', de: p, s: [0.3, 1.1], sy: [0.2, 1.4], a: [1, 0], cor: 0x9a8268, ms: 700, subir: -10, curva: sai });
        c.marca('rachadura', p.x, p.y, 0x5a4636, 0.7, 1200);
      }
      break;
  }
  emVolta(em, 0.6, 5, Math.random()).forEach((p, i) => { cair(c, p, 'rocha', 0x8a7258, { altura: 0.6, ms: 220, tamanho: 0.3, atrasoMs: i * 30 }); });
}
