// O pano das roupas do Orango (26/12/2026, D-248): folhas de tecido com dobras e a barra rasgada, no lugar das tiras em
// forma de folha. Cada folha é uma função do lugar (u, de um lado ao outro; v, de cima para baixo); todas as de uma peça
// viram uma malha só, vista dos dois lados.

import * as THREE from 'three';
import { superficie } from '../escultura';

type Ponto = readonly [number, number, number];

export interface Folha {
  colunas: number;
  linhas: number;
  ponto: (u: number, v: number) => Ponto;
  cor: (u: number, v: number) => number;
  /** O quanto a barra sobe em cada coluna (fração do comprimento): o rasgado. */
  corte?: (u: number) => number;
  /** O sombreado das dobras: 0 (fundo) a 1 (crista). */
  dobra?: (u: number, v: number) => number;
}

/** Um número de 0 a 1 sempre igual para a mesma semente. */
export const acaso = (n: number): number => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
/** Um rasgado de `n` pontas, com a mais curta `forca` acima da barra. */
export const rasgo = (n: number, forca: number, semente: number) => (u: number): number => {
  const k = u * n, i = Math.floor(k), f = k - i;
  const a = acaso(i + semente), b = acaso(i + 1 + semente);
  return forca * (a + (b - a) * f) * (0.55 + 0.45 * Math.abs(2 * f - 1));
};

let material: THREE.MeshStandardMaterial | undefined;
/** O tecido: as fibras da pele do jogo, dos dois lados. Um material (e um programa) para todas as roupas. */
export function tecidoDoOrango(): THREE.MeshStandardMaterial {
  if (!material) {
    material = superficie.clone();
    material.name = 'orango:tecido';
    material.side = THREE.DoubleSide;
    material.roughness = 0.96;
  }
  return material;
}

export class Tecido {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly cores: number[] = [];
  private readonly indices: number[] = [];
  private readonly tinta = new THREE.Color();

  folha({ colunas, linhas, ponto, cor, corte, dobra }: Folha): void {
    const inicio = this.pos.length / 3;
    for (let i = 0; i <= linhas; i++) for (let j = 0; j <= colunas; j++) {
      const u = j / colunas, v = (i / linhas) * (1 - (corte?.(u) ?? 0));
      this.pos.push(...ponto(u, v));
      this.uv.push(u * 0.9, v);
      const luz = 0.62 + 0.42 * (dobra?.(u, v) ?? 0.7) + (acaso(i * 31 + j) - 0.5) * 0.12;
      this.tinta.set(cor(u, v)).multiplyScalar(luz);
      this.cores.push(this.tinta.r, this.tinta.g, this.tinta.b);
      if (i < linhas && j < colunas) {
        const q = inicio + i * (colunas + 1) + j;
        this.indices.push(q, q + colunas + 1, q + 1, q + 1, q + colunas + 1, q + colunas + 2);
      }
    }
  }

  montar(pai: THREE.Object3D): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.cores, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, tecidoDoOrango());
    pai.add(m);
    return m;
  }
}
