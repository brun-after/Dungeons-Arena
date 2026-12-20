import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Base } from '../vivos/elenco-vivo';

/** Viajante de capuz para a primeira aparição do jogador em conexão lenta.
 * Uma só malha compartilhada por cena, sem textura, esqueleto ou pedido de rede. */
export function viajante() {
  const partes: THREE.BufferGeometry[] = [];
  function parte(cor: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, topo?: number) {
    const g = topo === undefined ? new THREE.SphereGeometry(1, 8, 6) : new THREE.CylinderGeometry(topo, 1, 2, 8);
    g.scale(rx, ry, rz).translate(x, y, z);
    const tom = new THREE.Color(cor);
    const cores = new Float32Array(3 * g.getAttribute('position').count);
    for (let i = 0; i < cores.length; i += 3) tom.toArray(cores, i);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    partes.push(g);
  }
  const capa = 0x385274, couro = 0x33232a, ouro = 0xe1b764;
  for (const lado of [-1, 1]) {
    parte(couro, lado * .085, .15, 0, .065, .15, .08, 1);
    parte(0x22202a, lado * .085, .05, .045, .07, .05, .12);
    parte(capa, lado * .19, .62, 0, .065, .157, .08, 1.15);
    parte(couro, lado * .19, .45, .02, .058, .08, .07);
  }
  parte(0x243044, 0, .45, -.11, .26, .36, .14, .7); // capa
  parte(capa, 0, .385, 0, .195, .155, .15, .68);
  parte(0x466584, 0, .65, 0, .13, .135, .1, 1.35);
  parte(couro, 0, .54, 0, .15, .035, .118, 1);
  parte(ouro, 0, .54, .117, .037, .03, .012, 1);
  parte(capa, 0, .79, 0, .27, .065, .18, .58); // ombros e fecho
  parte(ouro, 0, .766, .163, .03, .033, .017);
  parte(0x4b6b8c, 0, .966, 0, .155, .173, .16); // capuz
  parte(0x161522, 0, .949, .106, .111, .127, .077);
  for (const lado of [-1, 1]) parte(ouro, lado * .038, .964, .178, .019, .011, .009);
  const modelo = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshStandardMaterial({ vertexColors: true }));
  return {
    nome: 'viajante', modelo, escala: 1, largura: 1, nomesDosOssos: [],
    clipes: new Map(), pernas: new Map(), tronco: new Map(), pecas: new Map(), montarPeca: () => null,
  } satisfies Base;
}
