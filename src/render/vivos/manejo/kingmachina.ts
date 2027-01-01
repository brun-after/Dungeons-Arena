import { montarPose, POSE_HUMANA, type EstiloDeManejo, type V3 } from './manejo';

// O emissor fica na mão mecânica. O braço livre contrabalança a carga.
const pose = montarPose({ ...POSE_HUMANA, livre: [.37, 1.05, .09] });
function pulso(prepara: V3, impacto: V3, rumo: V3, giro: number) {
  return [
    pose(1, prepara, [0, .6, .8], { giro: -giro, curva: -.07 }),
    pose(2, impacto, rumo, { giro, curva: .07, livre: [.38, 1.16, -.08] }),
    pose(3, [-.32, 1.15, .32], [-.1, .25, 1], { giro: giro * .4 }),
  ];
}
export const MANEJO_KINGMACHINA: EstiloDeManejo = {
  unidade: 1, rolagem: 0,
  pecas: { varrer: 'pulso', revidar: 'pulso', malhar: 'pulso', estocar: 'pulso', girar: 'pulso', lancar: 'pulso', conjurar: 'pulso', fincar: 'pulso' },
  poses: {
    varrer: pulso([-.54, 1.28, .02], [.03, 1.25, .37], [.8, .04, .7], .32),
    revidar: pulso([.08, 1.33, .27], [-.38, 1.3, .37], [-.76, .1, .7], -.23),
    malhar: pulso([-.23, 1.76, .14], [-.17, 1.02, .29], [0, -.85, .6], .12),
    estocar: pulso([-.36, 1.17, .14], [-.14, 1.21, .45], [0, -.14, 1], .16),
    girar: pulso([-.17, 1.22, .18], [-.58, 1.3, .16], [-1, 0, .2], -.1),
    lancar: pulso([-.36, 1.31, .12], [-.16, 1.37, .49], [0, 0, 1], .2),
    conjurar: pulso([-.24, 1.08, .21], [-.2, 1.52, .39], [0, .45, 1], .09),
    fincar: pulso([-.38, 1.54, .08], [-.2, 1.09, .36], [.1, -.52, 1], .22),
  },
};
