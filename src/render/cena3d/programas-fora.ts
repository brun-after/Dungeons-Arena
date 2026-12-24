// Os programas de vídeo compilados fora do quadro (24/12/2026, D-240). No Windows (ANGLE com o D3D11), desenhar com um
// programa que ainda compila para a página até ele acabar: quem estava perto travava segundos na primeira vez em que um
// Mago era tomado pelo elemento, ou em que alguém chegava com roupas e mortos nunca vistos. Aqui a compilação só é
// pedida (o driver compila em paralelo) e, a cada quadro, se pergunta quem já terminou; quem não terminou não é
// desenhado. Sem a extensão que responde a pergunta, o three diz que tudo está pronto e a compilação volta ao desenho.
//   - Estreias: o que já pode ser desenhado, e a fila do primeiro desenho de cada programa;
//   - ProgramasDoAtor: os programas da roupa de um ator, pedidos quando ela muda;
//   - Passada: um material desenhado por cima do ator (a tinta, o piscar, o contorno, a transformação do Mago).

import * as THREE from 'three';

export type Renderizador = Pick<THREE.WebGLRenderer, 'compile' | 'properties'>;
/** Pede os programas de tudo o que está em `raiz`, com as luzes da cena (não espera). */
export type Compilar = (raiz: THREE.Object3D) => void;

interface Programa {
  id: number;
  isReady: () => boolean;
}

const daMalha = (m: THREE.Mesh): readonly THREE.Material[] => (Array.isArray(m.material) ? m.material : [m.material]);

export interface Estreia {
  raiz: THREE.Object3D;
  malha: THREE.Mesh;
  material: THREE.Material;
}

/**
 * Mesmo com o programa pronto, o ANGLE refaz a parte dos vértices no primeiro desenho com cada formato de geometria
 * (70 a 100 ms no fio da placa). Várias peças novas no mesmo quadro somavam meio segundo: aqui cada uma espera a vez, e
 * quem desenha (vivos3d.ts) tira uma da fila por quadro, num recorte de um pixel.
 */
export class Estreias {
  private readonly feitas = new Set<string>();
  private readonly fila = new Map<string, Estreia>();
  private readonly formatos = new WeakMap<THREE.BufferGeometry, string>();
  /** No carregamento, sem jogo para travar, o primeiro desenho é na hora. */
  imediatas = false;

  constructor(private readonly renderer: Renderizador) {}

  /** O material já tem programa, e todas as versões dele (com esqueleto, sem, cada lado) terminaram de compilar? */
  compilado(m: THREE.Material): boolean {
    const programas = this.programasDe(m);
    if (!programas?.size) return false;
    for (const p of programas.values()) if (!p.isReady()) return false;
    return true;
  }

  /** A malha pode ser desenhada agora sem parar a página? Se só falta a estreia, entra na fila. */
  pronta(raiz: THREE.Object3D, malha: THREE.Mesh): boolean {
    let pronta = true;
    for (const material of daMalha(malha)) {
      if (!this.compilado(material)) return false;
      const chave = this.chave(malha, material);
      if (this.feitas.has(chave)) continue;
      if (this.imediatas) this.feitas.add(chave);
      else {
        pronta = false;
        // Quem a roupa esconde não vai ser desenhado: não toma a vez de ninguém.
        if (malha.visible && !this.fila.has(chave)) this.fila.set(chave, { raiz, malha, material });
      }
    }
    return pronta;
  }

  /** A próxima da fila (já dada como feita), ou null. Quem saiu da cena perde a vez, e outro ator pede de novo. */
  proxima(): Estreia | null {
    for (const [chave, e] of this.fila) {
      this.fila.delete(chave);
      if (!e.raiz.parent) continue;
      this.feitas.add(chave);
      return e;
    }
    return null;
  }

  private programasDe(m: THREE.Material): Map<string, Programa> | undefined {
    return (this.renderer.properties.get(m) as { programs?: Map<string, Programa> }).programs;
  }

  private chave(malha: THREE.Mesh, m: THREE.Material): string {
    let chave = this.formatos.get(malha.geometry);
    if (chave === undefined) {
      chave = Object.entries(malha.geometry.attributes)
        .map(([nome, a]) => `${nome}${a.array.constructor.name}${String(a.itemSize)}${a.normalized ? 'n' : ''}`).sort().join(' ');
      this.formatos.set(malha.geometry, chave);
    }
    for (const p of this.programasDe(m)?.values() ?? []) chave += `|${String(p.id)}`;
    return chave;
  }
}

/**
 * A versão do material, que muda quando ele precisa de outro programa (a estampa da capa que chegou). O three soma na
 * versão a cada desenho dos transparentes de dois lados: a desses não diz nada.
 */
const versaoDe = (m: THREE.Material): number => (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass ? -1 : m.version);

/** O que falta preparar na roupa de um ator. */
export class ProgramasDoAtor {
  /** Todas as malhas do ator, também as escondidas pela roupa. */
  malhas: readonly THREE.Mesh[] = [];
  /** As que ainda não podem ser desenhadas sem parar a página. */
  faltam: readonly THREE.Mesh[] = [];
  private partes: string | null = null;
  private extras = 0;
  /** O material e a versão dele, em sequência, de cada malha. */
  private readonly vistos: (string | number)[] = [];

  constructor(private readonly estreias: Estreias, private readonly compilar: Compilar) {}

  /** Alguma peça que apareceria neste quadro ainda não pode? */
  get incompleto(): boolean {
    return this.faltam.some((m) => m.visible);
  }

  /** Refaz a lista das malhas quando a roupa (`partes`) ou o que ela não conta (`extras`) muda. */
  listar(raiz: THREE.Object3D, partes: string, extras = 0): void {
    if (this.partes === partes && this.extras === extras) return;
    this.partes = partes;
    this.extras = extras;
    const malhas: THREE.Mesh[] = [];
    raiz.traverse((o) => { if (o instanceof THREE.Mesh) malhas.push(o as THREE.Mesh); });
    this.malhas = malhas;
  }

  /** Uma vez por quadro, com o ator já vestido: pede os programas novos e atualiza `faltam`. */
  conferir(raiz: THREE.Object3D, partes: string, extras = 0): void {
    this.listar(raiz, partes, extras);
    if (this.mudou()) {
      this.compilar(raiz);
      this.faltam = this.malhas;
    }
    if (this.faltam.length > 0) this.faltam = this.faltam.filter((m) => !this.estreias.pronta(raiz, m));
  }

  private mudou(): boolean {
    let i = 0;
    let mudou = false;
    for (const malha of this.malhas) {
      for (const m of daMalha(malha)) {
        const versao = versaoDe(m);
        if (this.vistos[i] !== m.uuid || this.vistos[i + 1] !== versao) {
          this.vistos[i] = m.uuid;
          this.vistos[i + 1] = versao;
          mudou = true;
        }
        i += 2;
      }
    }
    if (this.vistos.length !== i) {
      this.vistos.length = i;
      mudou = true;
    }
    return mudou;
  }
}

/** O que, na malha, muda o programa de um material simples. */
function variante(m: THREE.Mesh): number {
  const lote = m instanceof THREE.InstancedMesh ? m : null;
  const { attributes, morphAttributes } = m.geometry;
  return (m instanceof THREE.SkinnedMesh ? 1 : 0) + (lote ? 2 : 0) + (lote?.instanceColor ? 4 : 0) + (attributes.normal ? 8 : 0)
    + (morphAttributes.position ? 16 : 0) + (morphAttributes.normal ? 32 : 0) + (morphAttributes.color ? 64 : 0);
}

/**
 * Um material desenhado por cima do ator, no lugar dos dele. O `overrideMaterial` da cena usava um material só para as
 * malhas com esqueleto e as rígidas, e o three trocava o programa dele a cada malha; aqui cada tipo de malha leva a sua
 * cópia, com as mesmas cores e uniformes, e uma cópia nunca mais troca de programa.
 */
export class Passada<M extends THREE.Material = THREE.Material> {
  private readonly copias = new Map<number, M>();
  private readonly originais: (readonly [THREE.Mesh, THREE.Material | THREE.Material[]])[] = [];

  constructor(private readonly estreias: Estreias, private readonly compilar: Compilar, readonly material: M) {}

  /** Os programas da passada para estas malhas já compilaram? Os que faltam são pedidos, sem esperar. */
  compilada(raiz: THREE.Object3D, malhas: readonly THREE.Mesh[]): boolean {
    let nova = false;
    for (const malha of malhas) {
      const chave = variante(malha);
      if (this.copias.has(chave)) continue;
      this.copias.set(chave, this.copiar());
      nova = true;
    }
    if (nova) {
      this.trocar(malhas);
      this.compilar(raiz);
      this.despir();
    }
    for (const c of this.copias.values()) if (!this.estreias.compilado(c)) return false;
    return true;
  }

  /**
   * Põe a passada nas malhas de `raiz`. Devolve false (e deixa tudo como estava) enquanto alguma delas não puder ser
   * desenhada sem parar a página: o desenho por cima espera, o corpo continua aparecendo. Depois do desenho, `despir`.
   */
  vestir(raiz: THREE.Object3D, malhas: readonly THREE.Mesh[]): boolean {
    if (!this.compilada(raiz, malhas)) return false;
    this.trocar(malhas);
    let pronta = true;
    for (const m of malhas) if (m.visible && !this.estreias.pronta(raiz, m)) pronta = false;
    if (!pronta) this.despir();
    return pronta;
  }

  despir(): void {
    for (const [malha, material] of this.originais) malha.material = material;
    this.originais.length = 0;
  }

  private trocar(malhas: readonly THREE.Mesh[]): void {
    for (const malha of malhas) {
      const copia = this.copias.get(variante(malha));
      if (!copia) continue;
      copia.opacity = this.material.opacity;
      const original = malha.material as THREE.Material | THREE.Material[];
      const daVez = (m: THREE.Material): THREE.Material => (m.visible ? copia : m);
      this.originais.push([malha, original]);
      malha.material = Array.isArray(original) ? original.map(daVez) : daVez(original);
    }
  }

  /** As cópias dividem a cor e os uniformes com o original: quem os muda não precisa saber delas. */
  private copiar(): M {
    const c = this.material.clone();
    if (c instanceof THREE.ShaderMaterial && this.material instanceof THREE.ShaderMaterial) c.uniforms = this.material.uniforms;
    if (c instanceof THREE.MeshBasicMaterial && this.material instanceof THREE.MeshBasicMaterial) c.color = this.material.color;
    return c;
  }

  destruir(): void {
    for (const c of this.copias.values()) c.dispose();
    this.copias.clear();
    this.material.dispose();
  }
}

/** Uma malha com esqueleto e uma rígida, fora da cena: bastam para pedir as passadas antes de haver um ator. */
export function amostraDeMalhas(): THREE.Group {
  const grupo = new THREE.Group();
  const rigida = new THREE.PlaneGeometry();
  const pele = rigida.clone();
  pele.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(16), 4));
  pele.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const corpo = new THREE.SkinnedMesh(pele);
  const osso = new THREE.Bone();
  corpo.add(osso);
  corpo.bind(new THREE.Skeleton([osso]));
  grupo.add(corpo, new THREE.Mesh(rigida));
  return grupo;
}
