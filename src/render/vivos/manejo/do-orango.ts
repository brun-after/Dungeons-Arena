// O cajado do Orango em humano (26/12/2026, D-248). De perto ele bate com o cajado, com as duas mãos; o gancho é a alavanca
// que lança o projétil; a magia se junta no cristal, que ele abaixa para o alvo; e, em área, ele ergue o cajado e o finca
// no chão. As poses estão em células, medidas no corpo dele no tamanho do jogo (a postura dele não é a humana).

import { montarPose, POSE_HUMANA, type EstiloDeManejo } from './manejo';

const pose = montarPose({ ...POSE_HUMANA, apoio: 1, naVara: -0.24, livre: [0.36, 0.5, 0.06], bacia: [0, -0.03, 0] });

export const MANEJO_DO_ORANGO: EstiloDeManejo = {
  unidade: 0.8559,
  rolagem: 0.4,
  poses: {
    // De lado a lado, na altura do peito: vem da direita e termina à esquerda.
    varrer: [
      pose(1, [-0.36, 0.78, 0], [-0.7, 0.42, -0.58], { giro: -0.75, peDireito: -0.1, peEsquerdo: 0.08 }),
      pose(1.55, [-0.36, 0.7, 0.24], [-0.92, 0.12, 0.38], { giro: -0.3, curva: 0.1, peDireito: -0.08, peEsquerdo: 0.1 }),
      pose(2, [-0.12, 0.64, 0.42], [-0.12, -0.04, 1], { giro: 0.15, curva: 0.2, bacia: [0, -0.05, 0.05], peDireito: -0.06, peEsquerdo: 0.12 }),
      pose(3, [0.16, 0.68, 0.36], [0.9, 0.16, 0.4], { giro: 0.7, curva: 0.12, bacia: [0.02, -0.04, 0.04], peDireito: -0.06, peEsquerdo: 0.12 }),
    ],
    // A volta: vem da esquerda, por baixo, e sobe para a direita.
    revidar: [
      pose(1, [0.08, 0.66, 0.3], [0.86, -0.08, 0.1], { giro: 0.75, curva: 0.12, peDireito: 0.08, peEsquerdo: -0.08 }),
      pose(1.55, [0.06, 0.62, 0.42], [0.7, -0.12, 0.7], { giro: 0.4, curva: 0.16, peDireito: 0.1, peEsquerdo: -0.08 }),
      pose(2, [-0.14, 0.68, 0.42], [-0.04, 0.05, 1], { giro: -0.05, curva: 0.12, bacia: [0, -0.05, 0.05], peDireito: 0.12, peEsquerdo: -0.06 }),
      pose(3, [-0.36, 0.86, 0.2], [-0.72, 0.62, 0.3], { giro: -0.65, bacia: [-0.02, -0.03, 0.03], peDireito: 0.12, peEsquerdo: -0.06 }),
    ],
    // De cima para baixo, com as duas mãos: o cristal cai na frente dele.
    malhar: [
      pose(1, [-0.08, 1.2, 0.1], [-0.12, 0.5, -0.86], { curva: -0.28, bacia: [0, 0.01, -0.03], peDireito: -0.1, peEsquerdo: 0.08 }),
      pose(1.55, [-0.08, 1.2, 0.3], [-0.05, 0.96, 0.28], { curva: 0, bacia: [0, 0, 0.02], peDireito: -0.08, peEsquerdo: 0.12 }),
      pose(2, [-0.06, 0.52, 0.44], [0, -0.38, 0.92], { curva: 0.5, bacia: [0, -0.09, 0.07], peDireito: -0.08, peEsquerdo: 0.15 }),
      pose(3, [-0.06, 0.56, 0.42], [0, -0.26, 0.96], { curva: 0.42, bacia: [0, -0.08, 0.06], peDireito: -0.08, peEsquerdo: 0.15 }),
    ],
    // Como uma lança: a esquerda guia o cajado e a direita empurra.
    estocar: [
      pose(1, [-0.32, 0.7, -0.3], [0.2, 0.08, 0.97], { giro: -0.85, curva: -0.08, naVara: 0.38, bacia: [0, -0.04, -0.08], peDireito: -0.14, peEsquerdo: 0.08 }),
      pose(2, [-0.08, 0.74, 0.46], [0.03, 0, 1], { giro: 0.5, curva: 0.3, naVara: 0.06, bacia: [0, -0.07, 0.13], peDireito: -0.12, peEsquerdo: 0.2 }),
      pose(3, [-0.16, 0.72, 0.24], [0.05, 0.05, 1], { giro: 0.2, curva: 0.14, naVara: 0.18, bacia: [0, -0.05, 0.06], peDireito: -0.1, peEsquerdo: 0.16 }),
    ],
    // O corpo dá a volta (a tela o gira) com o cajado aberto para o lado.
    girar: [
      pose(1, [-0.32, 0.72, 0.18], [-0.95, 0.02, 0.32], { giro: -0.2, curva: 0.1, bacia: [0, -0.06, 0] }),
      pose(3, [-0.32, 0.72, 0.18], [-0.95, 0.02, 0.32], { giro: -0.2, curva: 0.1, bacia: [0, -0.06, 0] }),
    ],
    // A alavanca: o gancho vai para trás com o projétil, a esquerda mira, e o braço chicoteia por cima do ombro.
    lancar: [
      pose(1, [-0.4, 0.98, -0.16], [-0.16, 0.2, -0.96], { apoio: 0, livre: [0.12, 0.92, 0.5], giro: -0.95, curva: -0.16, bacia: [0, -0.04, -0.05], peDireito: -0.14, peEsquerdo: 0.1 }),
      pose(1.6, [-0.32, 1.26, 0.06], [-0.1, 0.98, -0.16], { apoio: 0, livre: [0.22, 0.82, 0.4], giro: -0.35, curva: 0, bacia: [0, -0.03, 0.02], peDireito: -0.12, peEsquerdo: 0.13 }),
      pose(2, [-0.2, 1.02, 0.42], [0.04, 0.52, 0.85], { apoio: 0, livre: [0.3, 0.58, 0.12], giro: 0.25, curva: 0.2, bacia: [0, -0.05, 0.08], peDireito: -0.1, peEsquerdo: 0.16 }),
      pose(3, [0, 0.62, 0.42], [0.3, -0.24, 0.92], { apoio: 0, livre: [0.34, 0.5, -0.08], giro: 0.6, curva: 0.36, bacia: [0, -0.06, 0.08], peDireito: -0.08, peEsquerdo: 0.16 }),
    ],
    // Junta a magia no cristal, com o cajado em pé, e o abaixa para o alvo.
    conjurar: [
      pose(1, [-0.2, 0.74, 0.3], [0.04, 0.99, -0.06], { apoio: 0, livre: [0.06, 1.12, 0.4], giro: -0.2, curva: -0.12, bacia: [0, -0.02, -0.03], peDireito: -0.06, peEsquerdo: 0.06 }),
      pose(2, [-0.18, 0.82, 0.42], [0.1, 0.36, 0.93], { apoio: 0, livre: [0.24, 0.86, 0.46], giro: 0.05, curva: 0.16, bacia: [0, -0.05, 0.06], peDireito: -0.08, peEsquerdo: 0.13 }),
      pose(3, [-0.2, 0.78, 0.38], [0.08, 0.46, 0.88], { apoio: 0, livre: [0.28, 0.78, 0.38], giro: 0, curva: 0.1, bacia: [0, -0.04, 0.04], peDireito: -0.08, peEsquerdo: 0.13 }),
    ],
    // Ergue o cajado acima da cabeça e o finca no chão, abrindo o outro braço: a magia se espalha em volta.
    fincar: [
      pose(1, [-0.08, 1.16, 0.26], [-0.06, 0.99, -0.1], { naVara: -0.2, livre: [0.3, 1.2, 0.2], curva: -0.24, bacia: [0, 0.02, -0.02], peDireito: -0.03, peEsquerdo: 0.03 }),
      pose(1.7, [-0.1, 0.9, 0.36], [0, 1, 0], { apoio: 0.8, naVara: -0.14, livre: [0.44, 0.9, 0.24], curva: 0.05, bacia: [0, -0.02, 0], peDireito: -0.03, peEsquerdo: 0.05 }),
      pose(2, [-0.14, 0.5, 0.36], [0.02, 1, 0.05], { apoio: 0, livre: [0.54, 0.62, 0.2], curva: 0.42, bacia: [0, -0.12, 0], peDireito: -0.05, peEsquerdo: 0.08 }),
      pose(3, [-0.14, 0.5, 0.36], [0.02, 1, 0.04], { apoio: 0, livre: [0.52, 0.7, 0.16], curva: 0.32, bacia: [0, -0.1, 0], peDireito: -0.05, peEsquerdo: 0.08 }),
    ],
  },
};
