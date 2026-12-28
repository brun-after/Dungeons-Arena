// O modelo pronto do Herdeiro Carmesim (28/12/2026, D-260): a escultura é demorada e sai de tools/skins/herdeiro (`npm run
// herdeiro`); aqui só se lê. Há dois arquivos, o dos retratos (`cheia`) e o do jogo andando (`leve`), e cada um só é pedido
// quando a skin aparece. O formato é o de tools/skins/herdeiro/pacote.ts.

import * as THREE from 'three';
import cheia from '../../../assets/modelos/herdeiro-cheia.bin?url';
import leve from '../../../assets/modelos/herdeiro-leve.bin?url';

export interface PecaPronta { nome: string; material: string; tabela: string[]; geometria: THREE.BufferGeometry }
interface Entrada { nome: string; material: string; vertices: number; indices: number; tabela: string[]; pos: [number[], number[]]; uv: [number[], number[]] }

const CABECA = 4096;
const texto = (b: ArrayBuffer, de: number, tam: number): unknown => JSON.parse(new TextDecoder().decode(new Uint8Array(b, de, tam)));

/** As peças de um pacote já descomprimido. */
export function lerModelo(b: ArrayBuffer): PecaPronta[] {
  const partes = texto(b, 0, CABECA) as [string, number][], saida: PecaPronta[] = [];
  let em = CABECA;
  for (const [, tamanho] of partes) {
    const fim = em + tamanho, indice = new DataView(b).getUint32(em, true), entradas = texto(b, em + 4, indice) as Entrada[];
    let p = em + 4 + indice;
    const pedaco = <T>(Tipo: new (b: ArrayBuffer, de: number, n: number) => T, quantos: number, bytes: number): T => {
      const l = new Tipo(b, p, quantos);
      p += Math.ceil((quantos * bytes) / 4) * 4;
      return l;
    };
    for (const e of entradas) {
      const n = e.vertices, passos = pedaco(Int32Array, e.indices, 4), pos = pedaco(Uint16Array, n * 3, 2), uv = pedaco(Uint16Array, n * 2, 2), nor = pedaco(Uint8Array, n * 3, 1), cor = pedaco(Uint8Array, n * 3, 1);
      const sa = pedaco(Uint8Array, n, 1), sb = pedaco(Uint8Array, n, 1), sw = pedaco(Uint8Array, n, 1), solto = pedaco(Uint8Array, n, 1), g = new THREE.BufferGeometry();
      const soltar = (l: Uint16Array, [min, tam]: [number[], number[]], k: number) => { const f = new Float32Array(l.length); for (let i = 0; i < l.length; i++) f[i] = (min[i % k] ?? 0) + ((l[i] ?? 0) / 65535) * (tam[i % k] ?? 1); return new THREE.BufferAttribute(f, k); };
      const um = (l: Uint8Array, por: number, k = 1, menos = 0, eleva = 1) => { const f = new Float32Array(l.length); for (let i = 0; i < l.length; i++) { const v = ((l[i] ?? 0) - menos) / por; f[i] = eleva === 2 ? v * v : v; } return new THREE.BufferAttribute(f, k); };
      const idx = new Uint32Array(e.indices);
      let ultimo = 0;
      for (let i = 0; i < idx.length; i++) idx[i] = ultimo += passos[i] ?? 0;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.setAttribute('position', soltar(pos, e.pos, 3));
      g.setAttribute('uv', soltar(uv, e.uv, 2));
      g.setAttribute('normal', um(nor, 127, 3, 128));
      g.setAttribute('color', um(cor, 255, 3, 0, 2));
      g.setAttribute('sa', um(sa, 1));
      g.setAttribute('sb', um(sb, 1));
      g.setAttribute('sw', um(sw, 255));
      g.setAttribute('solto', um(solto, 200));
      saida.push({ nome: e.nome, material: e.material, tabela: e.tabela, geometria: g });
    }
    em = fim;
  }
  return saida;
}

const prontos: Partial<Record<'cheia' | 'leve', PecaPronta[]>> = {}, cargas: Partial<Record<'cheia' | 'leve', Promise<void> | undefined>> = {};
/** Traz o arquivo antes da montagem (Classe.preparar): a veste sai de uma vez, sem esperar a rede. */
export function carregarHerdeiro(jogo: boolean): Promise<void> {
  const qual = jogo ? 'leve' : 'cheia', url = jogo ? leve : cheia;
  return cargas[qual] ??= (async () => {
    try {
      const r = await fetch(url);
      if (!r.ok || !r.body) throw new Error('o modelo do Herdeiro não veio');
      prontos[qual] = lerModelo(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    } catch (e) {
      // a rede pode voltar: o próximo pedido tenta de novo
      cargas[qual] = undefined;
      throw e;
    }
  })();
}
export const pecasDoHerdeiro = (jogo: boolean): readonly PecaPronta[] | undefined => prontos[jogo ? 'leve' : 'cheia'];
