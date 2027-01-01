import { readFileSync } from 'node:fs';
import { MeshBasicMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clipesPedidos, escolherClipes } from '../../src/render/vivos/clipes-comuns';

/** O esqueleto e os clipes publicados. Só as texturas exigiriam um navegador. */
export async function magoComClipes(modelo: 'mago' | 'mago-guia' | 'alquimista' = 'mago') {
  const loader = new GLTFLoader().register(() => ({
    name: 'semTexturas', loadMaterial: () => Promise.resolve(new MeshBasicMaterial()),
  }));
  const ler = (arquivo: string) => loader.parseAsync(new Uint8Array(readFileSync(arquivo)).buffer, '');
  const mago = await ler(`src/assets/modelos/${modelo}.glb`);
  const nomes = clipesPedidos(mago);
  if (!nomes) return mago;
  const comuns = await ler('src/assets/animacoes/clipes-comuns.glb');
  const animations = escolherClipes(nomes, new Map(comuns.animations.map(c => [c.name, c])));
  return { scene: mago.scene, animations };
}
