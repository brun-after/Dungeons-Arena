// Um desenho repetido em muitas cópias, com os dados de cada uma num bloco só de números (26/12/2026, D-254). Serve de dois
// jeitos: refeito a cada quadro (`juntar` e `terminar`) ou como roda (`gravar`), para o que nasce, vive no shader e some.

import * as THREE from 'three';

export class Lote {
  readonly malha: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly numeros: Float32Array;
  private readonly bloco: THREE.InstancedInterleavedBuffer;
  private readonly passo: number;
  private n = 0;
  /** Na roda: a próxima vaga, até onde já se escreveu e quando a última cópia acaba. */
  private vaga = 0;
  private cheio = 0;
  private acaba = -Infinity;

  constructor(cena: THREE.Object3D, nome: string, base: THREE.BufferGeometry, material: THREE.ShaderMaterial, campos: Readonly<Record<string, number>>,
    readonly limite: number, ordem: number) {
    this.passo = Object.values(campos).reduce((s, x) => s + x, 0);
    this.numeros = new Float32Array(this.passo * limite);
    this.bloco = new THREE.InstancedInterleavedBuffer(this.numeros, this.passo, 1);
    this.bloco.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(base.index);
    for (const [chave, a] of Object.entries(base.attributes)) g.setAttribute(chave, a as THREE.BufferAttribute);
    let inicio = 0;
    for (const [chave, tamanho] of Object.entries(campos)) {
      g.setAttribute(chave, new THREE.InterleavedBufferAttribute(this.bloco, tamanho, inicio));
      inicio += tamanho;
    }
    g.instanceCount = 0;
    this.malha = new THREE.Mesh(g, material);
    this.malha.name = nome;
    this.malha.frustumCulled = false;
    this.malha.renderOrder = ordem;
    // Fica na cena desde o começo: o carregamento compila o programa antes do primeiro golpe (D-240).
    cena.add(this.malha);
  }

  juntar(...v: number[]): void {
    if (this.n < this.limite) this.numeros.set(v, this.n++ * this.passo);
  }

  terminar(): void {
    this.mostrar(this.n);
    if (this.n) this.enviar(0, this.n);
    this.n = 0;
  }

  /** Guarda a próxima vaga da roda. */
  reservar(): number {
    const vaga = this.vaga;
    this.vaga = (vaga + 1) % this.limite;
    return vaga;
  }

  /** Grava uma cópia que vive até `fim` (segundos do relógio do shader); devolve a vaga dela, para regravar. */
  gravar(fim: number, v: readonly number[], vaga = this.reservar()): number {
    this.numeros.set(v, vaga * this.passo);
    this.enviar(vaga, 1);
    this.cheio = Math.max(this.cheio, vaga + 1);
    this.acaba = Math.max(this.acaba, fim);
    return vaga;
  }

  /** Por quadro, na roda: tudo que nasceu já acabou? Volta ao começo e não desenha nada. */
  rodar(agora: number): void {
    if (agora > this.acaba) this.cheio = this.vaga = 0;
    this.mostrar(this.cheio);
  }

  private mostrar(n: number): void {
    this.malha.geometry.instanceCount = n;
    this.malha.visible = n > 0;
  }

  private enviar(vaga: number, n: number): void {
    this.bloco.addUpdateRange(vaga * this.passo, n * this.passo);
    this.bloco.needsUpdate = true;
  }

  destruir(): void {
    this.malha.removeFromParent();
    this.malha.geometry.dispose();
    this.malha.material.dispose();
  }
}
