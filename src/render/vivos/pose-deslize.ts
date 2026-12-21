import { Vector3, type Bone } from 'three';

// No repouso a canela direita já gira para fora. Flexioná-la só em X cruzaria as pernas.
const EIXO_JOELHO = new Vector3(.53, 0, .85).normalize();

export interface PoseDeslize { peso: number; freio: number }

/** Sobre o repouso do rig, a perna esquerda guia o deslize e a direita amortece.
 * O tronco adianta a arrancada e recua sobre os quadris na frenagem. */
export function posarDeslize(ossos: readonly Bone[], { peso, freio }: PoseDeslize): void {
  const inclina = (.53 - .42 * freio) * peso;
  for (const osso of ossos) {
    switch (osso.name) {
      case 'pelvis':
        // O Z local da raiz aponta para cima.
        osso.position.z -= (.09 + .09 * peso) * peso;
        break;
      case 'thigh_l': osso.rotateX(-.68 * peso); break;
      case 'calf_l': osso.rotateX(.76 * peso); break;
      case 'foot_l': osso.rotateX(-.21 * peso); break;
      case 'thigh_r': osso.rotateX(-.55 * peso); break;
      case 'calf_r': osso.rotateOnAxis(EIXO_JOELHO, 1.11 * peso); break;
      case 'foot_r': osso.rotateX(-.44 * peso); break;
      case 'spine_01':
        osso.rotateX(.64 * inclina);
        osso.rotateY(-.26 * peso);
        break;
      case 'spine_02': osso.rotateX(.36 * inclina); break;
      case 'neck_01':
        osso.rotateX(-.76 * inclina);
        osso.rotateY(.31 * peso);
        break;
      case 'upperarm_l':
        osso.rotateX((.92 - .43 * freio) * peso);
        osso.rotateZ(.58 * peso);
        break;
      case 'upperarm_r':
        osso.rotateX((-.13 + .18 * freio) * peso);
        osso.rotateZ(-.74 * peso);
        break;
    }
  }
}
