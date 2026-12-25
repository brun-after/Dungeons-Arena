// A medida dos modelos com esqueleto (24/12/2026, D-241). O three mede vértice a vértice por objetos e chamadas
// (`applyBoneTransform`): 45 a 60 ms por modelo na montagem, e de novo no primeiro desenho de cada ator, para a ordem dos
// transparentes. A conta aqui é a mesma, com a matriz de cada osso feita uma vez e os números lidos direto dos vetores.

import * as THREE from 'three';

const naPele = new THREE.Matrix4();
const ponto = new THREE.Vector3();

/** A caixa do modelo na pose de agora, no mundo; as malhas com pele já saem com a esfera delas (`boundingSphere`). */
export function medirModelo(modelo: THREE.Object3D): THREE.Box3 {
  modelo.updateMatrixWorld(true);
  const caixa = new THREE.Box3();
  modelo.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh && medirPele(o as THREE.SkinnedMesh, caixa)) return;
    // O que não tem pele segue pela conta do three, só ele, sem os filhos (o `traverse` chega neles).
    if (!(o instanceof THREE.Mesh)) return;
    const malha = o as THREE.Mesh;
    const pos = malha.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    for (let i = 0; i < (pos?.count ?? 0); i++) caixa.expandByPoint(malha.getVertexPosition(i, ponto).applyMatrix4(malha.matrixWorld));
  });
  return caixa;
}

/** Os números do atributo, se estiverem um depois do outro e sem escala. */
function soltos(g: THREE.BufferGeometry, nome: string, itens: number): ArrayLike<number> | null {
  const a: unknown = g.getAttribute(nome);
  return a instanceof THREE.BufferAttribute && a.itemSize === itens && !a.normalized ? a.array : null;
}

/** Soma a malha à caixa e guarda a esfera dela. Devolve false quando a geometria pede a conta do three. */
function medirPele(malha: THREE.SkinnedMesh, caixa: THREE.Box3): boolean {
  const g = malha.geometry;
  const pos = soltos(g, 'position', 3), indices = soltos(g, 'skinIndex', 4), pesos = soltos(g, 'skinWeight', 4);
  if (!pos || !indices || !pesos || g.morphAttributes.position) return false;
  // Cada osso leva o vértice do repouso ao lugar dele no espaço da malha: uma matriz por osso, e não por vértice.
  const { bones, boneInverses } = malha.skeleton;
  const m = new Float64Array(bones.length * 12);
  bones.forEach((osso, k) => {
    const inverso = boneInverses[k];
    if (!inverso) return;
    const e = naPele.multiplyMatrices(osso.matrixWorld, inverso).premultiply(malha.bindMatrixInverse).multiply(malha.bindMatrix).elements;
    for (let c = 0; c < 4; c++) for (let l = 0; l < 3; l++) m[k * 12 + c * 3 + l] = e[c * 4 + l] ?? 0;
  });
  const n = (lista: ArrayLike<number>, i: number) => lista[i] as number;
  const esfera = new THREE.Sphere().makeEmpty();
  for (let i = 0; i < pos.length / 3; i++) {
    const x = n(pos, i * 3), y = n(pos, i * 3 + 1), z = n(pos, i * 3 + 2);
    let px = 0, py = 0, pz = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const w = n(pesos, j);
      if (w === 0) continue;
      const k = n(indices, j) * 12;
      px += w * (n(m, k) * x + n(m, k + 3) * y + n(m, k + 6) * z + n(m, k + 9));
      py += w * (n(m, k + 1) * x + n(m, k + 4) * y + n(m, k + 7) * z + n(m, k + 10));
      pz += w * (n(m, k + 2) * x + n(m, k + 5) * y + n(m, k + 8) * z + n(m, k + 11));
    }
    esfera.expandByPoint(ponto.set(px, py, pz));
    caixa.expandByPoint(ponto.applyMatrix4(malha.matrixWorld));
  }
  malha.boundingSphere = esfera;
  return true;
}
