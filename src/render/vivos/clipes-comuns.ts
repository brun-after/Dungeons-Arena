// 28/12/2026 (D-258): os clipes que todos os rigs de GLB usam, num arquivo só (tools/sprites/clipes-comuns.mjs). Cada
// modelo trazia a cópia dele: o segundo personagem à vista baixava, lia e guardava de novo as mesmas animações. O modelo
// diz os nomes dos clipes que são dele em `asset.extras.clipes`; quem não diz (um GLB recém-exportado) segue com os seus.

import type * as THREE from 'three';
import { GLTFLoader, type GLTF, type GLTFLoaderPlugin, type GLTFParser } from 'three/addons/loaders/GLTFLoader.js';

const ENDERECO = Object.values(import.meta.glob<string>('../../assets/animacoes/clipes-comuns.glb', { eager: true, query: '?url', import: 'default' }))[0];

let promessa: Promise<Map<string, THREE.AnimationClip>> | null = null;

/** O arquivo é lido uma vez; `emFatias` deixa um quadro passar entre um clipe e outro. */
export function clipesComuns(emFatias?: (p: GLTFParser) => GLTFLoaderPlugin): Promise<Map<string, THREE.AnimationClip>> {
  if (promessa) return promessa;
  if (!ENDERECO) return Promise.reject(new Error('clipes-comuns.glb não está no build'));
  const leitor = new GLTFLoader();
  if (emFatias) leitor.register(emFatias);
  promessa = leitor.loadAsync(ENDERECO).then((g) => new Map(g.animations.map((c) => [c.name, c])));
  // Uma falha de rede não vale para o próximo modelo.
  promessa.catch(() => { promessa = null; });
  return promessa;
}

/** Os nomes dos clipes que saíram do modelo para o arquivo comum (null: o modelo ainda traz os dele). */
export function clipesPedidos(g: Pick<GLTF, 'asset'>): string[] | null {
  const extras = (g as { asset?: { extras?: { clipes?: unknown } } }).asset?.extras;
  return Array.isArray(extras?.clipes) ? extras.clipes.filter((n): n is string => typeof n === 'string') : null;
}

/** Os clipes do modelo, na ordem em que ele os trazia. */
export function escolherClipes(nomes: readonly string[], comuns: ReadonlyMap<string, THREE.AnimationClip>): THREE.AnimationClip[] {
  return nomes.map((n) => {
    const c = comuns.get(n);
    if (!c) throw new Error(`clipe fora de clipes-comuns.glb: ${n}`);
    return c;
  });
}
