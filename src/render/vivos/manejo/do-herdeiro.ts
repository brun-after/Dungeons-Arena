// O manejo do Herdeiro Carmesim (28/12/2026, D-260). De mãos livres, ele puxa a arma da luz do selo (herdeiro/arcano.ts). De perto, é a
// esgrima de quem foi criado na corte: a lâmina numa mão só, o corpo de perfil e a mão do selo aberta atrás. Os golpes pesados
// e a área são da lança, nas duas mãos; o projétil são três dardos soltos dos dedos; e, na magia, a mão esquerda, a do selo,
// é que manda: ela abre o círculo no ar, e a direita recua.

import { montarPose, POSE_HUMANA, type EstiloDeManejo, type V3 } from './manejo';

const ATRAS: V3 = [0.4, 1.16, -0.22];
const pose = montarPose({ ...POSE_HUMANA, livre: ATRAS });

export const MANEJO_DO_HERDEIRO: EstiloDeManejo = {
  unidade: 1,
  rolagem: 0,
  pecas: { varrer: 'lamina', revidar: 'lamina', malhar: 'lanca', estocar: 'lamina', girar: 'lamina', lancar: 'dardos', conjurar: 'selo', fincar: 'lanca' },
  poses: {
    // Arma por cima do ombro direito e corta em diagonal até o quadril esquerdo.
    varrer: [
      pose(1, [-0.42, 1.54, -0.04], [-0.2, 0.82, -0.54], { livre: [0.28, 1.24, 0.34], giro: -0.62, curva: -0.08, bacia: [0, -0.03, -0.05], peDireito: -0.08, peEsquerdo: 0.02 }),
      pose(1.55, [-0.42, 1.42, 0.26], [-0.52, 0.8, 0.3], { livre: [0.36, 1.2, 0.14], giro: -0.2, curva: 0.04, bacia: [0, -0.05, 0.02], peDireito: 0.1, peEsquerdo: -0.06 }),
      pose(2, [-0.14, 1.2, 0.52], [-0.02, 0.24, 0.97], { giro: 0.36, curva: 0.18, bacia: [0, -0.09, 0.09], peDireito: 0.28, peEsquerdo: -0.12 }),
      pose(3, [0.16, 0.98, 0.36], [0.76, -0.42, 0.5], { livre: [0.4, 1.24, -0.24], giro: 0.72, curva: 0.18, bacia: [0, -0.09, 0.08], peDireito: 0.28, peEsquerdo: -0.12 }),
    ],
    // De volta: sobe do quadril esquerdo até acima do ombro direito.
    revidar: [
      pose(1, [0.12, 1.06, 0.34], [0.8, -0.24, 0.2], { livre: [0.34, 1.12, -0.16], giro: 0.7, curva: 0.14, bacia: [0, -0.07, -0.01], peDireito: 0.1, peEsquerdo: -0.08 }),
      pose(1.55, [0.02, 1.08, 0.48], [0.62, 0.02, 0.76], { livre: [0.4, 1.14, -0.18], giro: 0.42, curva: 0.12, bacia: [0, -0.07, 0.05], peDireito: 0.18, peEsquerdo: -0.1 }),
      pose(2, [-0.18, 1.3, 0.52], [-0.05, 0.38, 0.92], { giro: 0.02, curva: 0.06, bacia: [0, -0.05, 0.08], peDireito: 0.26, peEsquerdo: -0.12 }),
      pose(3, [-0.44, 1.6, 0.2], [-0.6, 0.78, 0.18], { livre: [0.42, 1.06, -0.12], giro: -0.5, curva: -0.06, bacia: [0, -0.02, 0.05], peDireito: 0.24, peEsquerdo: -0.12 }),
    ],
    // A lança, nas duas mãos, por cima da cabeça.
    malhar: [
      pose(1, [-0.22, 1.78, 0.04], [-0.06, 0.62, -0.78], { apoio: 1, naVara: -0.26, curva: -0.2, bacia: [0, 0.01, -0.05], peDireito: -0.06, peEsquerdo: 0.02 }),
      pose(1.55, [-0.2, 1.74, 0.3], [0, 0.98, 0.2], { apoio: 1, naVara: -0.26, curva: 0, bacia: [0, -0.01, 0.03], peDireito: 0.12, peEsquerdo: -0.06 }),
      pose(2, [-0.08, 1.2, 0.5], [0.02, -0.08, 1], { apoio: 1, naVara: -0.26, giro: 0.24, curva: 0.32, bacia: [0, -0.11, 0.1], peDireito: 0.3, peEsquerdo: -0.12 }),
      pose(3, [-0.08, 1.06, 0.46], [0.02, -0.34, 0.94], { apoio: 1, naVara: -0.26, giro: 0.22, curva: 0.32, bacia: [0, -0.11, 0.09], peDireito: 0.3, peEsquerdo: -0.12 }),
    ],
    // A mão do selo mede a distância na frente; na estocada, as duas trocam de lugar.
    estocar: [
      pose(1, [-0.36, 1.38, -0.12], [0.16, -0.04, 0.98], { livre: [0.16, 1.4, 0.48], cotovelo: [0.8, -0.4, 0.1], giro: -0.55, curva: -0.04, bacia: [0, -0.07, -0.09], peDireito: -0.04, peEsquerdo: 0.04 }),
      pose(2, [-0.06, 1.36, 0.6], [0, 0.02, 1], { livre: [0.42, 1.24, -0.3], giro: 0.7, curva: 0.18, bacia: [0, -0.16, 0.2], peDireito: 0.44, peEsquerdo: -0.18 }),
      pose(3, [-0.14, 1.3, 0.42], [0.05, 0.16, 0.98], { livre: [0.44, 1.2, -0.26], giro: 0.5, curva: 0.1, bacia: [0, -0.11, 0.1], peDireito: 0.36, peEsquerdo: -0.14 }),
    ],
    // A capa abre no giro: a lâmina baixa de um lado, a mão do selo alta do outro.
    girar: [
      pose(1, [-0.52, 1.16, 0.12], [-0.95, -0.12, 0.26], { livre: [0.48, 1.54, 0.04], curva: 0.08, bacia: [0, -0.05, 0], peDireito: 0.1, peEsquerdo: -0.08 }),
      pose(3, [-0.52, 1.16, 0.12], [-0.95, -0.12, 0.26], { livre: [0.48, 1.54, 0.04], curva: 0.08, bacia: [0, -0.05, 0], peDireito: 0.1, peEsquerdo: -0.08 }),
    ],
    // Os dardos nascem junto do rosto, e o braço os atira por cima.
    lancar: [
      pose(1, [-0.34, 1.62, -0.02], [0.1, 0.5, 0.86], { livre: [0.2, 1.32, 0.48], giro: -0.5, curva: -0.08, bacia: [0, -0.03, -0.05], peDireito: -0.06, peEsquerdo: 0.06 }),
      pose(1.6, [-0.32, 1.6, 0.28], [0.04, 0.4, 0.92], { livre: [0.3, 1.24, 0.26], giro: -0.12, curva: 0.04, bacia: [0, -0.04, 0.03], peDireito: 0.08, peEsquerdo: -0.02 }),
      pose(2, [-0.14, 1.42, 0.56], [0, 0.04, 1], { livre: [0.36, 1.12, 0.02], giro: 0.36, curva: 0.16, bacia: [0, -0.07, 0.08], peDireito: 0.22, peEsquerdo: -0.1 }),
      pose(3, [0.02, 1.16, 0.44], [0.3, -0.4, 0.86], { giro: 0.56, curva: 0.18, bacia: [0, -0.07, 0.08], peDireito: 0.22, peEsquerdo: -0.1 }),
    ],
    // O círculo se abre diante da mão esquerda, estendida; a direita fica junto do quadril.
    conjurar: [
      pose(1, [-0.3, 1.08, 0.18], [0.1, 0.3, 0.95], { livre: [0.12, 1.26, 0.3], cotovelo: [0.9, -0.5, 0], solta: 1, flutua: [0.12, 1.3, 0.44], giro: 0.3, curva: -0.06, bacia: [0, -0.02, -0.04], peDireito: -0.02, peEsquerdo: 0.04 }),
      pose(1.5, [-0.32, 1.06, 0.1], [0.05, 0.2, 0.98], { livre: [0.16, 1.36, 0.4], cotovelo: [0.9, -0.5, 0], solta: 1, flutua: [0.15, 1.38, 0.54], giro: 0.05, curva: 0, bacia: [0, -0.04, 0.02], peDireito: -0.06, peEsquerdo: 0.14 }),
      pose(2, [-0.36, 1.06, -0.04], [0, 0, 1], { livre: [0.14, 1.42, 0.56], cotovelo: [0.8, -0.6, 0], solta: 1, flutua: [0.13, 1.44, 0.72], giro: -0.45, curva: 0.1, bacia: [0, -0.06, 0.08], peDireito: -0.12, peEsquerdo: 0.24 }),
      pose(3, [-0.36, 1.04, -0.02], [0, 0.06, 1], { livre: [0.16, 1.46, 0.53], cotovelo: [0.8, -0.6, 0], solta: 1, flutua: [0.15, 1.5, 0.7], giro: -0.38, curva: 0.05, bacia: [0, -0.05, 0.06], peDireito: -0.12, peEsquerdo: 0.24 }),
    ],
    // Ergue a lança na vertical, ajoelha com ela e abre a mão do selo sobre o chão.
    fincar: [
      pose(1, [-0.3, 1.6, 0.3], [0.08, -0.96, 0.12], { livre: [0.34, 1.32, 0.3], curva: -0.14, bacia: [0, 0.01, -0.02], peDireito: 0, peEsquerdo: 0.02 }),
      pose(1.6, [-0.26, 1.4, 0.36], [0.04, -0.99, 0.08], { livre: [0.36, 1.24, 0.32], curva: 0.04, bacia: [0, -0.04, 0.02], peDireito: -0.04, peEsquerdo: 0.08 }),
      pose(2, [-0.22, 0.96, 0.4], [0, -1, 0.04], { livre: [0.38, 0.98, 0.34], curva: 0.36, bacia: [0, -0.18, 0.04], peDireito: -0.12, peEsquerdo: 0.16 }),
      pose(3, [-0.22, 0.98, 0.38], [0, -1, 0.04], { livre: [0.42, 1.08, 0.3], curva: 0.26, bacia: [0, -0.15, 0.04], peDireito: -0.12, peEsquerdo: 0.16 }),
    ],
  },
};
