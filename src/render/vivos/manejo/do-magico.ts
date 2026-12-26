// Os truques do Mágico (26/12/2026, D-252). De mãos livres, ele faz surgir o acessório de cada arma (skin-bengala.ts): de
// perto, esgrima com a bengala, com a outra mão nas costas; o projétil é uma carta atirada do leque; a magia sai da varinha;
// e, em área, a bengala bate no chão e ele abre o braço, como quem agradece a plateia.

import { montarPose, POSE_HUMANA, type EstiloDeManejo, type V3 } from './manejo';

const NAS_COSTAS: V3 = [0.14, 1, -0.24];
const pose = montarPose({ ...POSE_HUMANA, livre: NAS_COSTAS });

export const MANEJO_DO_MAGICO: EstiloDeManejo = {
  unidade: 1,
  rolagem: 0.4,
  pecas: { varrer: 'bengala', revidar: 'bengala', malhar: 'bengala', estocar: 'bengala', girar: 'bengala', lancar: 'cartas', conjurar: 'varinha', fincar: 'bengala' },
  poses: {
    varrer: [
      pose(1, [-0.44, 1.4, -0.02], [-0.45, 0.82, -0.35], { giro: -0.7, curva: -0.04, bacia: [0, -0.03, -0.04], peDireito: -0.06, peEsquerdo: -0.04 }),
      pose(1.55, [-0.42, 1.3, 0.28], [-0.86, 0.35, 0.36], { giro: -0.2, bacia: [0, -0.04, 0.02], peDireito: 0.1, peEsquerdo: -0.08 }),
      pose(2, [-0.12, 1.24, 0.5], [-0.05, 0.1, 1], { giro: 0.3, curva: 0.12, bacia: [0, -0.07, 0.08], peDireito: 0.24, peEsquerdo: -0.1 }),
      pose(3, [0.16, 1.12, 0.38], [0.86, -0.14, 0.45], { giro: 0.7, curva: 0.1, bacia: [0, -0.06, 0.07], peDireito: 0.24, peEsquerdo: -0.1 }),
    ],
    revidar: [
      pose(1, [0.14, 1.3, 0.34], [0.72, 0.62, 0.1], { giro: 0.7, curva: 0.04, bacia: [0, -0.03, -0.02], peDireito: 0.06, peEsquerdo: -0.08 }),
      pose(1.55, [0.02, 1.26, 0.48], [0.7, 0.2, 0.68], { giro: 0.4, curva: 0.08, bacia: [0, -0.05, 0.04], peDireito: 0.16, peEsquerdo: -0.1 }),
      pose(2, [-0.16, 1.28, 0.5], [-0.05, 0.06, 1], { giro: 0.1, curva: 0.1, bacia: [0, -0.07, 0.08], peDireito: 0.24, peEsquerdo: -0.1 }),
      pose(3, [-0.44, 1.36, 0.22], [-0.86, 0.34, 0.36], { giro: -0.45, curva: 0, bacia: [0, -0.05, 0.05], peDireito: 0.22, peEsquerdo: -0.1 }),
    ],
    // A bengala dá a volta por cima e cai de ponta.
    malhar: [
      pose(1, [-0.38, 1.74, 0.02], [0.12, 0.3, -0.95], { livre: [0.42, 1.3, 0.1], curva: -0.18, bacia: [0, 0.02, -0.04], peDireito: -0.04, peEsquerdo: -0.04 }),
      pose(1.55, [-0.32, 1.74, 0.28], [0.06, 0.98, 0.2], { livre: [0.4, 1.2, 0], curva: 0, bacia: [0, 0, 0.03], peDireito: 0.12, peEsquerdo: -0.08 }),
      pose(2, [-0.1, 1.16, 0.52], [0, -0.14, 1], { livre: [0.32, 1.02, -0.2], giro: 0.2, curva: 0.3, bacia: [0, -0.09, 0.1], peDireito: 0.26, peEsquerdo: -0.1 }),
      pose(3, [-0.1, 1.08, 0.48], [0, -0.3, 0.95], { livre: NAS_COSTAS, giro: 0.15, curva: 0.26, bacia: [0, -0.08, 0.08], peDireito: 0.26, peEsquerdo: -0.1 }),
    ],
    // A estocada de florete: o pé direito avança e o braço de trás se ergue.
    estocar: [
      pose(1, [-0.32, 1.3, -0.1], [0.14, 0.02, 0.98], { livre: [0.3, 1.66, -0.24], cotovelo: [0.8, 0.1, -0.5], giro: 0.1, curva: -0.08, bacia: [0, -0.05, -0.08], peDireito: 0.06, peEsquerdo: -0.06 }),
      pose(2, [-0.1, 1.34, 0.56], [0.02, 0, 1], { livre: [0.34, 1.18, -0.4], giro: 0.75, curva: 0.14, bacia: [0, -0.14, 0.18], peDireito: 0.42, peEsquerdo: -0.14 }),
      pose(3, [-0.18, 1.32, 0.36], [0.03, 0.1, 1], { livre: [0.34, 1.4, -0.34], giro: 0.55, curva: 0.06, bacia: [0, -0.08, 0.08], peDireito: 0.34, peEsquerdo: -0.12 }),
    ],
    // A pirueta (a tela gira o corpo), com a bengala aberta de um lado e a mão do outro.
    girar: [
      pose(1, [-0.5, 1.32, 0.1], [-0.97, 0.08, 0.22], { livre: [0.5, 1.4, 0.08], bacia: [0, 0, 0], peDireito: 0.04, peEsquerdo: -0.04 }),
      pose(3, [-0.5, 1.32, 0.1], [-0.97, 0.08, 0.22], { livre: [0.5, 1.4, 0.08], bacia: [0, 0, 0], peDireito: 0.04, peEsquerdo: -0.04 }),
    ],
    // O leque cruza o peito até o ombro esquerdo, e o pulso atira a carta para a frente.
    lancar: [
      pose(1, [0.14, 1.4, 0.26], [0.42, 0.86, 0.1], { livre: [0.22, 1.04, 0.26], giro: 0.6, curva: 0, bacia: [0, -0.03, -0.03], peDireito: 0.06, peEsquerdo: -0.04 }),
      pose(1.6, [0.02, 1.38, 0.42], [0.3, 0.7, 0.6], { livre: [0.24, 1.04, 0.24], giro: 0.4, curva: 0.05, bacia: [0, -0.04, 0.03], peDireito: 0.14, peEsquerdo: -0.06 }),
      pose(2, [-0.2, 1.36, 0.54], [-0.1, 0.25, 0.96], { livre: [0.28, 1.02, 0.1], giro: 0.05, curva: 0.12, bacia: [0, -0.06, 0.08], peDireito: 0.24, peEsquerdo: -0.1 }),
      pose(3, [-0.46, 1.32, 0.32], [-0.7, 0.3, 0.6], { livre: NAS_COSTAS, giro: -0.35, curva: 0.06, bacia: [0, -0.05, 0.06], peDireito: 0.24, peEsquerdo: -0.1 }),
    ],
    // A varinha sobe, desenha a volta no ar e aponta; a outra mão abre como quem apresenta o truque.
    conjurar: [
      pose(1, [-0.44, 1.66, 0.16], [-0.2, 0.9, -0.36], { livre: [0.26, 1.16, 0.36], giro: -0.2, curva: -0.12, bacia: [0, -0.01, -0.03], peDireito: -0.02, peEsquerdo: 0.02 }),
      pose(1.5, [-0.48, 1.5, 0.28], [-0.6, 0.66, 0.44], { livre: [0.32, 1.22, 0.34], giro: -0.15, curva: 0, bacia: [0, -0.03, 0.02], peDireito: 0.08, peEsquerdo: 0 }),
      pose(2, [-0.14, 1.36, 0.55], [0.02, -0.02, 1], { livre: [0.44, 1.34, 0.24], giro: 0.2, curva: 0.12, bacia: [0, -0.05, 0.08], peDireito: 0.2, peEsquerdo: -0.06 }),
      pose(3, [-0.16, 1.4, 0.5], [0.02, 0.2, 0.98], { livre: [0.46, 1.42, 0.16], giro: 0.12, curva: 0.06, bacia: [0, -0.04, 0.06], peDireito: 0.2, peEsquerdo: -0.06 }),
    ],
    // A bengala pelo castão: sobe na frente do corpo, bate no chão, e o braço livre se abre.
    fincar: [
      pose(1, [-0.36, 1.36, 0.36], [0.5, -0.86, 0.05], { livre: [0.34, 1.5, 0.24], curva: -0.12, bacia: [0, 0.02, -0.02], peDireito: 0, peEsquerdo: 0 }),
      pose(1.6, [-0.28, 1.22, 0.38], [0.16, -0.98, 0.06], { livre: [0.42, 1.36, 0.2], curva: 0, bacia: [0, -0.01, 0], peDireito: 0.04, peEsquerdo: -0.02 }),
      pose(2, [-0.24, 0.84, 0.36], [0, -1, 0.05], { livre: [0.52, 1.14, 0.12], curva: 0.3, bacia: [0, -0.07, 0], peDireito: 0.08, peEsquerdo: -0.05 }),
      pose(3, [-0.24, 0.86, 0.34], [0, -1, 0.04], { livre: [0.48, 1.58, 0.1], curva: 0.06, bacia: [0, -0.03, 0], peDireito: 0.08, peEsquerdo: -0.05 }),
    ],
  },
};
