// Marco 61 (12/12/2026, D-223): a frente do rig do Druida na pose de repouso. Ela não é o +z do mundo (a raiz vem
// girada do GLB): sai dos pés (do tornozelo para a ponta), no plano do chão. As peças das quimeras são feitas com a
// frente em +z e giradas por ela.

import * as THREE from 'three';
import { Corpo, grupoEm, V } from '../sombrio-base';

/** A frente do corpo, no chão (normalizada). */
export function frenteDo(c: Corpo): THREE.Vector3 {
  const f = c.p('ball_l').add(c.p('ball_r')).sub(c.p('foot_l')).sub(c.p('foot_r'));
  f.y = 0;
  return f.lengthSq() > 1e-8 ? f.normalize() : V(0, 0, 1);
}

/** Um grupo em metros no ponto `em`, com a frente do corpo em +z. */
export function grupoNaFrente(c: Corpo, em: THREE.Vector3): THREE.Group {
  const g = grupoEm(c, em);
  const f = frenteDo(c);
  g.rotation.y = Math.atan2(f.x, f.z);
  return g;
}
