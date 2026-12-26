// A gadanha do Ceifador (26/12/2026, D-252). A lâmina é que corta: ela vai sempre na frente do golpe. De perto ele ceifa
// de lado a lado, derruba a ponta de cima para baixo e fisga (passa a lâmina do alvo e a puxa de volta). O projétil sai de
// um corte só, de trás para cima, com a mão de osso marcando o alvo. Na magia, a gadanha fica fincada ao lado e a mão de osso
// aponta. Em área, o cabo bate no chão e a mão livre ergue as almas.

import { montarPose, POSE_HUMANA, type EstiloDeManejo } from './manejo';

const pose = montarPose({ ...POSE_HUMANA, apoio: 1, naVara: -0.36 });

export const MANEJO_DO_CEIFADOR: EstiloDeManejo = {
  unidade: 1,
  poses: {
    // A ceifa: o cabo deitado para a frente e a lâmina na horizontal, da direita para a esquerda.
    varrer: [
      pose(1, [-0.42, 1.08, -0.05], [-0.85, 0.22, -0.45], { fio: [-0.45, 0.1, 0.88], giro: -0.85, curva: 0.05, peDireito: -0.14, peEsquerdo: 0.1 }),
      pose(1.55, [-0.34, 1, 0.28], [-0.72, 0, 0.7], { fio: [0.7, 0, 0.72], giro: -0.35, curva: 0.14, peDireito: -0.12, peEsquerdo: 0.12 }),
      pose(2, [-0.08, 0.98, 0.44], [-0.05, -0.06, 1], { fio: [1, 0, 0.05], giro: 0.2, curva: 0.24, bacia: [0, -0.06, 0.06], peDireito: -0.1, peEsquerdo: 0.16 }),
      pose(3, [0.16, 1.02, 0.34], [0.86, 0.04, 0.5], { fio: [0.5, 0.05, -0.86], naVara: -0.3, giro: 0.8, curva: 0.16, bacia: [0.02, -0.05, 0.05], peDireito: -0.1, peEsquerdo: 0.16 }),
    ],
    // A volta da ceifa, com a lâmina virada: sobe da esquerda para a direita.
    revidar: [
      pose(1, [0.12, 0.98, 0.3], [0.88, -0.12, 0.3], { fio: [-0.3, 0.1, 0.9], naVara: -0.3, giro: 0.8, curva: 0.18, peDireito: 0.1, peEsquerdo: -0.1 }),
      pose(1.55, [0.02, 0.98, 0.42], [0.62, -0.06, 0.75], { fio: [-0.75, 0.1, 0.62], giro: 0.4, curva: 0.2, peDireito: 0.13, peEsquerdo: -0.1 }),
      pose(2, [-0.14, 1.06, 0.44], [-0.05, 0.1, 1], { fio: [-1, 0.15, 0], giro: -0.05, curva: 0.14, bacia: [0, -0.06, 0.06], peDireito: 0.16, peEsquerdo: -0.08 }),
      pose(3, [-0.4, 1.32, 0.18], [-0.78, 0.56, 0.25], { fio: [-0.3, 0, -0.95], giro: -0.65, curva: 0, bacia: [-0.02, -0.03, 0.03], peDireito: 0.16, peEsquerdo: -0.08 }),
    ],
    // A execução: a ponta da lâmina cai de cima e crava na frente dele.
    malhar: [
      pose(1, [-0.12, 1.7, 0], [-0.1, 0.8, -0.6], { fio: [0, 0.6, 0.8], curva: -0.24, bacia: [0, 0.02, -0.04], peDireito: -0.12, peEsquerdo: 0.1 }),
      pose(1.55, [-0.1, 1.66, 0.3], [-0.05, 0.95, 0.32], { fio: [0, -0.32, 0.95], curva: 0.02, bacia: [0, 0, 0.02], peDireito: -0.1, peEsquerdo: 0.15 }),
      pose(2, [-0.08, 1.06, 0.48], [0, 0.16, 1], { fio: [0, -1, 0.16], naVara: -0.32, curva: 0.42, bacia: [0, -0.1, 0.09], peDireito: -0.1, peEsquerdo: 0.2 }),
      pose(3, [-0.08, 0.98, 0.45], [0, 0.04, 1], { fio: [0, -1, 0.04], naVara: -0.32, curva: 0.48, bacia: [0, -0.12, 0.08], peDireito: -0.1, peEsquerdo: 0.2 }),
    ],
    // Fisgar: a lâmina passa do alvo na investida e volta puxando.
    estocar: [
      pose(1, [-0.32, 1.1, -0.18], [0.12, 0.05, 0.98], { fio: [0.95, -0.2, -0.1], naVara: 0.36, giro: -0.8, curva: -0.05, bacia: [0, -0.04, -0.08], peDireito: -0.16, peEsquerdo: 0.1 }),
      pose(2, [-0.1, 1.1, 0.46], [0.02, 0.04, 1], { fio: [0.97, -0.25, 0], pega: -0.2, naVara: 0.08, giro: 0.42, curva: 0.28, bacia: [0, -0.08, 0.14], peDireito: -0.14, peEsquerdo: 0.24 }),
      pose(3, [-0.32, 1.02, 0], [0.12, 0, 1], { fio: [0.75, -0.65, 0], naVara: 0.32, giro: -0.4, curva: 0.05, bacia: [0, -0.06, -0.02], peDireito: -0.12, peEsquerdo: 0.2 }),
    ],
    // O corpo dá a volta (a tela o gira) com a lâmina aberta para o lado, na frente do giro.
    girar: [
      pose(1, [-0.4, 1.02, 0.16], [-0.93, -0.04, 0.35], { fio: [0.35, 0, 0.93], giro: -0.2, curva: 0.12, bacia: [0, -0.08, 0] }),
      pose(3, [-0.4, 1.02, 0.16], [-0.93, -0.04, 0.35], { fio: [0.35, 0, 0.93], giro: -0.2, curva: 0.12, bacia: [0, -0.08, 0] }),
    ],
    // O corte que lança: a lâmina vem de trás, por fora e por baixo, e sobe na frente; o projétil sai da ponta dela.
    lancar: [
      pose(1, [-0.44, 1.04, -0.22], [-0.45, -0.22, -0.86], { fio: [-0.1, -0.95, 0.28], apoio: 0, livre: [0.1, 1.38, 0.48], giro: -0.9, curva: 0.06, bacia: [0, -0.05, -0.05], peDireito: -0.16, peEsquerdo: 0.12 }),
      pose(1.6, [-0.46, 1, 0.12], [-0.72, -0.58, 0.34], { fio: [0.1, 0.35, 0.93], apoio: 0, livre: [0.24, 1.22, 0.4], giro: -0.4, curva: 0.14, bacia: [0, -0.06, 0.02], peDireito: -0.14, peEsquerdo: 0.15 }),
      pose(2, [-0.24, 1.2, 0.44], [-0.16, 0.32, 0.93], { fio: [0.1, 0.94, -0.32], apoio: 0, livre: [0.4, 1, 0.1], giro: 0.2, curva: 0.1, bacia: [0, -0.04, 0.08], peDireito: -0.12, peEsquerdo: 0.18 }),
      pose(3, [-0.14, 1.62, 0.3], [0.12, 0.96, 0.12], { fio: [0.2, 0.1, -0.97], apoio: 0, livre: [0.42, 0.95, -0.08], giro: 0.42, curva: -0.08, bacia: [0, -0.02, 0.07], peDireito: -0.1, peEsquerdo: 0.18 }),
    ],
    // A gadanha em pé ao lado, com o cabo no chão, e a mão de osso que se estende para o alvo.
    conjurar: [
      pose(1, [-0.4, 1.12, 0.14], [-0.06, 1, -0.04], { fio: [0.15, 0, 1], pega: 0.1, apoio: 0, livre: [0.08, 1.2, 0.24], giro: 0.1, curva: -0.12, bacia: [0, -0.02, -0.02], peDireito: -0.04, peEsquerdo: 0.04 }),
      pose(2, [-0.42, 1.1, 0.1], [-0.1, 1, 0.02], { fio: [0.15, 0, 1], pega: 0.1, apoio: 0, livre: [0.08, 1.44, 0.55], giro: -0.5, curva: 0.12, bacia: [0, -0.04, 0.05], peDireito: -0.06, peEsquerdo: 0.14 }),
      pose(3, [-0.42, 1.1, 0.1], [-0.1, 1, 0], { fio: [0.15, 0, 1], pega: 0.1, apoio: 0, livre: [0.1, 1.36, 0.5], giro: -0.4, curva: 0.08, bacia: [0, -0.03, 0.04], peDireito: -0.06, peEsquerdo: 0.14 }),
    ],
    // O cabo bate no chão, e a mão livre sobe com as almas.
    fincar: [
      pose(1, [-0.24, 1.58, 0.2], [-0.08, 1, 0], { fio: [0.1, 0, 1], pega: -0.2, naVara: -0.32, curva: -0.16, bacia: [0, 0.02, -0.02], peDireito: -0.04, peEsquerdo: 0.04 }),
      pose(1.6, [-0.28, 1.34, 0.26], [-0.04, 1, 0], { fio: [0.1, 0, 1], pega: -0.12, apoio: 0.5, naVara: -0.32, livre: [0.3, 1.1, 0.3], curva: 0.04, bacia: [0, -0.02, 0], peDireito: -0.05, peEsquerdo: 0.06 }),
      pose(2, [-0.3, 0.99, 0.3], [0, 1, 0.02], { fio: [0.1, 0, 1], apoio: 0, livre: [0.4, 0.86, 0.34], curva: 0.3, bacia: [0, -0.12, 0], peDireito: -0.07, peEsquerdo: 0.1 }),
      pose(3, [-0.32, 0.99, 0.28], [0, 1, 0], { fio: [0.1, 0, 1], apoio: 0, livre: [0.52, 1.62, 0.14], curva: 0.02, bacia: [0, -0.06, 0], peDireito: -0.07, peEsquerdo: 0.1 }),
    ],
  },
};
