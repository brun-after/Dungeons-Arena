// 12/12/2026: os clipes da Universal Animation Library (Quaternius, CC0) que o 3D em tempo real usa além dos de cada
// modelo: a volta de cada golpe feita pelo autor (`Sword_Regular_A_Rec`, `Sword_Regular_B_Rec`, `Melee_Hook_Rec`) e as
// reações de quem apanha (`Hit_Chest`, `Hit_Head`, `Hit_Knockback`). Todos os personagens vivos de GLB são montados no
// mesmo esqueleto da biblioteca, então um arquivo só (tools/sprites/golpes-extras.mjs) serve a todos, carregado uma vez.

import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Não chamar de `URL`: o build troca o glob por `new URL(...)`, e a constante escondia o global (o palco vivo quebrava).
const ENDERECO_DO_GLB = Object.values(import.meta.glob<string>('../../assets/animacoes/golpes-extras.glb', { eager: true, query: '?url', import: 'default' }))[0];

/** As reações de quem apanha, por força: no peito, na cabeça (golpes seguidos alternam) e o tranco do crítico. */
export const REACOES = { peito: 'Hit_Chest', cabeca: 'Hit_Head', tranco: 'Hit_Knockback' } as const;

let promessa: Promise<THREE.AnimationClip[]> | null = null;

let bebedor: Promise<THREE.AnimationClip[]> | undefined;

/** Só o Vazio baixa estes clipes. Uma falha deixa a skin usar sua folha de reserva. */
export function clipesDoBebedor(): Promise<THREE.AnimationClip[]> {
  const url = new URL('../../assets/animacoes/bebedor.glb', import.meta.url).href;
  return bebedor ??= new GLTFLoader().loadAsync(url).then(g => g.animations);
}

/** Os clipes extras (vazio se o arquivo falhar: o golpe volta com a mistura antiga e ninguém reage). */
export function golpesExtras(): Promise<THREE.AnimationClip[]> {
  promessa ??= ENDERECO_DO_GLB ? new GLTFLoader().loadAsync(ENDERECO_DO_GLB).then((g) => g.animations, () => []) : Promise.resolve([]);
  return promessa;
}

/** O modelo é do esqueleto da biblioteca (os ossos de que os clipes precisam). */
export function noEsqueletoDaBiblioteca(modelo: THREE.Object3D): boolean {
  return !!modelo.getObjectByName('spine_03') && !!modelo.getObjectByName('hand_r') && !!modelo.getObjectByName('pelvis');
}
