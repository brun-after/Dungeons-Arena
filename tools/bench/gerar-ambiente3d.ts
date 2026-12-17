// npx tsx tools/bench/gerar-ambiente3d.ts (com Chrome). Mesmo reflexo da sala do jogo,
// guardado como RGBA16F linear, sem conversão de cor nem perda de precisão.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import * as THREE from 'three';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const sala = new RoomEnvironment();
    const gerador = new THREE.PMREMGenerator(renderer);
    const alvo = gerador.fromScene(sala, 0.04);
    const { width, height, texture } = alvo;
    if (width !== 768 || height !== 1024 || texture.type !== THREE.HalfFloatType) throw new Error('Formato inesperado');
    const pixels = new Uint16Array(4 * width * height);
    renderer.readRenderTargetPixels(alvo, 0, 0, width, height, pixels);
    if (!pixels.some(x => x > 0)) throw new Error('Reflexo vazio');
    const bytes = new Uint8Array(pixels.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i+32768));
    globalThis.resultado = btoa(s);
    alvo.dispose();
    gerador.dispose();
    sala.dispose();
    renderer.dispose();
  ` },
  bundle: true, write: false, format: 'iife',
});
const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error(e.message); });
  const script = outputFiles[0];
  if (!script) throw new Error('Falha ao preparar o gerador');
  await page.addScriptTag({ content: script.text });
  const bytes = Buffer.from(await page.evaluate(() => (globalThis as unknown as { resultado: string }).resultado), 'base64');
  const dados = gzipSync(bytes, { level: 9 });
  console.log('PMREM (bytes)', bytes.length, 'gzip', dados.length);
  writeFileSync('src/render/cena3d/ambiente-pmrem.bin', dados);
} finally {
  await browser.close();
}
