// node --import tsx tools/sprites/animais-astrais.ts
// Captura a corrida dos sete modelos originais fora do jogo. Uma única malha
// indexada por animal, com um pivô rígido por vértice e matrizes por pose.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { loboDruida, ursoDruida } from '../../src/render/vivos/feras-vivas';
import { cervoDruida, falcaoDruida, revoadaDruida, sapoDruida, tatuDruida } from '../../src/render/vivos/druida/animais';
import { definirDetalhe } from '../../src/render/vivos/sombrio-base';
import { ANIMAIS } from '../../src/combat/druida/dados';

const criar = { lobo: loboDruida, urso: ursoDruida, revoada: revoadaDruida, sapo: sapoDruida, falcao: falcaoDruida, cervo: cervoDruida, tatu: tatuDruida };
const partes: Buffer[] = [];
const quadros = 24;
definirDetalhe(0.2);
for (const id of ANIMAIS) {
  const fera = criar[id]();
  fera.animar('parado', 0);
  fera.grupo.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(fera.grupo, true);
  const medida = Math.max(caixa.max.y, (caixa.max.x - caixa.min.x) * 0.72, (caixa.max.z - caixa.min.z) * 0.87);
  const pivos: THREE.Object3D[] = [];
  const pos: number[] = [], normais: number[] = [], indices: number[] = [];
  const v = new THREE.Vector3();
  fera.grupo.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const malha = o as THREE.Mesh;
    let p: THREE.Object3D = o;
    while (p.parent && !p.name.startsWith('f_')) p = p.parent;
    if (!pivos.includes(p)) pivos.push(p);
    const indice = pivos.indexOf(p);
    const matriz = p.matrixWorld.clone().invert().multiply(o.matrixWorld);
    const normal = new THREE.Matrix3().getNormalMatrix(matriz);
    const geo = malha.geometry;
    const xyz = geo.getAttribute('position'), n = geo.getAttribute('normal');
    const inicio = pos.length / 3;
    for (let i = 0; i < xyz.count; i++) {
      v.fromBufferAttribute(xyz, i).applyMatrix4(matriz);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyNormalMatrix(normal).multiplyScalar(127);
      normais.push(Math.round(v.x), Math.round(v.y), Math.round(v.z), indice);
    }
    const idx = geo.index;
    for (let i = 0; i < (idx?.count ?? xyz.count); i++) indices.push(inicio + (idx ? idx.getX(i) : i));
  });
  if (pivos.length > 32 || pos.length / 3 > 65535) throw Error(id);
  const poses = new Float32Array(quadros * pivos.length * 16);
  for (let i = 0; i < quadros; i++) {
    fera.animar('correr', i / quadros);
    fera.grupo.updateMatrixWorld(true);
    pivos.forEach((p, j) => p.matrixWorld.toArray(poses, 16 * (i * pivos.length + j)));
  }
  const cabecalho = new Float32Array([pos.length / 3, indices.length, pivos.length, quadros, medida]);
  if (indices.length % 2) indices.push(0);
  for (const a of [cabecalho, new Float32Array(pos), new Int8Array(normais), new Uint16Array(indices), poses]) partes.push(Buffer.from(a.buffer));
  console.log(id, pos.length / 3, 'vértices', pivos.length, 'pivôs');
}
writeFileSync(new URL('../../src/assets/animais-astrais.bin', import.meta.url), Buffer.concat(partes));
