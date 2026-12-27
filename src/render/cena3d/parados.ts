// O que não anda na cena 3D (27/12/2026, D-257). O three refaz a posição e a matriz de cada objeto a cada desenho, e a
// raiz da cena, refeita também, obrigava todos os filhos a se refazerem junto. O cenário, o chão e as construções guardam a
// matriz uma vez, quando entram; se algo mudar um deles de lugar, tem de chamar `parar` de novo.

import * as THREE from 'three';

/** Guarda a matriz do objeto onde ele está. A marca que `updateMatrix` deixa faz o próximo desenho achar o lugar no mundo. */
export function parar<T extends THREE.Object3D>(o: T): T {
  o.updateMatrix();
  o.matrixAutoUpdate = false;
  return o;
}

export function pararTudo(raiz: THREE.Object3D): void {
  raiz.traverse(parar);
}

const misturar = (h: number, n: number): number => Math.imul(h ^ Math.round(n * 1024), 16_777_619);

/**
 * O que projeta sombra, onde e com que forma, num número só: igual ao da última vez, o mapa de sombra sairia igual. Null
 * quando algo se dobra por esqueleto (a forma muda sem a matriz mudar): aí não dá para saber.
 */
export function assinaturaDaSombra(cena: THREE.Object3D): number | null {
  let h = 2_166_136_261;
  const dobram: THREE.Object3D[] = [];
  cena.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || !o.castShadow) return;
    if (o instanceof THREE.SkinnedMesh) dobram.push(o);
    h = misturar(h, o.id);
    for (const n of o.matrixWorld.elements) h = misturar(h, n);
    const g = o.geometry as THREE.BufferGeometry;
    h = misturar(misturar(misturar(h, g.id), g.drawRange.start), Math.min(g.drawRange.count, 1e6));
    const posicao = g.attributes.position;
    if (posicao instanceof THREE.BufferAttribute) h = misturar(h, posicao.version);
    if (o instanceof THREE.InstancedMesh) {
      const lote = o as THREE.InstancedMesh;
      h = misturar(misturar(h, lote.count), lote.instanceMatrix.version);
    }
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as (THREE.Material & { id: number })[]) {
      h = misturar(misturar(h, m.id), m.version + (m.visible ? 0.5 : 0));
      const { map } = m as { map?: unknown };
      if (map instanceof THREE.Texture) h = misturar(h, map.version);
    }
  });
  return dobram.length ? null : h;
}
