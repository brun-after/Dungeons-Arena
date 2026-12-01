import * as THREE from 'three';
import { Corpo, grupoEm, type PecaSombria } from './sombrio-base';

// O painel frontal envolve o tórax até as axilas. Cada anel tem largura,
// profundidade e altura próprias. A ponta da cintura acompanha o corte da peça.
export function frenteDaCouraca(c: Corpo, estilo: string, base: PecaSombria): void {
  const bacia = c.p('pelvis'), altura = (c.p('neck_01').y - bacia.y) / c.u;
  const ancoragem = grupoEm(c, bacia);
  const aneis = [[0.14, 0.146, 0.117], [0.25, 0.167, 0.152], [0.54, 0.193, 0.181],
    [0.76, 0.20, 0.175], [0.88, 0.171, 0.149], [0.95, 0.108, 0.115]] as const;
  const lados = estilo === 'arcana' ? 8 : 18;
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  for (const [j, [y, largura, profundidade]] of aneis.entries()) {
    for (let i = 0; i <= lados; i++) {
      const t = i / lados, a = (t - 0.5) * 2.95, frente = Math.cos(a);
      const ponta = j === 0 ? (estilo === 'medieval' ? 0.098 : 0.06) * frente ** 4 : 0;
      const escama = estilo === 'arcana' ? 0.012 * Math.sin(i * 2.2 + j) : 0;
      pos.push(largura * Math.sin(a), altura * (y - ponta) + escama, profundidade * frente + 0.025);
      uv.push(0.265 + 0.48 * t, 0.19 + (y - 0.14) * 0.78);
      if (!j || !i) continue;
      const d = j * (lados + 1) + i, b = d - lados - 1;
      indices.push(b - 1, b, d - 1, b, d, d - 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: 0x797473, metalness: 0.28, roughness: 0.54, side: THREE.DoubleSide });
  material.userData.couraca = estilo;
  ancoragem.add(new THREE.Mesh(geo, material));
  c.prender('spine_02', ancoragem, base.extras);
}
