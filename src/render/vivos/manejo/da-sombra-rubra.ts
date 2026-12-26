// O cajado retorcido da Sombra Rubra (26/12/2026, D-252). O mago flutua, então o golpe é do corpo inteiro no ar: ele sobe e
// desce com o cajado, sem pés firmes no chão. De perto gira a haste numa mão só, com a outra aberta. O projétil sai do cajado
// deitado, mirado como uma besta, com o coice. Na magia, o cajado sai da mão e fica no ar, e as duas mãos moldam o feitiço. Em
// área, ele sobe com o cajado erguido e mergulha até a base bater no chão.

import { montarPose, POSE_HUMANA, type EstiloDeManejo } from './manejo';

const pose = montarPose({ ...POSE_HUMANA, livre: [0.42, 1.12, -0.12] });

export const MANEJO_DA_SOMBRA_RUBRA: EstiloDeManejo = {
  unidade: 1,
  rolagem: 0.4,
  noAr: true,
  poses: {
    varrer: [
      pose(1, [-0.42, 1.28, -0.06], [-0.62, 0.55, -0.55], { apoio: 0, livre: [0.2, 1.2, 0.36], giro: -0.85, curva: -0.05, bacia: [0, 0.03, -0.08], peDireito: -0.1, peEsquerdo: 0.06 }),
      pose(1.55, [-0.4, 1.16, 0.28], [-0.9, 0.12, 0.42], { pega: -0.12, livre: [0.36, 1.18, 0.16], giro: -0.35, curva: 0.08, bacia: [0, 0.01, 0.04], peDireito: -0.14, peEsquerdo: 0.02 }),
      pose(2, [-0.1, 1.14, 0.48], [-0.08, 0.02, 1], { pega: -0.25, giro: 0.2, curva: 0.18, bacia: [0, -0.02, 0.12], peDireito: -0.2, peEsquerdo: -0.04 }),
      pose(3, [0.18, 1.22, 0.32], [0.9, 0.24, 0.36], { pega: -0.25, livre: [0.44, 1.2, -0.22], giro: 0.8, curva: 0.08, bacia: [0.02, 0, 0.1], peDireito: -0.2, peEsquerdo: -0.06 }),
    ],
    // De costas para a mão: a haste volta por baixo e sobe para a direita.
    revidar: [
      pose(1, [0.14, 1.16, 0.32], [0.86, 0.04, 0.12], { livre: [0.36, 1, -0.16], giro: 0.8, curva: 0.1, bacia: [0, -0.02, -0.02], peDireito: 0.04, peEsquerdo: -0.1 }),
      pose(1.55, [0.04, 1.1, 0.46], [0.68, -0.14, 0.72], { pega: -0.12, livre: [0.42, 1.06, -0.06], giro: 0.42, curva: 0.14, bacia: [0, -0.02, 0.06], peDireito: -0.02, peEsquerdo: -0.14 }),
      pose(2, [-0.16, 1.2, 0.48], [-0.06, 0.1, 1], { pega: -0.25, livre: [0.44, 1.2, 0.04], giro: -0.05, curva: 0.1, bacia: [0, 0, 0.12], peDireito: -0.06, peEsquerdo: -0.2 }),
      pose(3, [-0.42, 1.46, 0.2], [-0.76, 0.6, 0.2], { pega: -0.2, livre: [0.3, 1.12, 0.3], giro: -0.65, curva: -0.06, bacia: [-0.02, 0.05, 0.08], peDireito: -0.04, peEsquerdo: -0.18 }),
    ],
    // Sobe no ar com o cajado nas duas mãos e desce com o peso do corpo.
    malhar: [
      pose(1, [-0.1, 1.86, 0.02], [-0.1, 0.55, -0.83], { apoio: 1, naVara: -0.26, curva: -0.26, bacia: [0, 0.18, -0.06], peDireito: -0.14, peEsquerdo: 0.02 }),
      pose(1.55, [-0.1, 1.82, 0.32], [-0.05, 0.94, 0.34], { apoio: 1, naVara: -0.26, curva: 0.04, bacia: [0, 0.14, 0.04], peDireito: -0.2, peEsquerdo: -0.04 }),
      pose(2, [-0.06, 1.02, 0.5], [0, -0.3, 0.95], { apoio: 1, naVara: -0.26, curva: 0.44, bacia: [0, -0.1, 0.14], peDireito: -0.26, peEsquerdo: -0.1 }),
      pose(3, [-0.06, 1.06, 0.46], [0, -0.18, 0.98], { apoio: 1, naVara: -0.26, curva: 0.36, bacia: [0, -0.07, 0.12], peDireito: -0.24, peEsquerdo: -0.08 }),
    ],
    // A estocada de esgrima: uma mão só, o outro braço para trás, e o corpo desliza junto.
    estocar: [
      pose(1, [-0.32, 1.1, -0.2], [0.14, 0.04, 0.98], { apoio: 0.85, naVara: 0.34, livre: [0.1, 1.24, 0.3], giro: -0.8, curva: -0.08, bacia: [0, 0, -0.12], peDireito: 0.02, peEsquerdo: 0.08 }),
      pose(2, [-0.1, 1.14, 0.52], [0.02, 0, 1], { pega: -0.35, livre: [0.36, 1.24, -0.36], giro: 0.55, curva: 0.26, bacia: [0, -0.02, 0.22], peDireito: -0.26, peEsquerdo: -0.12 }),
      pose(3, [-0.2, 1.12, 0.3], [0.05, 0.08, 1], { pega: -0.25, livre: [0.4, 1.14, -0.22], giro: 0.25, curva: 0.12, bacia: [0, 0, 0.12], peDireito: -0.2, peEsquerdo: -0.08 }),
    ],
    // O corpo dá a volta (a tela o gira) com os dois braços abertos e a haste deitada.
    girar: [
      pose(1, [-0.5, 1.24, 0.12], [-0.96, 0.04, 0.26], { pega: -0.2, livre: [0.5, 1.3, 0.06], curva: 0.06, bacia: [0, 0.06, 0], peDireito: -0.08, peEsquerdo: -0.08 }),
      pose(3, [-0.5, 1.24, 0.12], [-0.96, 0.04, 0.26], { pega: -0.2, livre: [0.5, 1.3, 0.06], curva: 0.06, bacia: [0, 0.06, 0], peDireito: -0.08, peEsquerdo: -0.08 }),
    ],
    // O cajado deitado e mirado: a esquerda o apoia por baixo, ele avança no disparo e o coice ergue a ponta.
    lancar: [
      pose(1, [-0.3, 1.3, -0.14], [0.26, 0.04, 0.96], { apoio: 1, naVara: 0.44, giro: -0.75, curva: 0, bacia: [0, 0, -0.04], peDireito: -0.08, peEsquerdo: 0.06 }),
      pose(1.75, [-0.32, 1.3, -0.2], [0.27, 0.04, 0.96], { apoio: 1, naVara: 0.46, giro: -0.85, curva: 0, bacia: [0, 0, -0.07], peDireito: -0.08, peEsquerdo: 0.06 }),
      pose(2, [-0.2, 1.3, 0.1], [0.12, 0.05, 0.99], { apoio: 1, naVara: 0.4, giro: -0.45, curva: 0.14, bacia: [0, 0, 0.08], peDireito: -0.14, peEsquerdo: 0 }),
      pose(3, [-0.28, 1.32, -0.1], [0.14, 0.5, 0.86], { apoio: 1, naVara: 0.4, giro: -0.6, curva: -0.14, bacia: [0, 0.03, -0.1], peDireito: 0.04, peEsquerdo: 0.12 }),
    ],
    // O cajado flutua ao lado, e as duas mãos juntam o feitiço no peito e o empurram para o alvo.
    conjurar: [
      pose(1, [-0.1, 1.2, 0.34], [-0.06, 1, -0.06], { solta: 1, flutua: [-0.52, 1.34, 0.22], livre: [0.1, 1.16, 0.34], curva: -0.12, bacia: [0, 0.05, -0.05], peDireito: -0.06, peEsquerdo: 0.02 }),
      pose(2, [-0.13, 1.38, 0.52], [0.02, 0.8, 0.6], { solta: 1, flutua: [-0.5, 1.42, 0.34], livre: [0.13, 1.36, 0.52], curva: 0.14, bacia: [0, 0.03, 0.08], peDireito: -0.18, peEsquerdo: -0.1 }),
      pose(3, [-0.17, 1.34, 0.48], [0.02, 0.9, 0.42], { solta: 1, flutua: [-0.5, 1.4, 0.3], livre: [0.17, 1.32, 0.48], curva: 0.08, bacia: [0, 0.03, 0.05], peDireito: -0.14, peEsquerdo: -0.08 }),
    ],
    // Sobe com o cajado erguido e mergulha: a base bate no chão, embaixo dele.
    fincar: [
      pose(1, [-0.2, 1.92, 0.14], [0, 1, -0.04], { livre: [0.4, 1.66, 0.12], curva: -0.18, bacia: [0, 0.2, -0.02], peDireito: -0.06, peEsquerdo: 0.02 }),
      pose(1.6, [-0.22, 1.5, 0.28], [0, 1, 0], { livre: [0.48, 1.44, 0.14], curva: 0.02, bacia: [0, 0.08, 0], peDireito: -0.08, peEsquerdo: 0 }),
      pose(2, [-0.22, 0.8, 0.32], [0, 1, 0.03], { livre: [0.52, 1.02, 0.12], curva: 0.36, bacia: [0, -0.2, 0], peDireito: -0.12, peEsquerdo: 0.1 }),
      pose(3, [-0.24, 0.82, 0.3], [0, 1, 0.02], { livre: [0.5, 1.3, 0.1], curva: 0.18, bacia: [0, -0.15, 0], peDireito: -0.1, peEsquerdo: 0.08 }),
    ],
  },
};
