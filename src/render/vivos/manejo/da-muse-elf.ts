// O arco glacial da Muse Elf (26/12/2026, D-252). Ela voa, então avança e recua no ar com o golpe. De perto o arco é lâmina: os
// cristais da barriga dele vão na frente do corte. Com arco e arremesso ela atira de verdade: a esquerda puxa a corda até o
// queixo, com a flecha de gelo, e solta no impacto. Na magia, o arco vira harpa, e a nota segue a mão para o alvo. Em área, ela
// atira para o céu.

import { CURVA } from '../skin-arco';
import { montarPose, POSE_HUMANA, type EstiloDeManejo } from './manejo';

const pose = montarPose({ ...POSE_HUMANA, livre: [0.42, 1.12, -0.14] });

export const MANEJO_DA_MUSE_ELF: EstiloDeManejo = {
  unidade: 1,
  noAr: true,
  punho: [CURVA, 0, 0],
  corda: { lancar: 'flecha', conjurar: 'corda', fincar: 'flecha' },
  poses: {
    varrer: [
      pose(1, [-0.44, 1.3, -0.04], [-0.6, 0.5, -0.6], { fio: [-0.6, 0, 0.75], livre: [0.22, 1.2, 0.34], giro: -0.8, bacia: [0, 0.03, -0.08], peDireito: -0.08, peEsquerdo: 0.04 }),
      pose(1.55, [-0.42, 1.22, 0.28], [-0.88, 0.15, 0.42], { fio: [0.42, 0, 0.9], livre: [0.36, 1.18, 0.14], giro: -0.35, curva: 0.06, bacia: [0, 0.01, 0.04], peDireito: -0.12, peEsquerdo: 0 }),
      pose(2, [-0.12, 1.18, 0.5], [-0.06, 0.04, 1], { fio: [1, 0, 0.05], giro: 0.2, curva: 0.16, bacia: [0, -0.02, 0.14], peDireito: -0.2, peEsquerdo: -0.06 }),
      pose(3, [0.16, 1.2, 0.34], [0.86, 0.14, 0.46], { fio: [0.46, 0, -0.88], livre: [0.44, 1.26, -0.2], giro: 0.75, curva: 0.08, bacia: [0.02, 0, 0.1], peDireito: -0.2, peEsquerdo: -0.08 }),
    ],
    revidar: [
      pose(1, [0.14, 1.18, 0.32], [0.88, -0.1, 0.2], { fio: [-0.2, 0.1, 0.95], livre: [0.38, 1, -0.16], giro: 0.8, curva: 0.08, bacia: [0, -0.02, -0.04], peDireito: 0.02, peEsquerdo: -0.08 }),
      pose(1.55, [0.02, 1.14, 0.46], [0.66, -0.1, 0.72], { fio: [-0.72, 0.1, 0.66], livre: [0.42, 1.08, -0.06], giro: 0.4, curva: 0.12, bacia: [0, -0.01, 0.06], peDireito: -0.04, peEsquerdo: -0.14 }),
      pose(2, [-0.18, 1.24, 0.48], [-0.05, 0.1, 1], { fio: [-1, 0.12, 0], livre: [0.44, 1.2, 0.04], giro: -0.05, curva: 0.08, bacia: [0, 0.01, 0.13], peDireito: -0.08, peEsquerdo: -0.2 }),
      pose(3, [-0.44, 1.48, 0.18], [-0.74, 0.6, 0.25], { fio: [-0.35, 0, -0.93], livre: [0.32, 1.14, 0.28], giro: -0.65, curva: -0.06, bacia: [-0.02, 0.07, 0.08], peDireito: -0.06, peEsquerdo: -0.18 }),
    ],
    // O mergulho: sobe nas asas e desce com a barriga do arco na frente.
    malhar: [
      pose(1, [-0.16, 1.9, 0], [-0.1, 0.7, -0.7], { fio: [0, 0.7, 0.7], livre: [0.44, 1.5, 0.06], curva: -0.24, bacia: [0, 0.22, -0.08], peDireito: -0.16, peEsquerdo: -0.02 }),
      pose(1.55, [-0.14, 1.86, 0.32], [-0.04, 0.95, 0.32], { fio: [0, -0.32, 0.95], livre: [0.42, 1.4, -0.06], curva: 0.04, bacia: [0, 0.16, 0.04], peDireito: -0.22, peEsquerdo: -0.08 }),
      pose(2, [-0.1, 1.06, 0.52], [0, -0.1, 1], { fio: [0, -1, -0.1], livre: [0.4, 1.16, -0.3], giro: 0.15, curva: 0.42, bacia: [0, -0.1, 0.18], peDireito: -0.32, peEsquerdo: -0.16 }),
      pose(3, [-0.1, 1.02, 0.46], [0, -0.3, 0.95], { fio: [0, -0.95, -0.3], livre: [0.42, 1.14, -0.24], giro: 0.12, curva: 0.34, bacia: [0, -0.07, 0.14], peDireito: -0.28, peEsquerdo: -0.14 }),
    ],
    // A ponta do arco como lança, com o corpo inteiro esticado no voo.
    estocar: [
      pose(1, [-0.34, 1.24, -0.18], [0.12, 0.04, 0.98], { fio: [0.95, -0.25, -0.1], livre: [0.14, 1.26, 0.32], giro: -0.75, curva: -0.08, bacia: [0, 0.02, -0.14], peDireito: 0.04, peEsquerdo: 0.08 }),
      pose(2, [-0.1, 1.28, 0.54], [0.02, 0, 1], { fio: [0.97, -0.25, 0], livre: [0.36, 1.18, -0.38], giro: 0.6, curva: 0.34, bacia: [0, 0, 0.26], peDireito: -0.38, peEsquerdo: -0.26 }),
      pose(3, [-0.2, 1.24, 0.32], [0.05, 0.08, 1], { fio: [0.97, -0.25, 0], livre: [0.42, 1.14, -0.24], giro: 0.3, curva: 0.16, bacia: [0, 0, 0.14], peDireito: -0.24, peEsquerdo: -0.14 }),
    ],
    // O corpo dá a volta (a tela o gira) com o arco aberto de um lado e o braço do outro.
    girar: [
      pose(1, [-0.5, 1.28, 0.12], [-0.95, 0.04, 0.3], { fio: [0.3, 0, 0.95], livre: [0.5, 1.36, 0.06], curva: 0.05, bacia: [0, 0.08, 0], peDireito: -0.1, peEsquerdo: -0.1 }),
      pose(3, [-0.5, 1.28, 0.12], [-0.95, 0.04, 0.3], { fio: [0.3, 0, 0.95], livre: [0.5, 1.36, 0.06], curva: 0.05, bacia: [0, 0.08, 0], peDireito: -0.1, peEsquerdo: -0.1 }),
    ],
    // O tiro: de lado para o alvo, a corda até o queixo; na soltura, a mão voa para trás.
    lancar: [
      pose(0.5, [-0.2, 1.3, 0.42], [-0.2, 0.96, 0.1], { fio: [0, -0.1, 1], livre: [0.02, 1.32, 0.2], cotovelo: [0.8, 0.05, -0.6], giro: 0.4, curva: 0 }),
      pose(1, [-0.12, 1.42, 0.54], [-0.14, 0.99, 0], { fio: [0, 0, 1], puxada: 0.6, livre: [0.02, 1.42, 0], cotovelo: [0.8, 0.1, -0.6], giro: 0.95, curva: -0.04, bacia: [0, 0.02, -0.04], peDireito: 0.06, peEsquerdo: -0.1 }),
      pose(2, [-0.12, 1.43, 0.56], [-0.12, 0.99, 0], { fio: [0, 0, 1], puxada: 0.72, livre: [0.04, 1.42, -0.08], cotovelo: [0.8, 0.1, -0.6], giro: 1, curva: -0.05, bacia: [0, 0.03, -0.05], peDireito: 0.06, peEsquerdo: -0.12 }),
      pose(3, [-0.14, 1.38, 0.55], [-0.1, 0.96, 0.26], { fio: [0, -0.26, 0.96], livre: [0.42, 1.36, -0.3], cotovelo: [0.8, 0, -0.6], giro: 0.95, curva: -0.02, bacia: [0, 0.02, -0.07], peDireito: 0.08, peEsquerdo: -0.12 }),
    ],
    // A harpa: o arco em pé junto ao peito, a mão dedilha a corda e leva a nota ao alvo.
    conjurar: [
      pose(1, [-0.14, 1.24, 0.46], [0.1, 0.99, -0.06], { fio: [-0.2, 0.05, 0.97], puxada: 0.2, livre: [0.1, 1.26, 0.24], cotovelo: [0.9, -0.3, -0.2], giro: 0.3, curva: 0, bacia: [0, 0.05, -0.05], peDireito: -0.06, peEsquerdo: 0.02 }),
      pose(2, [-0.24, 1.28, 0.42], [0.04, 0.99, -0.04], { fio: [-0.45, 0.05, 0.9], puxada: 0.34, livre: [0.12, 1.42, 0.42], cotovelo: [0.9, -0.3, -0.2], giro: 0, curva: 0.08, bacia: [0, 0.05, 0.05], peDireito: -0.14, peEsquerdo: -0.04 }),
      pose(3, [-0.3, 1.26, 0.38], [0, 1, 0], { fio: [-0.5, 0.05, 0.86], livre: [0.2, 1.44, 0.52], cotovelo: [0.9, -0.4, -0.2], giro: -0.2, curva: 0.06, bacia: [0, 0.05, 0.05], peDireito: -0.12, peEsquerdo: -0.04 }),
    ],
    // O tiro para o céu: o corpo se dobra para trás, e depois ela abre os braços.
    fincar: [
      pose(0.5, [-0.18, 1.5, 0.38], [-0.12, 0.85, -0.5], { fio: [0, 0.5, 0.86], livre: [0.02, 1.3, 0.14], cotovelo: [0.8, -0.3, -0.6], giro: 0.3, curva: -0.1 }),
      pose(1, [-0.14, 1.86, 0.3], [-0.12, 0.46, -0.88], { fio: [0, 0.88, 0.46], puxada: 0.6, livre: [0.02, 1.34, 0], cotovelo: [0.8, -0.5, -0.4], giro: 0.55, curva: -0.32, bacia: [0, 0.06, -0.02], peDireito: -0.08, peEsquerdo: -0.02 }),
      pose(2, [-0.14, 1.88, 0.3], [-0.12, 0.42, -0.9], { fio: [0, 0.9, 0.42], puxada: 0.7, livre: [0.04, 1.3, -0.04], cotovelo: [0.8, -0.5, -0.4], giro: 0.6, curva: -0.36, bacia: [0, 0.08, -0.02], peDireito: -0.1, peEsquerdo: -0.04 }),
      pose(3, [-0.42, 1.58, 0.28], [-0.35, 0.9, -0.1], { fio: [0.1, 0.15, 1], livre: [0.44, 1.52, 0.2], giro: 0.1, curva: -0.12, bacia: [0, 0.14, 0], peDireito: -0.12, peEsquerdo: -0.06 }),
    ],
  },
};
