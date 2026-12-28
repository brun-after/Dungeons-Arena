// A fila única dos programas de vídeo (24/12/2026, D-244). A D-240 tirou a compilação do quadro, mas pedia de uma vez tudo
// o que a pessoa vestia: o driver compilava em todas as threads, e a página ficava sem processador para desenhar. Aqui
// poucos programas compilam ao mesmo tempo, e o seguinte só é pedido quando um deles acaba. Todos dividem a mesma fila:
// três pessoas que chegam juntas não são três filas. A ordem é a dos pacotes (primeiro o corpo de todos, depois a roupa,
// por último os detalhes) e, dentro do pacote, quem está mais perto do jogador. Um pacote só começa quando o anterior
// acabou, e nada é pedido no meio de um travamento (ritmo-do-quadro.ts).

import * as THREE from 'three';
import { RitmoDoQuadro } from './ritmo-do-quadro';
import { PERFIS_PREPARO } from './preparo-adaptativo';

export type Renderizador = Pick<THREE.WebGLRenderer, 'compile' | 'properties'>;

/** A ordem em que as partes de quem chega são preparadas (e aparecem). */
export const PACOTE = { corpo: 0, roupa: 1, detalhe: 2 } as const;
export type Pacote = (typeof PACOTE)[keyof typeof PACOTE];

/** Quem espera. Sai da fila quando `raiz` deixa a cena; sem raiz (o modelo de referência), espera sempre. */
export interface Quem {
  readonly raiz: THREE.Object3D | null;
  /** Células até o jogador (vivos3d.ts a refaz a cada quadro). */
  distancia: number;
}

interface Programa {
  id: number;
  isReady: () => boolean;
  usedTimes?: number;
}

interface Pedido {
  quem: Quem;
  malha: THREE.Mesh;
  material: THREE.Material;
  pacote: Pacote;
}

export const daMalha = (m: THREE.Mesh): readonly THREE.Material[] => (Array.isArray(m.material) ? m.material : [m.material]);

/** O que, na malha, muda o programa de um material. */
export function variante(m: THREE.Mesh): number {
  const lote = m instanceof THREE.InstancedMesh ? m : null;
  const { attributes, morphAttributes } = m.geometry;
  return (m instanceof THREE.SkinnedMesh ? 1 : 0) + (lote ? 2 : 0) + (lote?.instanceColor ? 4 : 0) + (attributes.normal ? 8 : 0)
    + (morphAttributes.position ? 16 : 0) + (morphAttributes.normal ? 32 : 0) + (morphAttributes.color ? 64 : 0)
    + (attributes.color?.itemSize === 4 ? 128 : 0) + (attributes.tangent ? 256 : 0);
}

/**
 * A versão do material, que muda quando ele precisa de outro programa (a estampa da capa que chegou). O three soma na
 * versão a cada desenho dos transparentes de dois lados: a desses não diz nada.
 */
export const versaoDe = (m: THREE.Material): number => (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass ? -1 : m.version);

/** Só os materiais pedidos entram no compile, sem reparentear as malhas nem incluir as vizinhas. */
class Avulsa extends THREE.Object3D {
  pedidos: readonly Pedido[] = [];
  override traverse(fazer: (o: THREE.Object3D) => void): void {
    for (const { malha, material } of this.pedidos) {
      const era = malha.material;
      malha.material = material;
      try { fazer(malha); }
      finally { malha.material = era; }
    }
  }
  override traverseVisible(): void { /* ela não traz luzes */ }
}

const passaNaFrente = (a: Pedido, b: Pedido): boolean => a.pacote < b.pacote || (a.pacote === b.pacote && a.quem.distancia < b.quem.distancia);

export class FilaDeProgramas {
  preparo = PERFIS_PREPARO.alto;
  private ultimoQuadroMs: number | undefined;
  private readonly pedidos = new Map<string, Pedido>();
  private readonly compilando = new Map<Programa, Pacote>();
  /** A versão do material já pedida para cada tipo de malha. */
  private readonly pedidas = new WeakMap<THREE.Material, Map<number, number>>();
  private readonly guardados = new Set<number>();
  private readonly avulsa = new Avulsa();
  private aquecendo: { pronto: () => boolean; fim: () => void }[] = [];
  private calmaria: (() => void)[] = [];
  private vigia: ReturnType<typeof setTimeout> | null = null;
  /** Quando a fila andou pela última vez. */
  private andouMs = 0;
  private calmouMs = 0;
  private encerrada = false;
  /** No carregamento, sem jogo para travar, tudo é pedido na hora. O primeiro quadro do jogo a desliga. */
  imediata = true;

  constructor(
    private readonly renderer: Renderizador,
    private readonly camera: THREE.Camera,
    private readonly cena: THREE.Scene,
    readonly ritmo = new RitmoDoQuadro(),
    private readonly simultaneos?: number,
  ) {}

  programasDe(m: THREE.Material): Map<string, Programa> | undefined {
    return (this.renderer.properties.get(m) as { programs?: Map<string, Programa> }).programs;
  }

  /** O material já foi pedido para esta malha, e todas as versões dele (cada lado) terminaram de compilar? */
  pronto(malha: THREE.Mesh, m: THREE.Material): boolean {
    if (this.pedidas.get(m)?.get(variante(malha)) !== versaoDe(m)) return false;
    const programas = this.programasDe(m);
    if (!programas?.size) return false;
    for (const p of programas.values()) if (!p.isReady()) return false;
    return true;
  }

  /** Põe na fila, sem esperar. Pode ser chamado a cada quadro: quem já está nela só melhora de lugar. */
  pedir(quem: Quem, malha: THREE.Mesh, material: THREE.Material, pacote: Pacote): void {
    const tipo = variante(malha);
    const jaPedida = this.pedidas.get(material)?.get(tipo);
    if (jaPedida === versaoDe(material)) return; // compilando
    const novo = { quem, malha, material, pacote };
    if (this.imediata) {
      this.compilar([novo]);
      return;
    }
    const chave = `${material.uuid}|${String(tipo)}`;
    const antes = this.pedidos.get(chave);
    if (!antes || this.saiu(antes) || passaNaFrente(novo, antes)) this.pedidos.set(chave, novo);
  }

  /** Quando tudo o que `malhas` usa estiver compilado (o modelo de referência, antes do primeiro ator). */
  aquecer(quem: Quem, malhas: readonly THREE.Mesh[], pacote: Pacote = PACOTE.corpo): Promise<void> {
    if (this.encerrada) return Promise.resolve();
    // Antes do primeiro quadro, o Three pode reunir as luzes da cena uma vez por modelo.
    // Durante a partida vale o orçamento normal da fila, mesmo para modelos inteiros.
    if (this.imediata) {
      const lote = new Map<string, Pedido>();
      for (const malha of malhas) {
        const tipo = variante(malha);
        for (const material of daMalha(malha)) {
          if (this.pedidas.get(material)?.get(tipo) === versaoDe(material)) continue;
          const chave = `${material.uuid}|${String(tipo)}`;
          if (!lote.has(chave)) lote.set(chave, { quem, malha, material, pacote });
        }
      }
      if (lote.size) this.compilar([...lote.values()]);
    }
    const pronto = (): boolean => {
      let tudo = true;
      for (const malha of malhas) {
        for (const m of daMalha(malha)) {
          if (this.pronto(malha, m)) continue;
          this.pedir(quem, malha, m, pacote);
          tudo = false;
        }
      }
      return tudo;
    };
    if (pronto()) return Promise.resolve();
    return new Promise<void>((fim) => {
      this.aquecendo.push({ pronto, fim });
      this.vigiar();
    });
  }

  /** Resolve quando o jogo voltar a fluir (na hora, se já flui): a montagem dos corpos espera por ela entre as etapas. */
  calma(): Promise<void> {
    if (this.imediata || this.encerrada || this.ritmo.fluindo) return Promise.resolve();
    return new Promise<void>((seguir) => { this.calmaria.push(seguir); });
  }

  /** No carregamento não há quadros: um relógio pergunta quem acabou. */
  private vigiar(): void {
    if (!this.imediata || this.vigia !== null || this.aquecendo.length === 0) return;
    this.vigia = setTimeout(() => {
      this.vigia = null;
      this.entregar();
      this.vigiar();
    }, 10);
  }

  private entregar(): void {
    if (this.aquecendo.length === 0) return;
    const esperam = this.aquecendo;
    this.aquecendo = [];
    for (const a of esperam) {
      if (a.pronto()) a.fim();
      else this.aquecendo.push(a);
    }
  }

  /** Uma vez por quadro: vê quem acabou e, se o jogo estiver fluindo, pede os próximos. */
  quadro(agoraMs = performance.now(), quadroMs?: number): void {
    // Todas as câmeras da party compartilham a fatia do mesmo quadro.
    if (quadroMs !== undefined && quadroMs === this.ultimoQuadroMs) return;
    this.ultimoQuadroMs = quadroMs;
    this.imediata = false;
    this.ritmo.quadro(agoraMs);
    for (const p of this.compilando.keys()) if (p.isReady()) this.compilando.delete(p);
    if (this.pedidos.size === 0) this.andouMs = agoraMs;
    else if (this.ritmo.pronto(agoraMs, this.andouMs)) this.puxar(agoraMs);
    // Um por quadro: a montagem de dois corpos não acorda junto.
    if (this.calmaria.length > 0 && this.ritmo.pronto(agoraMs, this.calmouMs)) {
      this.calmouMs = agoraMs;
      this.calmaria.shift()?.();
    }
    this.entregar();
  }

  private puxar(agoraMs: number): void {
    // Sem ritmo (a espera máxima passou), um só de cada vez.
    const vagas = this.ritmo.fluindo ? (this.simultaneos ?? this.preparo.simultaneos) : 1;
    const fim = performance.now() + this.preparo.fatiaMs;
    while (this.compilando.size < vagas) {
      const p = this.proximo();
      if (!p) return;
      this.andouMs = agoraMs;
      // O programa que outra pessoa já trouxe não ocupa lugar, e a fila segue no mesmo quadro.
      this.compilar([p]);
      if (vagas === 1 || performance.now() >= fim) return;
    }
  }

  /** Quantos ainda esperam a vez ou compilam (diagnóstico). */
  contagem(): number {
    return this.pedidos.size + this.compilando.size;
  }

  destruir(): void {
    this.encerrada = true;
    if (this.vigia !== null) clearTimeout(this.vigia);
    this.pedidos.clear();
    this.compilando.clear();
    for (const a of this.aquecendo) a.fim();
    for (const seguir of this.calmaria) seguir();
    this.aquecendo = [];
    this.calmaria = [];
  }

  private saiu(p: Pedido): boolean {
    return p.quem.raiz !== null && !p.quem.raiz.parent;
  }

  private proximo(): Pedido | null {
    let melhor: Pedido | null = null, chave = '';
    for (const [c, p] of this.pedidos) {
      if (this.saiu(p)) this.pedidos.delete(c);
      else if (!melhor || passaNaFrente(p, melhor)) [melhor, chave] = [p, c];
    }
    if (!melhor) return null;
    // O pacote seguinte só começa com o anterior pronto.
    for (const pacote of this.compilando.values()) if (pacote < melhor.pacote) return null;
    this.pedidos.delete(chave);
    return melhor;
  }

  private compilar(pedidos: readonly Pedido[]): void {
    this.avulsa.pedidos = pedidos;
    try {
      this.renderer.compile(this.avulsa, this.camera, this.cena);
    } finally {
      this.avulsa.pedidos = [];
    }
    for (const pedido of pedidos) this.registrar(pedido);
  }

  private registrar({ malha, material, pacote }: Pedido): void {
    const tipos = this.pedidas.get(material) ?? new Map<number, number>();
    this.pedidas.set(material, tipos.set(variante(malha), versaoDe(material)));
    for (const p of this.programasDe(material)?.values() ?? []) {
      if (!p.isReady() && !this.imediata) this.compilando.set(p, pacote);
      // O three apaga o programa quando o último material dele some (o pano é de cada ator): quem saía e voltava à vista
      // compilava tudo de novo. São poucos programas diferentes, e eles vão embora com a cena.
      if (this.guardados.has(p.id) || p.usedTimes === undefined) continue;
      this.guardados.add(p.id);
      p.usedTimes++;
    }
  }
}
