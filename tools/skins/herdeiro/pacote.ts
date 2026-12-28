// O formato do modelo pronto (28/12/2026, D-260): o par de src/render/vivos/herdeiro/modelo.ts, que o lê. Cada peça leva as contas
// apertadas: a posição e a pintura em 16 bits dentro da caixa dela, a normal e a cor em 8, os ossos pelo número na tabela.

import type * as THREE from 'three';

export interface PecaCrua { nome: string; material: string; malha: THREE.Mesh }

function em16(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number): { dados: Uint16Array; min: number[]; tam: number[] } {
  const min = Array.from({ length: k }, () => Infinity), max = Array.from({ length: k }, () => -Infinity), n = a.count, dados = new Uint16Array(n * k);
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) { const v = a.getComponent(i, c); min[c] = Math.min(min[c] ?? v, v); max[c] = Math.max(max[c] ?? v, v); }
  const tam = max.map((m, c) => m - (min[c] ?? 0) || 1);
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) dados[i * k + c] = Math.round(((a.getComponent(i, c) - (min[c] ?? 0)) / (tam[c] ?? 1)) * 65535);
  return { dados, min, tam };
}
const em8 = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number, f: (v: number) => number): Uint8Array => {
  const d = new Uint8Array(a.count * k);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) d[i * k + c] = Math.max(0, Math.min(255, Math.round(f(a.getComponent(i, c)))));
  return d;
};

export function empacotar(pecas: readonly PecaCrua[]): Uint8Array {
  const partes: Uint8Array[] = [], indice: unknown[] = [];
  for (const { nome, material, malha } of pecas) {
    const g = malha.geometry as THREE.BufferGeometry, at = (n: string) => g.getAttribute(n), pos = em16(at('position'), 3), uv = em16(at('uv'), 2), n = at('position').count;
    const idx = Uint32Array.from(g.index?.array ?? Array.from({ length: n }, (_, i) => i));
    // cada índice pela diferença do anterior: o gzip aperta bem mais
    const passos = new Int32Array(idx.length);
    idx.forEach((v, i) => { passos[i] = v - (idx[i - 1] ?? 0); });
    const bytes = (a: ArrayBufferView) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const lista = [bytes(passos), bytes(pos.dados), bytes(uv.dados), em8(at('normal'), 3, (v) => v * 127 + 128), em8(at('color'), 3, (v) => Math.sqrt(Math.max(0, v)) * 255), em8(at('sa'), 1, (v) => v), em8(at('sb'), 1, (v) => v), em8(at('sw'), 1, (v) => v * 255), em8(at('solto'), 1, (v) => v * 200)];
    indice.push({ nome, material, vertices: n, indices: idx.length, tabela: malha.userData.tabela, pos: [pos.min, pos.tam], uv: [uv.min, uv.tam] });
    for (const p of lista) { const cheio = new Uint8Array(Math.ceil(p.length / 4) * 4); cheio.set(p); partes.push(cheio); }
  }
  const texto = new TextEncoder().encode(JSON.stringify(indice)), cabeca = new Uint8Array(4 + Math.ceil(texto.length / 4) * 4).fill(32);
  new DataView(cabeca.buffer).setUint32(0, cabeca.length - 4, true);
  cabeca.set(texto, 4);
  const total = new Uint8Array(cabeca.length + partes.reduce((s, p) => s + p.length, 0));
  let em = cabeca.length;
  total.set(cabeca);
  for (const p of partes) { total.set(p, em); em += p.length; }
  return total;
}
