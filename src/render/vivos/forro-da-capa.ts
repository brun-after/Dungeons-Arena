// O forro e a barra da capa ilustrada (14/12/2026). A capa era uma superfície só, sem espessura: de lado e por baixo
// parecia uma folha de papel. Agora tem o forro por dentro (a mesma superfície, um pouco mais perto do corpo, num tom
// mais escuro) e a bainha enrolada que fecha a borda entre os dois, nos lados e embaixo. O forro e a bainha levam o
// atributo `solto` da superfície, para o vento do ator (skin-pano.ts) movê-los junto com o pano.

import * as THREE from 'three';

/** Quanto o forro entra em direção ao eixo do corpo (fração do raio). */
const DENTRO = 0.94;

/** O forro, com a mesma grade, os mesmos UVs e o mesmo `solto` da capa, encolhido em volta do eixo vertical. */
function forro(capa: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = capa.clone(), pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * DENTRO, pos.getY(i), pos.getZ(i) * DENTRO);
  g.computeVertexNormals();
  return g;
}

/** A bainha ao longo de uma borda da grade: o tubo passa entre a capa e o forro. */
function bainha(capa: THREE.BufferGeometry, indices: number[]): THREE.BufferGeometry | null {
  const pos = capa.getAttribute('position');
  const solto = capa.hasAttribute('solto') ? capa.getAttribute('solto') : null;
  const pontos = indices.map(i => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).multiply(new THREE.Vector3((1 + DENTRO) / 2, 1, (1 + DENTRO) / 2)));
  if (pontos.length < 2) return null;
  const raio = Math.max(0.004, (1 - DENTRO) * 0.5 * Math.max(...pontos.map(p => Math.hypot(p.x, p.z))));
  const curva = new THREE.CatmullRomCurve3(pontos);
  const tubo = new THREE.TubeGeometry(curva, pontos.length * 2, raio, 6, false);
  if (solto) {
    const tp = tubo.getAttribute('position'), valores = new Float32Array(tp.count), v = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) {
      v.fromBufferAttribute(tp, i);
      let melhor = 0, distancia = Infinity;
      for (const [j, p] of pontos.entries()) {
        const d = p.distanceToSquared(v);
        if (d < distancia) { distancia = d; melhor = j; }
      }
      valores[i] = solto.getX(indices[melhor] ?? 0);
    }
    tubo.setAttribute('solto', new THREE.BufferAttribute(valores, 1));
  }
  return tubo;
}

/** O forro e as três bainhas (os lados e a barra) de uma capa feita numa grade de `colunas` × `linhas` segmentos. */
export function forroDaCapa(capa: THREE.BufferGeometry, colunas: number, linhas: number, pano: THREE.Material, dentro: THREE.Material): THREE.Mesh[] {
  const largura = colunas + 1;
  const coluna = (c: number) => Array.from({ length: linhas + 1 }, (_, l) => l * largura + c);
  const barra = Array.from({ length: largura }, (_, c) => linhas * largura + c);
  const pecas = [new THREE.Mesh(forro(capa), dentro)];
  for (const borda of [coluna(0), coluna(colunas), barra]) {
    const tubo = bainha(capa, borda);
    if (tubo) pecas.push(new THREE.Mesh(tubo, pano));
  }
  return pecas;
}
