// Os personagens vivos na cena 3D do jogo (10/12/2026, D-221). A camada das entidades (render/sprites.ts) continua
// montando a pose de cada um (o golpe com a carga e a volta, o saque, o voo, a montaria) e pede o quadro ao palco dos
// vivos; aqui o pedido não vai para a vaga do atlas: o ator do elenco (vivos/elenco-vivo.ts) fica no lugar dele no
// mundo 3D, com o z-buffer decidindo quem cobre quem. O Pixi recebe uma textura vazia (o corpo some de lá) e o topo,
// para as barras e os rótulos continuarem por cima da cabeça.
// Os monstros comuns continuam no atlas pré-renderizado, desenhados pela cena 2D por cima, como hoje: em tempo real
// (a chave `filo:<modelo>` do protótipo), 60 deles na vista pesavam mais que a cena 2D inteira (D-221).

import * as THREE from 'three';
import { Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { CLASSES, type PedidoVivo } from '../vivos/classes-vivas';
import { ElencoVivo, type Ator } from '../vivos/elenco-vivo';
import type { LugarDoVivo, PalcoDosVivos, QuadroVivo } from '../vivos/palco-vivo';
import { COS_ELEVACAO } from './escala';

/** Quadros sem pedido até o ator ser solto (volta a ser montado quando reaparece). */
const ESQUECER_APOS = 45;

interface NoMundo {
  ator: Ator;
  escalaBase: THREE.Vector3;
  semPedido: number;
  sombraPosta: boolean;
}

export class Vivos3d implements PalcoDosVivos {
  private readonly elenco: ElencoVivo;
  private readonly atores = new Map<string, NoMundo>();
  private readonly origem = new THREE.Vector3();
  /** O material da silhueta: o jogador atrás de parede, telhado ou árvore aparece em contorno (desenhado por último). */
  // O deslocamento de profundidade puxa o contorno para a câmera: na própria pele (a mesma profundidade do quadro) o
  // teste "mais longe" falha; só passa onde outra coisa ficou na frente.
  private readonly silhueta = new THREE.MeshBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: 0.38, depthWrite: false, depthFunc: THREE.GreaterDepth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
  private destruido = false;

  /** `altura(x, y)`: o chão em unidades no ponto (células, o centro da célula é o inteiro + 0,5). */
  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly cena: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly altura: (x: number, y: number) => number,
    private readonly sombras: boolean,
  ) {
    this.elenco = new ElencoVivo(renderer, cena, camera);
  }

  /** O modelo vivo da chave (as classes, as skins, os chefes), ou null. */
  private chave(modelo: string): string | null {
    return this.elenco.suporta(modelo) ? modelo : null;
  }

  suporta(modelo: string): boolean {
    return this.chave(modelo) !== null;
  }

  pedir(p: PedidoVivo, lugar?: LugarDoVivo): QuadroVivo | null {
    if (this.destruido || !lugar) return null;
    const chave = this.chave(p.modelo);
    const base = chave ? this.elenco.base(chave) : null;
    if (!chave || !base) return null;
    let a = this.atores.get(p.id);
    if (a && a.ator.base !== base) {
      this.elenco.soltar(a.ator);
      a = undefined;
    }
    if (!a) {
      const ator = this.elenco.novoAtor(base);
      a = { ator, escalaBase: ator.raiz.scale.clone(), semPedido: 0, sombraPosta: false };
      this.atores.set(p.id, a);
    }
    a.semPedido = 0;
    const pedido = chave === p.modelo ? p : { ...p, modelo: chave };
    const x = lugar.x + 0.5;
    const y = lugar.y + 0.5;
    // A altura do voo vem em px de tela (como na cena 2D): em unidades, dividida pelo cos30°.
    this.origem.set(x, this.altura(lugar.x, lugar.y) + lugar.alturaPx / (CELULA_PX * COS_ELEVACAO), y);
    this.elenco.atualizar(a.ator, pedido, this.origem);
    a.ator.raiz.scale.copy(a.escalaBase).multiplyScalar(lugar.escala);
    a.ator.raiz.visible = true;
    if (!a.sombraPosta) {
      // Sem sombra do sol: a cena 2D já põe a sombra no chão debaixo de cada um (render/sprites.ts), e o mapa de sombra
      // só se redesenha quando a vista anda (luz3d.ts).
      a.ator.raiz.traverse((m) => { m.castShadow = false; m.receiveShadow = this.sombras; });
      a.sombraPosta = true;
    }
    const classe = CLASSES[chave];
    return { textura: Texture.EMPTY, ancoraX: 0.5, ancoraY: 1, escala: 1, topo: ((classe?.altura ?? 1.14) + (classe?.elevacao ?? 0) * 1.15) * CELULA_PX };
  }

  /** Esconde quem não foi pedido neste quadro e solta quem sumiu há tempo. */
  desenhar(): void {
    for (const [id, a] of this.atores) {
      a.semPedido++;
      if (a.semPedido > 1) a.ator.raiz.visible = false;
      if (a.semPedido > ESQUECER_APOS) {
        this.elenco.soltar(a.ator);
        this.atores.delete(id);
      }
    }
  }

  /** Quantos atores estão na cena agora. */
  contagem(): number {
    let n = 0;
    for (const a of this.atores.values()) if (a.ator.raiz.visible) n++;
    return n;
  }

  /**
   * Depois do quadro: o contorno de `id` onde algo da cena o cobre (o teste de profundidade invertido, sem escrever
   * nela). Na cena 2D a parede da frente e a árvore esmaeciam; aqui o personagem aparece através delas.
   */
  contornar(id: string): void {
    const a = this.atores.get(id);
    if (!a || !a.ator.raiz.visible) return;
    const antes = { auto: this.renderer.autoClear, sobre: this.cena.overrideMaterial };
    this.renderer.autoClear = false;
    this.cena.overrideMaterial = this.silhueta;
    // Só o ator: os outros filhos da cena ficam de fora deste desenho.
    const visiveis: THREE.Object3D[] = [];
    for (const filho of this.cena.children) {
      if (filho !== a.ator.raiz && filho.visible) {
        filho.visible = false;
        visiveis.push(filho);
      }
    }
    this.renderer.render(this.cena, this.camera);
    for (const filho of visiveis) filho.visible = true;
    this.renderer.autoClear = antes.auto;
    this.cena.overrideMaterial = antes.sobre;
  }

  destruir(): void {
    this.destruido = true;
    for (const a of this.atores.values()) this.elenco.soltar(a.ator);
    this.atores.clear();
    this.silhueta.dispose();
    this.elenco.destruir();
  }
}
