// Os personagens vivos na cena 3D do jogo (10/12/2026, D-221). A camada das entidades (render/sprites.ts) continua
// montando a pose de cada um (o golpe com a carga e a volta, o saque, o voo, a montaria) e pede o quadro ao palco dos
// vivos; aqui o pedido não vai para a vaga do atlas: o ator do elenco (vivos/elenco-vivo.ts) fica no lugar dele no
// mundo 3D, com o z-buffer decidindo quem cobre quem. O Pixi recebe uma textura vazia (o corpo some de lá) e o topo,
// para as barras e os rótulos continuarem por cima da cabeça.
// Os monstros comuns continuam no atlas pré-renderizado, desenhados pela cena 2D por cima, como hoje: em tempo real
// (a chave `filo:<modelo>` do protótipo), 60 deles na vista pesavam mais que a cena 2D inteira (D-221).

import { Passagens3d } from './passagens3d';
import { AnimaisAstrais } from './animais-astrais';
import { LuzAlvorada } from './luz-alvorada';
import * as THREE from 'three';
import { Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { CLASSES, type PedidoVivo } from '../vivos/classes-vivas';
import { ElencoVivo, type Ator } from '../vivos/elenco-vivo';
import type { AparenciaDoVivo, LugarDoVivo, PalcoDosVivos, QuadroVivo } from '../vivos/palco-vivo';
import { peloGolpe } from '../quadros-personagem';
import { COS_ELEVACAO } from './escala';
import { FumacaIra } from './fumaca-ira';
import { Tecnomagia3d, type LugarDaTecnomagia } from './artifice/tecnomagia3d';
import type { Entidade } from '../../entities/entidade';
import type { EstadoJogo } from '../../core/estado';
import { RastrosDaLamina } from './rastro-da-lamina';
import { viajante } from './viajante';
import { Transformacao3d, type DesenhoDaTransformacao } from './transformacao3d';

/** Quadros sem pedido até o ator ser solto (volta a ser montado quando reaparece). */
const ESQUECER_APOS = 45;

interface NoMundo {
  ator: Ator;
  alvorada?: LuzAlvorada;
  escalaBase: THREE.Vector3;
  semPedido: number;
  sombraPosta: boolean;
  /** 12/12/2026: a tinta e a transparência que a cena 2D daria ao sprite, e o piscar de quem apanhou. */
  tinta: number;
  alfa: number;
  brilho: number;
  /** Marco 62 (D-225): a transformação elemental (null: nenhuma) e a altura do ator em unidades. */
  transformacao: DesenhoDaTransformacao | null;
  altura: number;
  /** Os materiais transparentes do ator (clonados na primeira vez que ele fica meio transparente). */
  translucidos: Map<THREE.Material, THREE.Material> | null;
}

/** Os materiais do ator (as malhas da base e as peças vestidas), um por posição. */
function trocarMateriais(raiz: THREE.Object3D, trocar: (m: THREE.Material) => THREE.Material): void {
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.material = Array.isArray(o.material) ? o.material.map(trocar) : trocar(o.material as THREE.Material);
  });
}

export class Vivos3d implements PalcoDosVivos {
  private readonly passagens: Passagens3d;
  /** 23/12/2026 (D-231): os grãos de quem se desconecta, também das criaturas que são placas. */
  readonly desfazer: Passagens3d['desfazer'] = (v, escala) => { this.passagens.desfazer(v, escala); };
  private readonly astrais: AnimaisAstrais;
  /** Marco 63 (23/12/2026, D-239): os construtos e as máquinas do Artífice, nas mãos dele e de quem os veste. */
  readonly artifice: Tecnomagia3d;
  private readonly elenco: ElencoVivo;
  private readonly atores = new Map<string, NoMundo>();
  private reserva?: ReturnType<typeof viajante>;
  private readonly origem = new THREE.Vector3();
  private readonly pontoDasAsas = new THREE.Vector3();
  /** O material da silhueta: o jogador atrás de parede, telhado ou árvore aparece em contorno (desenhado por último). */
  // O deslocamento de profundidade puxa o contorno para a câmera: na própria pele (a mesma profundidade do quadro) o
  // teste "mais longe" falha; só passa onde outra coisa ficou na frente.
  private readonly silhueta = new THREE.MeshBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: 0.38, depthWrite: false, depthFunc: THREE.GreaterDepth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
  private destruido = false;
  /** 12/12/2026: o rastro da lâmina nos golpes de perto (rastro-da-lamina.ts). */
  private readonly fumaca: FumacaIra;
  private readonly rastros: RastrosDaLamina;
  /** As passadas por cima do ator: a tinta (multiplica) e o piscar de quem apanhou (soma). */
  private readonly tingir = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  private readonly piscar = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  /** Marco 62 (13/12/2026, D-225): a passada da transformação elemental do Mago. */
  private readonly transformacao = new Transformacao3d();
  /** Os meio transparentes, tirados do desenho principal e desenhados depois. */
  private readonly adiados: NoMundo[] = [];

  /** `altura(x, y)`: o chão em unidades no ponto (células, o centro da célula é o inteiro + 0,5). */
  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly cena: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly altura: (x: number, y: number) => number,
    private readonly sombras: boolean,
  ) {
    this.astrais = new AnimaisAstrais(cena);
    this.passagens = new Passagens3d(cena, altura);
    this.artifice = new Tecnomagia3d(cena, camera, altura);
    this.elenco = new ElencoVivo(renderer, cena, camera);
    this.fumaca = new FumacaIra(cena);
    this.rastros = new RastrosDaLamina(cena);
  }

  /** O modelo vivo da chave (as classes, as skins, os chefes), ou null. */
  private chave(modelo: string): string | null {
    return this.elenco.suporta(modelo) ? modelo : null;
  }

  suporta(modelo: string): boolean {
    return this.chave(modelo) !== null;
  }

  preparar(modelo: string, classe = modelo): void {
    if (classe === 'aventureiro') void this.astrais.preparar(this.renderer, this.camera);
    if (this.suporta(modelo)) this.elenco.base(modelo);
  }

  /** Veste e posa o mesmo ator que o primeiro quadro usará. Não pede rastros, áudio nem golpes reais. */
  amostrar(poses: readonly PedidoVivo[], classe: string, camera: THREE.Camera): void {
    if (classe === 'aventureiro') {
      this.astrais.amostrar(() => { this.renderer.render(this.cena, camera); });
    }
    const primeira = poses[0];
    if (!primeira || !this.elenco.base(primeira.modelo)) return;
    const lugar = { x: 0, y: 0, escala: 1, alturaPx: 0 };
    this.pedir(primeira, lugar);
    const a = this.atores.get(primeira.id);
    if (!a) return;
    try {
      for (const pose of poses) {
        if (pose !== primeira) this.pedir(pose, lugar);
        a.ator.raiz.position.set(0.5, 0, 0.5);
        this.soEle(a.ator.raiz, null, camera);
      }
      if (classe === 'mago') {
        this.transformacao.preparar(a.ator.raiz, { a: 0, b: 1, forca: 1, cheia: true }, a.altura, 0);
        this.soEle(a.ator.raiz, this.transformacao.material, camera);
      }
      this.soEle(a.ator.raiz, this.piscar, camera);
    } finally {
      a.ator.raiz.visible = false;
    }
  }

  carregando(modelo: string): boolean {
    return this.elenco.carregando(modelo);
  }

  /** O corte desloca o tronco para fora da posição de repouso da invocação. */
  costasDoGolem(id: string) {
    const a = this.atores.get(id);
    if (!a?.ator.raiz.visible) return;
    return a.ator.esqueleto.getBoneByName('spine_03')?.getWorldPosition(this.pontoDasAsas);
  }

  /** Ponto já interpolado para ligar o rastro do deslize aos pés. */
  pes(id: string) {
    const a = this.atores.get(id);
    if (!a || !a.ator.raiz.visible) return;
    const p = a.ator.raiz.position;
    return { x: p.x - .5, y: p.z - .5 };
  }

  pedir(p: PedidoVivo, lugar?: LugarDoVivo): QuadroVivo | null {
    if (this.destruido || !lugar) return null;
    const chave = this.chave(p.modelo);
    if (!chave) return null;
    const pronto = this.elenco.base(chave);
    let a = this.atores.get(p.id);
    // Enquanto chegam o GLB e os shaders, mantenha o ator do quadro anterior.
    // Na primeira aparição, use uma malha local. Só uma falha real pede o atlas.
    let base = pronto;
    if (!base) {
      if (!lugar.jogador || !this.elenco.carregando(chave)) return null;
      base = a && a.semPedido <= 1 ? a.ator.base : (this.reserva ??= viajante());
    }
    if (a && a.ator.base !== base) {
      a.alvorada?.destruir();
      for (const m of a.translucidos?.values() ?? []) m.dispose();
      this.elenco.soltar(a.ator);
      a = undefined;
    }
    if (!a) {
      const ator = this.elenco.novoAtor(base);
      a = { ator, escalaBase: ator.raiz.scale.clone(), semPedido: 0, sombraPosta: false, tinta: 0xffffff, alfa: 1, brilho: 0, transformacao: null, altura: 1, translucidos: null };
      if (chave === 'npc:alvorada') {
        a.alvorada = new LuzAlvorada();
        this.cena.add(a.alvorada);
      }
      this.atores.set(p.id, a);
    }
    a.semPedido = 0;
    const pedido = chave === p.modelo ? p : { ...p, modelo: chave };
    const x = lugar.x + 0.5;
    const y = lugar.y + 0.5;
    // A altura do voo vem em px de tela (como na cena 2D): em unidades, dividida pelo cos30°.
    this.origem.set(x, this.altura(lugar.x, lugar.y) + lugar.alturaPx / (CELULA_PX * COS_ELEVACAO), y);
    if (lugar.druida || lugar.astral || lugar.impulso) void this.astrais.preparar(this.renderer, this.camera);
    if (lugar.impulso) this.astrais.mostrar(lugar.impulso, this.origem, p.angulo, lugar.escala, p.tempoMs / 1000, (lugar.impulsoMs ?? 0) / 460);
    if (lugar.astral && this.astrais.mostrar(lugar.astral, this.origem, p.angulo, lugar.escala, p.tempoMs / 1000)) {
      a.ator.raiz.visible = false;
      return { textura: Texture.EMPTY, ancoraX: 0.5, ancoraY: 1, escala: 1, topo: 1.22 * CELULA_PX };
    }
    const v = lugar.travessia;
    const arremesso = pedido.instanteRetorta?.ultimate?.arremesso;
    if (arremesso) arremesso.piso = this.altura(arremesso.x, arremesso.y);
    a.ator.raiz.rotation.set(0,0,0);
    if (pronto) this.elenco.atualizar(a.ator, v ? { ...pedido, travessia: v } : pedido, this.origem);
    else {
      // O equipamento do pedido novo pode ser incompatível com o esqueleto anterior.
      if (base !== this.reserva) this.elenco.posar(a.ator, { ...p, modelo: base.nome });
      a.ator.raiz.position.copy(this.origem);
      a.ator.raiz.rotation.y = Math.atan2(Math.cos(p.angulo), Math.sin(p.angulo));
    }
    if (lugar.deitarMs !== undefined) {
      const t = Math.min(1,Math.max(0,lugar.deitarMs/850));
      const curva = t*t*(3-2*t);
      const corpo = a.ator.raiz;
      corpo.rotation.set(-curva*Math.PI/2, Math.PI/4, 0,'YXZ');
      corpo.position.x += curva*.44;
      corpo.position.z += curva*.44;
      corpo.position.y += curva*(.22+.014*Math.sin(lugar.deitarMs/630));
    }
    if (a.alvorada) {
      a.alvorada.visible = true;
      a.alvorada.atualizar(this.origem, p.tempoMs);
    }
    if (!p.golem) a.ator.raiz.scale.copy(a.escalaBase).multiplyScalar(lugar.escala);
    a.ator.raiz.visible = true;
    if (v) this.passagens.desenhar(v, a.ator.raiz, lugar.escala, this.astrais, p.angulo);
    a.brilho = lugar.brilho ?? 0;
    if (lugar.ira) this.fumaca.corpo(a.ator.raiz, performance.now(), lugar.escala, lugar.ira.reduzido);
    // O rastro: a lâmina da mão que golpeia, já na pose deste quadro.
    if (lugar.rastro != null && p.golpe && peloGolpe(p.estado)) {
      a.ator.raiz.updateMatrixWorld(true);
      const arma = a.ator.extras.find((x) => x.name === (p.golpe?.esquerda ? 'arma-equipada-l' : 'arma-equipada-r'));
      if (arma) this.rastros.amostrar(p.id, arma, lugar.rastro, performance.now(), lugar.ira?.basico ? { fumaca: this.fumaca, escala: lugar.escala, reduzido: lugar.ira.reduzido } : undefined);
    }
    if (!a.sombraPosta) {
      // Sem sombra do sol: a cena 2D já põe a sombra no chão debaixo de cada um (render/sprites.ts), e o mapa de sombra
      // só se redesenha quando a vista anda (luz3d.ts).
      a.ator.raiz.traverse((m) => { m.castShadow = false; m.receiveShadow = this.sombras; });
      a.sombraPosta = true;
    }
    const classe = CLASSES[base.nome];
    a.altura = ((classe?.altura ?? 1.14) + (classe?.elevacao ?? 0)) * lugar.escala;
    return { textura: Texture.EMPTY, ancoraX: 0.5, ancoraY: 1, escala: 1, topo: ((classe?.altura ?? 1.14) + (classe?.elevacao ?? 0) * 1.15) * CELULA_PX };
  }

  conjurando(obra: string): void { this.artifice.conhecer([], obra); }
  /** Marco 63 (D-239): vem depois de `pedir`, com o ator já na pose do quadro. */
  tecnomagia(e: Entidade, l: LugarDaTecnomagia): number | null {
    const a = this.atores.get(e.id);
    return this.artifice.pedir(e, l, a && a.semPedido === 0 && a.ator.raiz.visible ? a.ator : undefined);
  }

  aparencia(id: string, ap: AparenciaDoVivo): void {
    const a = this.atores.get(id);
    if (!a) return;
    a.tinta = ap.tinta;
    a.alfa = ap.alfa;
    a.transformacao = ap.transformacao ?? null;
  }

  /**
   * 12/12/2026: antes do desenho principal: refaz os rastros e tira dele quem está meio transparente (o furtivo, o
   * que some no escuro), que é desenhado depois, sobre a cena pronta.
   */
  antesDoQuadro(): void {
    // O relógio das amostras (performance.now, o mesmo de `pedir`).
    this.rastros.quadro(performance.now());
    this.fumaca.quadro(performance.now());
    this.adiados.length = 0;
    for (const a of this.atores.values()) {
      if (!a.ator.raiz.visible) continue;
      if (a.alfa <= 0.02) a.ator.raiz.visible = false;
      else if (a.alfa < 0.98) {
        a.ator.raiz.visible = false;
        this.adiados.push(a);
      }
    }
  }

  /** Depois do desenho principal: os meio transparentes, a tinta e o piscar, cada um só com o próprio ator. */
  depoisDoQuadro(): void {
    for (const a of this.adiados) {
      a.ator.raiz.visible = true;
      const t: Map<THREE.Material, THREE.Material> = (a.translucidos ??= new Map<THREE.Material, THREE.Material>());
      const originais = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      a.ator.raiz.traverse((o) => { if (o instanceof THREE.Mesh) originais.set(o as THREE.Mesh, o.material as THREE.Material | THREE.Material[]); });
      trocarMateriais(a.ator.raiz, (m: THREE.Material): THREE.Material => {
        let c: THREE.Material | undefined = t.get(m);
        if (!c) {
          c = m.clone();
          c.transparent = true;
          c.depthWrite = false;
          t.set(m, c);
        }
        c.opacity = a.alfa * m.opacity;
        return c;
      });
      this.soEle(a.ator.raiz, null);
      for (const [malha, m] of originais) malha.material = m;
    }
    for (const a of this.atores.values()) {
      if (!a.ator.raiz.visible || a.alfa < 0.98) continue;
      if (a.tinta !== 0xffffff) {
        this.tingir.color.setHex(a.tinta);
        this.soEle(a.ator.raiz, this.tingir);
      }
      // D-225: o corpo tomado pelo elemento, por cima da tinta e antes do piscar.
      if (a.transformacao) {
        this.transformacao.preparar(a.ator.raiz, a.transformacao, a.altura, performance.now() / 1000);
        this.soEle(a.ator.raiz, this.transformacao.material);
      }
      if (a.brilho > 0.01) {
        this.piscar.opacity = 0.6 * a.brilho;
        this.soEle(a.ator.raiz, this.piscar);
      }
    }
  }

  /** Desenha só `raiz` por cima do quadro (com `material` no lugar dos dela, quando dado). */
  private soEle(raiz: THREE.Object3D, material: THREE.Material | null, camera = this.camera): void {
    const antes = { auto: this.renderer.autoClear, sobre: this.cena.overrideMaterial };
    this.renderer.autoClear = false;
    this.cena.overrideMaterial = material;
    const visiveis: THREE.Object3D[] = [];
    for (const filho of this.cena.children) {
      // As luzes ficam (o ator meio transparente continua iluminado); o resto sai deste desenho.
      if (filho !== raiz && filho.visible && !(filho instanceof THREE.Light)) {
        filho.visible = false;
        visiveis.push(filho);
      }
    }
    try {
      this.renderer.render(this.cena, camera);
    } finally {
      for (const filho of visiveis) filho.visible = true;
      this.renderer.autoClear = antes.auto;
      this.cena.overrideMaterial = antes.sobre;
    }
  }

  /** Esconde quem não foi pedido neste quadro e solta quem sumiu há tempo. */
  desenhar(estado: EstadoJogo | null = null): void {
    this.artifice.quadro(estado);
    this.astrais.finalizarPedidos();
    this.passagens.finalizarPedidos();
    for (const [id, a] of this.atores) {
      a.semPedido++;
      if (a.semPedido > 1) {
        a.ator.raiz.visible = false;
        if (a.alvorada) a.alvorada.visible = false;
      }
      if (a.semPedido > ESQUECER_APOS) {
        for (const m of a.translucidos?.values() ?? []) m.dispose();
        this.elenco.soltar(a.ator);
        a.alvorada?.destruir();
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
    this.soEle(a.ator.raiz, this.silhueta);
  }

  destruir(): void {
    this.destruido = true;
    for (const a of this.atores.values()) {
      a.alvorada?.destruir();
      for (const m of a.translucidos?.values() ?? []) m.dispose();
      this.elenco.soltar(a.ator);
    }
    this.astrais.destruir();
    this.artifice.destruir();
    this.passagens.destruir();
    this.fumaca.destruir();
    this.rastros.destruir();
    this.tingir.dispose();
    this.piscar.dispose();
    this.transformacao.destruir();
    this.atores.clear();
    this.reserva?.modelo.geometry.dispose();
    this.reserva?.modelo.material.dispose();
    this.silhueta.dispose();
    this.elenco.destruir();
  }
}
