// O roteiro da Forma Primordial, a ultimate única do Druida (marco 61, 12/12/2026, D-222; antes, as 21 do Aventureiro
// do marco 59). O círculo é o de pedras de pé (circulo.ts); aqui, a matéria do animal que vai crescer sobe em espiral
// em volta de quem conjura, a terra racha e brota em coroa, e no lançamento a fera desperta com um estouro e o gesto
// dela: o lobo arranha o chão em volta, o urso abre fendas, o falcão mergulha, o sapo chove lama, o tatu ergue placas,
// a revoada escurece o céu e o cervo floresce. Na quimera, o doador soma o gesto dele menor. O corpo gigante (a forma
// humanoide e grande) é do desenho do personagem; o roteiro só conta o despertar.

import type { Animal } from '../../../combat/druida/dados';
import type { NomeTextura } from '../pincel';
import { toqueDoEstilo } from './estilo-no-circulo';
import { brotos, chuva, coroa, explosao, fenda, giro, mergulho, ondas } from './gestos';
import { anel, cadaEtapa, pontosEm, quantas, type PalcoUltimate, type Roteiro } from './palco';

type Ponto = { x: number; y: number };

/** A matéria de cada animal: o que sobe na conjuração e o que chove no despertar, e a cor dela. */
const MATERIA: Readonly<Record<Animal, { textura: NomeTextura; cor: number }>> = {
  falcao: { textura: 'pena', cor: 0xe8e0d0 },
  lobo: { textura: 'garra', cor: 0xd8cbb6 },
  urso: { textura: 'rocha', cor: 0x9a7a58 },
  sapo: { textura: 'gota_viva', cor: 0x7fa65a },
  tatu: { textura: 'hexagono', cor: 0xb8a07c },
  revoada: { textura: 'pena', cor: 0x34303a },
  cervo: { textura: 'folha', cor: 0x9fcf7a },
};

/** O gesto do animal ao despertar (`escala` 1 no corpo, menor no doador da quimera). */
const GESTOS: Readonly<Record<Animal, (p: PalcoUltimate, ms: number, centro: Ponto, escala: number) => void>> = {
  // O lobisomem: as garras rasgam o chão em volta e o uivo corre em ondas.
  lobo: (p, ms, centro, e) => {
    brotos(p, ms, anel(centro, 1.3 * e, quantas(p, 4, 7)), 'garra', 1.1 * e, p.clara, true);
    ondas(p, ms + 120, () => centro, 2.4 * e, 2, 'onda_som');
  },
  // O homem-urso: o passo que treme abre fendas em estrela.
  urso: (p, ms, centro, e) => {
    for (const q of anel(centro, 2.6 * e, quantas(p, 3, 5))) fenda(p, ms, centro, q, 5);
    explosao(p, ms, centro, 1.6 * e);
  },
  // A harpia: sobe e cai em mergulho, e a batida das asas empurra.
  falcao: (p, ms, centro, e) => {
    mergulho(p, ms - 230, centro, 'pena', 1.8 * e);
    ondas(p, ms, () => centro, 2.2 * e, 1);
  },
  // O homem-sapo: a lama chove e empoça em volta.
  sapo: (p, ms, centro, e) => {
    chuva(p, ms, centro, 2 * e, quantas(p, 6, 10), 500, { textura: 'gota_viva', estouro: true });
    brotos(p, ms + 200, pontosEm(centro, 1.8 * e, quantas(p, 3, 5)), 'poca_veneno', 1 * e, 0x6f8f4a);
  },
  // O colosso de placas: as placas se erguem em anel e se fecham.
  tatu: (p, ms, centro, e) => {
    coroa(p, ms, centro, 1.4 * e, 'hexagono', 6, 1100);
    explosao(p, ms + 150, centro, 1.2 * e, 'leve');
  },
  // O homem-corvo: o bando gira no alto e escurece a área.
  revoada: (p, ms, centro, e) => {
    giro(p, ms, () => centro, 2 * e, 1400, 'pena', quantas(p, 8, 14), 2);
    brotos(p, ms + 300, pontosEm(centro, 2 * e, quantas(p, 3, 6)), 'fumaca2', 1.2 * e, 0x2a2630);
  },
  // O senhor da galhada: flores e raízes brotam em volta.
  cervo: (p, ms, centro, e) => {
    coroa(p, ms, centro, 2 * e, 'folha', 8, 1300);
    brotos(p, ms + 150, pontosEm(centro, 1.8 * e, quantas(p, 4, 7)), 'cintilar', 0.9 * e, 0xf4e6a8, true);
  },
};

/** A matéria subindo em espiral em volta de quem conjura (cresce com o rank). */
function subir(p: PalcoUltimate, a: Animal, centro: () => Ponto): void {
  const m = MATERIA[a];
  giro(p, 0, centro, 1.1 + 0.15 * p.rank, p.conjuraMs, m.textura, quantas(p, 6, 12), 2.5);
  coroa(p, Math.max(0, p.conjuraMs - 500), centro(), 1.6, 'espinho', 6, 700);
}

export const ROTEIROS_AVENTUREIRO: Readonly<Record<string, Roteiro>> = {
  ult_forma_primordial: (p) => {
    const corpo = p.forma?.corpo ?? 'lobo';
    const doador = p.forma?.doador ?? null;
    const L = p.conjuraMs;
    subir(p, corpo, () => p.origem());
    if (doador) giro(p, L * 0.4, () => p.origem(), 0.8, L * 0.6, MATERIA[doador].textura, quantas(p, 3, 6), 2);
    // O despertar: o estouro e a matéria chovendo em volta.
    explosao(p, L, p.origem(), 1.8);
    chuva(p, L, p.origem(), 2.2, quantas(p, 8, 14), 600, { textura: MATERIA[corpo].textura, estouro: false });
    toqueDoEstilo(p, p.origem(), 2.2, L);
    GESTOS[corpo](p, L + 80, p.origem(), 1);
    if (doador) GESTOS[doador](p, L + 260, p.origem(), 0.6);
    // A onda em volta (etapa 1): o gesto do corpo de novo, maior.
    cadaEtapa(p, 1, (ms) => { GESTOS[corpo](p, ms, p.origem(), 1.3); });
  },
};
