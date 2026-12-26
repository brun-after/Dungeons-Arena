// Os programas de vídeo compilados fora do quadro (24/12/2026, D-240). No Windows (ANGLE com o D3D11), desenhar com um
// programa que ainda compila para a página até ele acabar: quem estava perto travava segundos na primeira vez em que um
// Mago era tomado pelo elemento, ou em que alguém chegava com roupas e mortos nunca vistos. Aqui a compilação só é
// pedida (a fila de todos, fila-de-programas.ts, D-244) e, a cada quadro, se pergunta quem já terminou; quem não terminou
// não é desenhado. Sem a extensão que responde a pergunta, o three diz que tudo está pronto e a compilação volta ao desenho.
//   - Estreias: o que já pode ser desenhado, e a fila do primeiro desenho de cada programa;
//   - ProgramasDoAtor: os programas da roupa de um ator, em pacotes, pedidos quando ela muda;
//   - Passada: um material desenhado por cima do ator (a tinta, o piscar, o contorno, a transformação do Mago).

import * as THREE from 'three';
import { daMalha, PACOTE, variante, versaoDe, type FilaDeProgramas, type Pacote, type Quem } from './fila-de-programas';

/** Quem está na cena (só ele é desenhado, e só ele estreia). */
export interface Presente extends Quem { readonly raiz: THREE.Object3D }

export interface Estreia {
  quem: Presente;
  malha: THREE.Mesh;
  material: THREE.Material;
  pacote: Pacote;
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

  constructor(readonly programas: FilaDeProgramas) {}

  /** A malha pode ser desenhada agora sem parar a página? O que falta (o programa ou a estreia) entra na fila. */
  pronta(quem: Presente, malha: THREE.Mesh, pacote: Pacote): boolean {
    let pronta = true;
    for (const material of daMalha(malha)) {
      if (!this.programas.pronto(malha, material)) {
        this.programas.pedir(quem, malha, material, pacote);
        // No carregamento o pedido é atendido na hora, e o que já compilou serve no mesmo instante.
        if (!this.programas.imediata || !this.programas.pronto(malha, material)) {
          pronta = false;
          continue;
        }
      }
      const chave = this.chave(malha, material);
      if (this.feitas.has(chave)) continue;
      if (this.imediatas) this.feitas.add(chave);
      else {
        pronta = false;
        // Quem a roupa esconde não vai ser desenhado: não toma a vez de ninguém.
        if (malha.visible && !this.fila.has(chave)) this.fila.set(chave, { quem, malha, material, pacote });
      }
    }
    return pronta;
  }

  /** A próxima da fila (já dada como feita), ou null. Quem saiu da cena perde a vez, e outro ator pede de novo. */
  proxima(): Estreia | null {
    let melhor: Estreia | null = null, daVez = '';
    for (const [chave, e] of this.fila) {
      if (!e.quem.raiz.parent) this.fila.delete(chave);
      else if (!melhor || e.pacote < melhor.pacote || (e.pacote === melhor.pacote && e.quem.distancia < melhor.quem.distancia)) [melhor, daVez] = [e, chave];
    }
    if (!melhor) return null;
    this.fila.delete(daVez);
    this.feitas.add(daVez);
    return melhor;
  }

  private chave(malha: THREE.Mesh, m: THREE.Material): string {
    let chave = this.formatos.get(malha.geometry);
    if (chave === undefined) {
      chave = Object.entries(malha.geometry.attributes)
        .map(([nome, a]) => `${nome}${a.array.constructor.name}${String(a.itemSize)}${a.normalized ? 'n' : ''}`).sort().join(' ');
      this.formatos.set(malha.geometry, chave);
    }
    for (const p of this.programas.programasDe(m)?.values() ?? []) chave += `|${String(p.id)}`;
    return chave;
  }
}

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

  constructor(
    private readonly estreias: Estreias,
    private readonly quem: Presente,
    /** Em que pacote (D-244) entra cada malha. */
    readonly pacoteDe: (m: THREE.Mesh) => Pacote = () => PACOTE.corpo,
  ) {}

  /** Alguma peça que apareceria neste quadro ainda não pode? */
  get incompleto(): boolean {
    return this.faltam.some((m) => m.visible);
  }

  /** Falta alguma peça à vista do primeiro pacote? Sem ele não há corpo, e quem chega espera como vulto (vultos3d.ts). */
  get semCorpo(): boolean {
    if (!this.incompleto) return false;
    const primeiro = Math.min(...this.malhas.filter((m) => m.visible).map(this.pacoteDe));
    return this.faltam.some((m) => m.visible && this.pacoteDe(m) === primeiro);
  }

  /** Refaz a lista das malhas quando a roupa (`partes`) ou o que ela não conta (`extras`) muda. */
  private listar(partes: string, extras: number): void {
    if (this.partes === partes && this.extras === extras) return;
    this.partes = partes;
    this.extras = extras;
    const malhas: THREE.Mesh[] = [];
    this.quem.raiz.traverse((o) => { if (o instanceof THREE.Mesh) malhas.push(o as THREE.Mesh); });
    this.malhas = malhas;
  }

  /**
   * Uma vez por quadro, com o ator já vestido: pede os programas novos e atualiza `faltam`. `cobertas`: o corpo que cada
   * peça da roupa esconde. Enquanto a peça não chega, ele continua à vista (ninguém fica com um buraco no peito).
   */
  conferir(partes: string, extras = 0, cobertas?: ReadonlyMap<THREE.Mesh, readonly THREE.Mesh[]>): void {
    this.listar(partes, extras);
    if (this.mudou()) this.faltam = this.malhas;
    this.revelar(cobertas);
    if (this.faltam.length === 0) return;
    this.faltam = this.faltam.filter((m) => {
      const pacote = this.pacoteDe(m);
      // O corpo que a roupa cobre não vai ser desenhado: não pede nada.
      return (!m.visible && pacote === PACOTE.corpo) || !this.estreias.pronta(this.quem, m, m.visible ? pacote : PACOTE.detalhe);
    });
    this.revelar(cobertas);
  }

  private revelar(cobertas?: ReadonlyMap<THREE.Mesh, readonly THREE.Mesh[]>): void {
    if (!cobertas) return;
    for (const [corpo, pecas] of cobertas) corpo.visible = pecas.some((p) => this.faltam.includes(p));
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

/**
 * Um material desenhado por cima do ator, no lugar dos dele. O `overrideMaterial` da cena usava um material só para as
 * malhas com esqueleto e as rígidas, e o three trocava o programa dele a cada malha; aqui cada tipo de malha leva a sua
 * cópia, com as mesmas cores e uniformes, e uma cópia nunca mais troca de programa.
 */
export class Passada<M extends THREE.Material = THREE.Material> {
  private readonly copias = new Map<number, M>();
  private readonly originais: (readonly [THREE.Mesh, THREE.Material | THREE.Material[]])[] = [];

  constructor(private readonly estreias: Estreias, readonly material: M) {}

  /** Os programas da passada para estas malhas já compilaram? Os que faltam são pedidos, sem esperar. */
  compilada(quem: Quem, malhas: readonly THREE.Mesh[]): boolean {
    let prontas = true;
    for (const malha of malhas) {
      const chave = variante(malha);
      let copia = this.copias.get(chave);
      if (!copia) this.copias.set(chave, copia = this.copiar());
      if (this.estreias.programas.pronto(malha, copia)) continue;
      this.estreias.programas.pedir(quem, malha, copia, PACOTE.detalhe);
      prontas = false;
    }
    return prontas;
  }

  /**
   * Põe a passada nas malhas de `quem`. Devolve false (e deixa tudo como estava) enquanto alguma delas não puder ser
   * desenhada sem parar a página: o desenho por cima espera, o corpo continua aparecendo. Depois do desenho, `despir`.
   */
  vestir(quem: Presente, malhas: readonly THREE.Mesh[]): boolean {
    if (!this.compilada(quem, malhas)) return false;
    this.trocar(malhas);
    let pronta = true;
    for (const m of malhas) if (m.visible && !this.estreias.pronta(quem, m, PACOTE.detalhe)) pronta = false;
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
      const original = malha.material;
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
