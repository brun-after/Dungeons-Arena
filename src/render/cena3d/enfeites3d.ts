// Os enfeites em pé do tema na cena 3D (10/12/2026, D-221): os pilares e os enfeites que têm modelo pré-renderizado
// (o barril, o caixote, o vaso, a estante, a coluna; src/assets/objetos, render/objetos-3d.ts) ficam de pé aqui, como
// placas com a mesma imagem, no z-buffer com quem anda. Os enfeites de parede e os só pintados (render/pintura.ts)
// continuam na cena 2D, por cima (render/decoracao-iso.ts pula os que vêm para cá).

import * as THREE from 'three';
import CATALOGO from '../../assets/objetos/catalogo.json';
import { ehDecoracaoDeParede } from '../../world/decoracao';
import type { Fase } from '../../world/fase';
import type { Tema } from '../../world/temas';
import { itensEmPe } from '../decoracao-iso';
import { ehObjeto3d } from '../objetos-3d';

const URLS = import.meta.glob<string>('../../assets/objetos/*.webp', { eager: true, query: '?url', import: 'default' });
/** As imagens são renderizadas a 96 px por célula. */
const PX_POR_UNIDADE = 96;

export interface Enfeites3d {
  destruir: () => void;
}

export function criarEnfeites3d(pai: THREE.Object3D, fase: Fase, tema: Tema | null, pular: ReadonlySet<string>, altura: (x: number, y: number) => number): Enfeites3d | null {
  const pilar = tema?.pilar ?? 'coluna';
  const pontos: { nome: string; x: number; y: number }[] = [];
  for (const itens of itensEmPe(fase, tema, pular).values()) {
    for (const it of itens) {
      if (it.tipo === 'pilar') {
        if (ehObjeto3d(pilar)) pontos.push({ nome: pilar, x: it.x, y: it.y });
      } else if (!ehDecoracaoDeParede(it.d.tipo) && ehObjeto3d(it.d.tipo)) pontos.push({ nome: it.d.tipo, x: it.d.x, y: it.d.y });
    }
  }
  if (pontos.length === 0) return null;
  const grupo = new THREE.Group();
  grupo.name = 'enfeites-3d';
  pai.add(grupo);
  const carregador = new THREE.TextureLoader();
  const materiais = new Map<string, THREE.SpriteMaterial>();
  for (const p of pontos) {
    if (!ehObjeto3d(p.nome)) continue;
    let mat = materiais.get(p.nome);
    if (!mat) {
      const url = Object.entries(URLS).find(([c]) => c.endsWith(`/${p.nome}.webp`))?.[1];
      if (!url) continue;
      const t = carregador.load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      mat = new THREE.SpriteMaterial({ map: t, alphaTest: 0.4 });
      materiais.set(p.nome, mat);
    }
    const c = CATALOGO[p.nome];
    const s = new THREE.Sprite(mat);
    s.center.set(c.ancoraX / c.largura, 1 - c.ancoraY / c.altura);
    s.scale.set(c.largura / PX_POR_UNIDADE, c.altura / PX_POR_UNIDADE, 1);
    s.position.set(p.x + 0.5, altura(p.x, p.y), p.y + 0.5);
    grupo.add(s);
  }
  return {
    destruir: () => {
      for (const m of materiais.values()) {
        m.map?.dispose();
        m.dispose();
      }
      pai.remove(grupo);
    },
  };
}
