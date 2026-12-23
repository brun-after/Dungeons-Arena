// As runas das dimensões (23/12/2026, D-232). Até aqui a dimensão usava a runa do elemento do sotaque, a mesma das
// magias; agora cada uma tem a sua, com a fenda por onde as criaturas entram em Filo no centro (em Fulgúria, o próprio
// raio é a fenda). A cor é a de data/dimensoes.json. Aparecem no medalhão da entrada das masmorras e nos avisos do chefe
// (pela fonte, ui/runa-texto.ts) e no selo do chefe (render/marca-de-chefe.ts).

import type { Runa } from './runas';
import { arco, bezier, espelhar, fenda, forma, girar, losango, ponto, quinas, talho, talhoPor, voltas, type Ponto } from './tracos-lamina';

const SEIS = [0, 60, 120, 180, 240, 300];

/** As presas da mandíbula de cima de Umbrália; as de baixo são o reflexo delas. */
const PRESAS: readonly (readonly Ponto[])[] = [
  [[46, 18.5], [57, 16.5], [55, 38]],
  [[34, 29], [43, 20], [45, 38]],
  [[28, 40], [33, 30], [38, 43]],
];

export const RUNAS_DIMENSOES: Readonly<Record<string, Runa['tracos']>> = {
  // A fornalha: o triângulo do fogo aberto em línguas, com a brasa no centro.
  ignarea: [
    ...espelhar(
      forma([5, 95], ...bezier([[9, 85], [36, 58], [16, 38], [45, 3]]), ...bezier([[45, 3], [28, 38], [45, 62], [25, 86]]), [50.5, 86], [50.5, 95]),
      talho([0.5, 6, 0.5], [14, 64], [4, 46], [17, 28]),
    ),
    fenda(50, 55, 23, 7.5),
  ],
  // O floco com o cristal de seis faces no meio e a fenda presa dentro.
  hiemalia: [
    ...quinas([[50, 22], [74.2, 36], [74.2, 64], [50, 78], [25.8, 64], [25.8, 36]], 5, true),
    ...girar(SEIS, [talho([6, 5, 0.5], [50, 22], [50, 0]), ...espelhar(talho([4, 0.5], [50, 15], [41, 5]))]),
    fenda(50, 50, 19, 5.5),
  ],
  // O raio que parte a engrenagem.
  fulguria: [
    forma([62, 2], [30, 53], [47, 53], [38, 98], [70, 44], [52, 44]),
    arco(50, 50, 31, 100, 262, [3, 6, 3]),
    arco(50, 50, 31, -72, 78, [3, 6, 3]),
    ...girar([22, -22, 158, 202], [forma([80, 45], [92, 46.5], [92, 53.5], [80, 55])]),
  ],
  // Toxívia (o id é o do nome antigo): a gota de olho fendido entre dois ganchos de peçonha.
  putrevia: [
    ...espelhar(talho([1, 6, 7, 6], [50, 4], [46, 30], [18, 80], [50.6, 80]), talho([0.5, 7, 0.5], [26, 26], [-6, 56], [34, 94])),
    fenda(50, 56, 16, 5),
    ponto(50, 93, 4.5),
  ],
  // A lua minguante que cria presas e devora a fenda.
  umbralia: [
    forma(...voltas(47, 50, 45, 45, -50, -310), ...voltas(60, 50, 32.5, 32.5, -294, -66)),
    ...PRESAS.flatMap((d) => [forma(...d), forma(...d.map(([x, y]): Ponto => [x, 100 - y]))]),
    fenda(69, 50, 21, 6),
  ],
  // O olho de pupila fendida, com três fios de marionete.
  oniria: [
    talho([0.5, 8, 0.5], [4, 44], [50, -6], [96, 44]),
    talho([0.5, 5, 0.5], [4, 44], [50, 88], [96, 44]),
    fenda(50, 43, 19, 6.5),
    talho([2.5, 2.5], [50, 70], [50, 84]),
    losango(50, 90, 4, 7),
    ...espelhar(talho([2.5, 2.5], [31, 63], [31, 74]), losango(31, 80, 3.5, 6)),
  ],
  // A montanha aberta, com os cristais do geodo.
  litia: [
    ...quinas([[7, 86], [31, 33], [41, 45], [53, 8], [68, 43], [76, 33], [93, 86]], 6),
    talho([1, 7, 1], [3, 93], [97, 93]),
    fenda(52, 60, 24, 6.5),
    fenda(33, 70, 14, 4, -16),
    fenda(70, 70, 14, 4, 16),
  ],
  // O halo quebrado, com o raio de baixo em lâmina.
  halonia: [
    arco(50, 42, 24, -72, 60, [4, 6.5, 0.5]),
    arco(50, 42, 24, 104, 252, [0.5, 6.5, 4]),
    fenda(50, 42, 15, 5),
    talho([0.5, 6], [50, 1], [50, 16]),
    forma([50, 99], [45.5, 70], [50, 64], [54.5, 70]),
    ...espelhar(talho([6, 0.5], [24, 42], [3, 42]), talho([4.5, 0.5], [30, 63], [16, 78]), talho([4.5, 0.5], [30, 21], [17, 8])),
  ],
  // Duas correntes de vento que se enrolam em volta da fenda.
  zefiria: [
    ...girar([0, 180], [
      talhoPor([...bezier([[5, 60], [6, 14], [48, 4], [76, 14]]), ...voltas(74, 27, 13, 3.5, -78, 210).slice(1)], [0.5, 7, 8, 6, 4, 0.5]),
      talho([0.5, 5, 0.5], [20, 58], [20, 34], [46, 24]),
    ]),
    fenda(50, 50, 21, 6),
  ],
};
