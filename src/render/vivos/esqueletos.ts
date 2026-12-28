// As partes do corpo que se dobram pelos mesmos ossos dividem um esqueleto (27/12/2026, D-257). Cada malha do modelo vinha
// com o dela, e o three refazia e mandava para a placa as mesmas matrizes uma vez por malha, em cada desenho.

import * as THREE from 'three';

const iguais = (a: THREE.Skeleton, b: THREE.Skeleton): boolean =>
  a.bones.length === b.bones.length
  && a.bones.every((osso, i) => osso === b.bones[i])
  && a.boneInverses.every((m, i) => {
    const outra = b.boneInverses[i];
    return !!outra && m.equals(outra);
  });

/** Deixa um esqueleto só para as malhas de mesmos ossos e mesmo repouso. Devolve os que sobraram, para soltar com o ator. */
export function dividirEsqueletos(raiz: THREE.Object3D): THREE.Skeleton[] {
  const unicos: THREE.Skeleton[] = [];
  raiz.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    const pronto = unicos.find((e) => iguais(e, o.skeleton));
    if (pronto) o.skeleton = pronto;
    else unicos.push(o.skeleton);
  });
  return unicos;
}
