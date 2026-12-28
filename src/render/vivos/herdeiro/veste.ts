// A veste do Herdeiro Carmesim (28/12/2026, D-260), a skin do Mago: o jovem de cabelo prateado, túnica preta com a faixa
// carmesim, capa adamascada de forro vermelho e as placas de aço dos joelhos. As peças vêm prontas do modelo esculpido
// (modelo.ts) e aqui recebem os materiais. O corpo do rig fica escondido.

import * as THREE from 'three';
import { paraOJogo, type Ossos, type PecaSombria } from '../sombrio-base';
import type { Etapas } from '../montagem-em-fatias';
import { ventoso } from '../skin-pano';
import { pecasDoHerdeiro } from './modelo';
import { rostoPintado } from './pintura';
import { aco, adamascado, couro, fios, galao, sarja, type Trama } from './tramas';

type Material = THREE.MeshStandardMaterial;
/** No retrato, o pano leva o brilho rasante da lã e do veludo; no jogo, fica o material simples. */
function materiais(jogo: boolean): Record<string, Material> {
  const base = (o: THREE.MeshPhysicalMaterialParameters): Material => {
    const comum = { vertexColors: true, ...o };
    if (!jogo) return new THREE.MeshPhysicalMaterial(comum);
    for (const k of Object.keys(comum)) if (/^(sheen|specular)/.test(k)) Reflect.deleteProperty(comum, k);
    return new THREE.MeshStandardMaterial(comum);
  };
  const comTrama = (t: Trama, relevo: number): THREE.MeshPhysicalMaterialParameters => ({ map: t.map, ...(jogo ? {} : { bumpMap: t.relevo, bumpScale: relevo }) });
  const cor = (h: number) => new THREE.Color(h);
  return {
    pele: base({ map: rostoPintado(jogo ? 1024 : 2048), color: 0xe0d5d1, roughness: 0.6, sheen: 0.12, sheenColor: cor(0xff9a80), sheenRoughness: 0.6 }),
    tez: base({ color: 0xe0ccc2, roughness: 0.6, sheen: 0.12, sheenColor: cor(0xff9a80), sheenRoughness: 0.6 }),
    cabelo: ventoso(base({ map: fios(), roughness: 0.46, metalness: 0.04 })),
    pano: base({ ...comTrama(sarja(), 0.6), color: 0xe6dcd8, roughness: 0.92, specularIntensity: 0.5, sheen: 0.12, sheenColor: cor(0x8a7468), sheenRoughness: 0.55 }),
    capa: ventoso(base({ ...comTrama(adamascado(), 0.8), color: 0xe6dcd8, roughness: 0.86, specularIntensity: 0.5, sheen: 0.18, sheenColor: cor(0x9a8274), sheenRoughness: 0.45 })),
    forro: ventoso(base({ ...comTrama(sarja(), 0.3), color: 0xdccaca, roughness: 0.72, specularIntensity: 0.4, sheen: 0.25, sheenColor: cor(0xd8404a), sheenRoughness: 0.4 })),
    couro: base({ ...comTrama(couro(), 0.45), color: 0xe0d6d2, roughness: 0.62, specularIntensity: 0.6 }),
    aco: base({ map: aco().map, roughnessMap: aco().relevo, color: 0xc9c4c0, roughness: 0.95, metalness: 0.55 }),
    ouro: base({ map: aco().map, roughnessMap: aco().relevo, roughness: 0.74, metalness: 0.88 }),
    galao: ventoso(base({ ...comTrama(galao(), 1.4), roughness: 0.46, metalness: 0.6 })),
    pedra: base({ roughness: 0.12, metalness: 0.1, emissive: cor(0x0d2c66), emissiveIntensity: 0.7 }),
    selo: base({ roughness: 0.4, emissive: cor(0x2f86ff), emissiveIntensity: 0.12 }),
  };
}
const porMedida = new Map<boolean, Record<string, Material>>();

export function* vesteDoHerdeiro(ossos: Ossos): Etapas<PecaSombria> {
  const jogo = paraOJogo(), pecas = pecasDoHerdeiro(jogo);
  let raiz: THREE.Object3D | null | undefined = ossos.get('root');
  if (!pecas || !raiz) throw new Error('o modelo do Herdeiro não está pronto');
  while (raiz.parent) raiz = raiz.parent;
  const m = porMedida.get(jogo) ?? materiais(jogo), extras: THREE.Object3D[] = [];
  porMedida.set(jogo, m);
  yield;
  for (const p of pecas) {
    const material = m[p.material];
    if (!material) throw new Error(`sem o material ${p.material}`);
    // O modelo está na medida do rig: a peça entra com a escala dele, e a fusão a tira de volta.
    const malha = new THREE.Mesh(p.geometria, material);
    malha.name = `herdeiro:${p.nome}`;
    malha.userData.tabela = p.tabela;
    malha.matrixAutoUpdate = false;
    malha.matrix.copy(raiz.matrixWorld);
    extras.push(malha);
  }
  return { extras, esconder: '.' };
}
