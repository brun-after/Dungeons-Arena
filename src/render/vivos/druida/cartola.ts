// Marco 61 (12/12/2026, D-222): a skin Mágico do Druida nas formas. O animal e a quimera levam a cartola de palco
// (o feltro preto, a fita vermelha e a aba), a mesma marca do mágico em humano; a chave do modelo ganha `:magico`.

import * as THREE from 'three';
import { em, mat } from '../feras-vivas';

export const SKIN_MAGICO = 'aventureiro-magico';
export const SUFIXO_MAGICO = ':magico';

/** A cartola, com a base em y = 0 e `escala` 1 do tamanho de uma cabeça humana. */
export function cartola(escala = 1): THREE.Group {
  const g = new THREE.Group();
  const feltro = mat(0x16161a, { roughness: 0.75 });
  g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.018, 28), feltro), 0, 0.009, 0));
  g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.22, 28), feltro), 0, 0.12, 0));
  g.add(em(new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.04, 28), mat(0x9e1b22, { roughness: 0.5 })), 0, 0.04, 0));
  g.scale.setScalar(escala);
  return g;
}

/** Põe a cartola no pivô da cabeça da fera (ou no alto do grupo, se ela não tiver um). */
export function comCartola(grupo: THREE.Object3D): void {
  const cabeca = grupo.getObjectByName('f_cabeca');
  const c = cartola(cabeca ? 0.8 : 0.9);
  c.position.set(0, cabeca ? 0.12 : 0.7, 0);
  c.rotation.x = -0.15;
  (cabeca ?? grupo).add(c);
}
