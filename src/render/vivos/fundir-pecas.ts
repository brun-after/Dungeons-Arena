// A fusão das peças de armadura do palco 3D (09/11/2026, D-144: saiu de palco-vivo.ts, que passava de 800 linhas
// quando as peças passaram a ser montadas só quando alguém as veste).
// 24/12/2026 (D-241): em etapas (montagem-em-fatias.ts) e com os índices de cada malha. A fusão os desfazia e repetia
// cada vértice em até seis triângulos: a veste do Servo ia de 35 a 173 mil vértices, na página e na placa.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { concluir, type Etapas } from './montagem-em-fatias';
import { ATRIBUTOS_DO_PANO, levarAoRig } from './skin-pano';

/** Quantos vértices se fundem entre um quadro e outro. */
const VERTICES_POR_ETAPA = 4000;

export interface MalhaFundida {
  /** Leva a `boundingSphere` do repouso: a ordem do desenho dos transparentes a usa. */
  geometria: THREE.BufferGeometry;
  material: THREE.Material;
}

export function malhasDe(o: THREE.Object3D): THREE.Mesh[] {
  const lista: THREE.Mesh[] = [];
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) lista.push(x as THREE.Mesh);
  });
  return lista;
}

/**
 * A esfera no repouso, em que a posição já é a da pele, pela conta do three (triângulo por triângulo). O centro dela diz
 * qual camada transparente se desenha antes: com outra conta, a fumaça do Servo trocava de lugar com os fiapos.
 */
function esferaDoRepouso(g: THREE.BufferGeometry): void {
  const { array } = g.getAttribute('position'), indices = g.index?.array;
  const esfera = new THREE.Sphere().makeEmpty(), p = new THREE.Vector3();
  for (let i = 0, n = indices?.length ?? array.length / 3; i < n; i++) esfera.expandByPoint(p.fromArray(array, (indices ? indices[i] ?? 0 : i) * 3));
  g.boundingSphere = esfera;
}

/** As peças rígidas presas nos ossos viram geometria com pele (peso 1 no osso), fundida por material. */
export function fundirPecas(extras: THREE.Object3D[], nomes: string[], inverso: THREE.Matrix4): MalhaFundida[] {
  return concluir(fundirEmEtapas(extras, nomes, inverso));
}

/** A fusão em etapas. Cada uma pede os ossos no repouso, na mesma pose da primeira. */
export function* fundirEmEtapas(extras: THREE.Object3D[], nomes: string[], inverso: THREE.Matrix4): Etapas<MalhaFundida[]> {
  const porMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  let vertices = 0;
  for (const extra of extras) {
    if (vertices > VERTICES_POR_ETAPA) {
      vertices = 0;
      yield;
    }
    extra.updateMatrixWorld(true);
    let osso: THREE.Object3D | null = extra.parent;
    while (osso && !(osso instanceof THREE.Bone)) osso = osso.parent;
    const indice = Math.max(0, nomes.indexOf(osso?.name ?? ''));
    for (const m of malhasDe(extra)) {
      const indexada = m.material instanceof THREE.MeshStandardMaterial && m.material.vertexColors && m.geometry.hasAttribute('color');
      const g = m.geometry.clone();
      levarAoRig(g, new THREE.Matrix4().multiplyMatrices(inverso, m.matrixWorld)); // com os pedaços que se desprendem
      // 06/11/2026 (skins): o pano leva dois ossos por vértice (`sa`, `sb`, `sw`, com a tabela de nomes na malha) e o
      // `solto` que o vento usa; as peças rígidas seguem com um osso só e solto 0.
      const tabela = m.userData.tabela as string[] | undefined;
      const doPano = !!tabela && g.hasAttribute('sa') && g.hasAttribute('sb') && g.hasAttribute('sw');
      const lerAttr = (nome: string): ArrayLike<number> => {
        if (!g.hasAttribute(nome)) return [];
        const a = g.getAttribute(nome);
        if (a instanceof THREE.BufferAttribute && a.itemSize === 1 && !a.normalized) return a.array;
        return Array.from({ length: a.count }, (_, k) => a.getX(k));
      };
      // 24/12/2026 (D-240): o osso de cada nome se procura uma vez, e não a cada vértice (a veste do servo tem dezenas de
      // milhares, e a fusão dela parava o quadro em que o Necromante chegava).
      const noRig = tabela?.map((n) => Math.max(0, nomes.indexOf(n))) ?? [];
      const solto = g.hasAttribute('solto') ? Float32Array.from(lerAttr('solto')) : null;
      const indA = doPano ? lerAttr('sa') : [];
      const indB = doPano ? lerAttr('sb') : [];
      const pesoA = doPano ? lerAttr('sw') : [];
      for (const n of Object.keys(g.attributes)) if (!ATRIBUTOS_DO_PANO.has(n) && !(indexada && n === 'color')) g.deleteAttribute(n);
      const qtd = g.getAttribute('position').count;
      vertices += qtd;
      if (!g.hasAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(qtd * 2), 2));
      g.setAttribute('solto', new THREE.Float32BufferAttribute(solto ?? new Float32Array(qtd), 1));
      const si = new Uint16Array(qtd * 4);
      const sw = new Float32Array(qtd * 4);
      for (let k = 0; k < qtd; k++) {
        if (doPano) {
          si[k * 4] = noRig[Math.round(indA[k] ?? 0)] ?? 0;
          si[k * 4 + 1] = noRig[Math.round(indB[k] ?? 0)] ?? 0;
          sw[k * 4] = pesoA[k] ?? 1;
          sw[k * 4 + 1] = 1 - (pesoA[k] ?? 1);
        } else {
          si[k * 4] = indice;
          sw[k * 4] = 1;
        }
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mat) continue;
      const lista = porMaterial.get(mat) ?? [];
      lista.push(g);
      porMaterial.set(mat, lista);
    }
    extra.removeFromParent();
  }
  const saida: MalhaFundida[] = [];
  for (const [material, geos] of porMaterial) {
    yield;
    // O three só junta geometrias que tenham todas índice, ou nenhuma: a que não tem ganha a ordem em que já estava.
    if (geos.some((g) => g.index)) for (const g of geos) if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, k) => k));
    const geometria = mergeGeometries(geos) as THREE.BufferGeometry | null;
    if (!geometria) continue;
    esferaDoRepouso(geometria);
    saida.push({ geometria, material });
  }
  return saida;
}
