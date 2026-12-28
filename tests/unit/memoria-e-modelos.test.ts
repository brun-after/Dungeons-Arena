// 28/12/2026 (D-258): o que divide e o que larga memória não pode mudar o que se vê.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import type { GLTFParser } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import type { EstadoJogo, ObjetoNoMundo } from '../../src/core/estado';
import { fogueirasDe } from '../../src/entities/luzes-do-lugar';
import { AtlasParados } from '../../src/render/atlas-parados';
import { clipesPedidos, escolherClipes } from '../../src/render/vivos/clipes-comuns';
import { dividirImagens, marcaDaImagem } from '../../src/render/vivos/imagens-divididas';

function guarda(limite: number) {
  const fechados: string[] = [];
  let soltar: (() => void) | null = null;
  const espera = { ligada: false };
  const carregar = vi.fn((url: string) => Promise.resolve({ url }));
  const g = new AtlasParados<{ url: string }>({
    carregar, mb: () => 40,
    fechar: (url) => {
      fechados.push(url);
      return espera.ligada ? new Promise<void>((r) => { soltar = r; }) : Promise.resolve();
    },
  }, limite);
  return { g, fechados, carregar, espera, acabar: () => soltar?.() };
}

describe('os atlas parados', () => {
  it('ficam prontos para voltar até o limite, e sai primeiro o largado há mais tempo', async () => {
    const { g, fechados } = guarda(100);
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((u) => g.pegar(u)));
    for (const x of [a, b]) if (x) g.largar(x.url, x);
    expect(fechados).toEqual([]);
    if (c) g.largar('c', c);
    expect(fechados).toEqual(['a']);
    expect(g.mbParados()).toBe(80);
  });

  it('o que outra cena ainda usa não é fechado', async () => {
    const { g, fechados } = guarda(0);
    const a = await g.pegar('a');
    await g.pegar('a');
    g.largar('a', a);
    expect(fechados).toEqual([]);
    g.largar('a', a);
    expect(fechados).toEqual(['a']);
  });

  it('pedido no meio do fechamento, espera acabar para carregar de novo', async () => {
    const { g, carregar, espera, acabar } = guarda(0);
    espera.ligada = true;
    g.largar('a', await g.pegar('a'));
    const volta = g.pegar('a');
    await new Promise((r) => { setTimeout(r, 5); });
    expect(carregar).toHaveBeenCalledTimes(1);
    acabar();
    await volta;
    expect(carregar).toHaveBeenCalledTimes(2);
  });

  it('a falha ao carregar não deixa dono para trás', async () => {
    const { g, carregar, fechados } = guarda(0);
    carregar.mockRejectedValueOnce(new Error('sem rede'));
    await expect(g.pegar('a')).rejects.toThrow('sem rede');
    g.largar('a', await g.pegar('a'));
    expect(fechados).toEqual(['a']);
  });
});

interface Glb { asset: { extras?: { clipes?: string[] } }; nodes: { name?: string }[]; animations?: { name: string; channels: { target: { node: number } }[] }[] }
const ASSETS = join(import.meta.dirname, '..', '..', 'src', 'assets');
const jsonDoGlb = (arquivo: string): Glb => {
  const b = readFileSync(arquivo);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Glb;
};

describe('os clipes comuns', () => {
  const comuns = jsonDoGlb(join(ASSETS, 'animacoes', 'clipes-comuns.glb'));
  const nomes = new Set(comuns.animations?.map((a) => a.name));
  const modelos = readdirSync(join(ASSETS, 'modelos')).filter((n) => n.endsWith('.glb'));

  it.each(modelos)('%s não traz animação própria, e todo clipe e todo osso que ele pede existem', (arquivo) => {
    const j = jsonDoGlb(join(ASSETS, 'modelos', arquivo));
    // Falhou? O modelo foi exportado de novo: rode `node tools/sprites/clipes-comuns.mjs`.
    expect(j.animations).toBeUndefined();
    const pedidos = clipesPedidos(j) ?? [];
    expect(pedidos.length).toBeGreaterThan(0);
    expect(pedidos.filter((n) => !nomes.has(n))).toEqual([]);
    const ossos = new Set(j.nodes.map((n) => n.name));
    const movidos = new Set(comuns.animations?.flatMap((a) => a.channels.map((c) => comuns.nodes[c.target.node]?.name)));
    expect([...movidos].filter((n) => !ossos.has(n))).toEqual([]);
  });

  it('saem na ordem do modelo, e um nome que falta é erro', () => {
    const mapa = new Map(['A', 'B'].map((n) => [n, new THREE.AnimationClip(n, 1, [])]));
    expect(escolherClipes(['B', 'A'], mapa).map((c) => c.name)).toEqual(['B', 'A']);
    expect(() => escolherClipes(['C'], mapa)).toThrow('C');
    expect(clipesPedidos({ asset: {} })).toBeNull();
  });
});

describe('as imagens divididas', () => {
  const bytes = (...n: number[]) => new Uint8Array(n).buffer;

  it('a marca muda com qualquer byte, a ordem e o tamanho', () => {
    const marcas = [bytes(1, 2, 3), bytes(1, 2, 4), bytes(3, 2, 1), bytes(1, 2, 3, 0)].map(marcaDaImagem);
    expect(new Set(marcas).size).toBe(4);
    expect(marcaDaImagem(bytes(1, 2, 3))).toBe(marcas[0]);
  });

  it('dois modelos com a mesma imagem a leem uma vez, cada um com a sua textura', async () => {
    const imagens = new Map<string, Promise<THREE.Texture>>();
    const ler = vi.fn(() => Promise.resolve(new THREE.Texture()));
    const abrir = (dados: ArrayBuffer) => {
      const parser = { json: { images: [{ bufferView: 0, mimeType: 'image/webp' }] }, getDependency: () => Promise.resolve(dados), loadImageSource: ler } as unknown as GLTFParser;
      dividirImagens(imagens)(parser);
      return parser.loadImageSource(0, new THREE.Loader());
    };
    const [a, b, outra] = await Promise.all([abrir(bytes(1, 2)), abrir(bytes(1, 2)), abrir(bytes(9, 9))]);
    expect(ler).toHaveBeenCalledTimes(2);
    expect(a).not.toBe(b);
    expect(a.source).toBe(b.source);
    expect(outra.source).not.toBe(a.source);
  });
});

it('entre centenas de postes, só as fogueiras entram na lista, e a magia acesa no meio do tique já vale', () => {
  const fogo = (id: string, tipo: string) => ({ objetoId: id, tipo, x: 0, y: 0 }) as unknown as ObjetoNoMundo;
  const fogueira = fogo('b', 'fogueira');
  const estado = { tick: 1, objetos: [fogo('a', 'poste_tocha'), fogueira, fogo('c', 'loja')], entidades: [] } as unknown as EstadoJogo;
  expect(fogueirasDe(estado)).toEqual([fogueira]);
  fogueira.magiaFogueira = 'revelar';
  expect(fogueirasDe(estado)[0]?.magiaFogueira).toBe('revelar');
});
