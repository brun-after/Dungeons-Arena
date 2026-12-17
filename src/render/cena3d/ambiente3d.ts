// O reflexo da sala é constante. O PMREM já filtrado evita compilar a convolução GGX
// a cada contexto WebGL. Gerar de novo com npx tsx tools/bench/gerar-ambiente3d.ts.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import url from './ambiente-pmrem.bin?url';

const LARGURA = 768;
const ALTURA = 1024;
let pixels: Uint16Array | null = null;
let carga: Promise<void> | undefined;

export function prepararAmbiente(): Promise<void> {
  return carga ??= (async () => {
    try {
      const resposta = await fetch(url);
      if (!resposta.ok || !resposta.body) return;
      const dados = resposta.body.pipeThrough(new DecompressionStream('gzip'));
      const buffer = await new Response(dados).arrayBuffer();
      if (buffer.byteLength === LARGURA * ALTURA * 8) pixels = new Uint16Array(buffer);
    } catch {
      // Navegador sem descompressão ou arquivo indisponível: gerar localmente.
    }
  })();
}

/** Os contextos compartilham os pixels, mas cada um controla a vida de sua própria textura. */
export function ambiente3d(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (!pixels) {
    const sala = new RoomEnvironment();
    const gerador = new THREE.PMREMGenerator(renderer);
    try {
      return gerador.fromScene(sala, 0.04).texture;
    } finally {
      sala.dispose();
      gerador.dispose();
    }
  }
  const t = new THREE.DataTexture(pixels, LARGURA, ALTURA, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.CubeUVReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
