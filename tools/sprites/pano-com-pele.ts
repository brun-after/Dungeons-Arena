// O pano de dois ossos por vértice no gerador dos atlas (24/12/2026, D-243). As vestes longas dos chefes guardam em cada
// vértice os dois ossos e o peso (`sa`, `sb`, `sw`), com os nomes dos ossos em `userData.tabela`; aqui eles viram pele,
// como fundir-pecas.ts faz no palco vivo. Sem isso a veste ficaria parada no lugar enquanto o corpo anda.

import * as THREE from 'three';

export function darPeleAoPano(extras: readonly THREE.Object3D[], ossos: ReadonlyMap<string, THREE.Object3D>, grupo: THREE.Object3D): void {
  for (const x of extras) {
    const tabela = x.userData.tabela as string[] | undefined;
    if (!(x instanceof THREE.Mesh) || x.parent || !tabela) continue;
    const m = x as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const g = m.geometry, sa = g.getAttribute('sa'), sb = g.getAttribute('sb'), sw = g.getAttribute('sw');
    const n = g.getAttribute('position').count, indices = new Uint16Array(n * 4), pesos = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      indices[i * 4] = Math.round(sa.getX(i));
      indices[i * 4 + 1] = Math.round(sb.getX(i));
      pesos[i * 4] = sw.getX(i);
      pesos[i * 4 + 1] = 1 - sw.getX(i);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pesos, 4));
    const daTabela = tabela.map((nome) => ossos.get(nome)).filter((o): o is THREE.Bone => o instanceof THREE.Bone);
    if (daTabela.length !== tabela.length) throw new Error(`osso que falta no pano: ${tabela.join(', ')}`);
    const pele = new THREE.SkinnedMesh(g, m.material);
    pele.frustumCulled = false;
    grupo.attach(pele);
    pele.updateMatrixWorld(true);
    pele.bind(new THREE.Skeleton(daTabela), pele.matrixWorld);
  }
}
