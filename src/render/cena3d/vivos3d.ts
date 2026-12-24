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
import { amostraDeMalhas, Estreias, Passada, ProgramasDoAtor, type Compilar } from './programas-fora';
import { esperarGpu } from './programas3d';
import { Transformacao3d, type DesenhoDaTransformacao } from './transformacao3d';

/** Quadros sem pedido até o ator ser solto (volta a ser montado quando reaparece). */
const ESQUECER_APOS = 45;
/** 24/12/2026 (D-240): quanto quem chega espera pelos programas da roupa; depois aparece com o que já tem. */
const ESPERA_DE_QUEM_CHEGA_MS = 700;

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
  /** 24/12/2026 (D-240): os programas da roupa, compilados fora do quadro, e desde quando o ator espera por eles. */
  programas: ProgramasDoAtor;
  desdeMs: number;
  mostrado: boolean;
  /** O viajante de capuz no lugar da pessoa enquanto ela espera a roupa. */
  provisorio?: THREE.Mesh | undefined;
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
  private readonly silhueta: Passada;
  private destruido = false;
  /** 12/12/2026: o rastro da lâmina nos golpes de perto (rastro-da-lamina.ts). */
  private readonly fumaca: FumacaIra;
  private readonly rastros: RastrosDaLamina;
  /** As passadas por cima do ator: a tinta (multiplica) e o piscar de quem apanhou (soma). */
  private readonly tingir: Passada<THREE.MeshBasicMaterial>;
  private readonly piscar: Passada<THREE.MeshBasicMaterial>;
  /** Marco 62 (13/12/2026, D-225): a passada da transformação elemental do Mago. */
  private readonly transformacao = new Transformacao3d();
  private readonly transformar: Passada;
  /** Os meio transparentes, tirados do desenho principal e desenhados depois. */
  private readonly adiados: NoMundo[] = [];
  /** 24/12/2026 (D-240): as peças de fora deste quadro porque o programa delas ainda compila (programas-fora.ts). */
  private readonly escondidas: THREE.Mesh[] = [];
  private readonly compilar: Compilar;
  private readonly estreias: Estreias;
  /** A placa ainda faz o primeiro desenho de uma peça: a seguinte espera. */
  private estreando = false;
  private amostra?: THREE.Group;
  private escuro = 0;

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
    this.estreias = new Estreias(renderer);
    this.compilar = (raiz) => { renderer.compile(raiz, camera, cena); };
    const porCima = { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 } as const;
    const passada = <M extends THREE.Material>(m: M) => new Passada<M>(this.estreias, this.compilar, m);
    this.tingir = passada(new THREE.MeshBasicMaterial({ ...porCima, color: 0xffffff, blending: THREE.MultiplyBlending, premultipliedAlpha: true }));
    this.piscar = passada(new THREE.MeshBasicMaterial({ ...porCima, color: 0xff5a4a, blending: THREE.AdditiveBlending }));
    this.silhueta = passada<THREE.Material>(new THREE.MeshBasicMaterial({ ...porCima, color: 0x9fc8ff, opacity: 0.38, depthFunc: THREE.GreaterDepth, polygonOffsetFactor: -2, polygonOffsetUnits: -40 }));
    this.transformar = passada<THREE.Material>(this.transformacao.material);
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
    if (classe === 'mago') this.aquecerPassadas();
    if (this.suporta(modelo)) this.elenco.base(modelo);
  }

  /**
   * 24/12/2026 (D-240): pede os programas do que se desenha por cima do corpo sem esperar por eles: a transformação do
   * Mago é vista por quem está perto, qualquer que seja a classe de quem joga. Devolve se já estão todos prontos.
   */
  aquecerPassadas(): boolean {
    if (this.destruido) return true;
    const amostra = (this.amostra ??= amostraDeMalhas());
    const malhas = amostra.children as THREE.Mesh[];
    let prontas = true;
    for (const p of [this.transformar, this.tingir, this.piscar, this.silhueta]) {
      if (!p.compilada(amostra, malhas)) prontas = false;
    }
    return prontas;
  }

  /** O que a classe do jogador mostra no primeiro instante ainda está compilando? */
  preparando(classe: string): boolean {
    return classe === 'mago' ? !this.aquecerPassadas() : classe === 'aventureiro' && this.astrais.preparando;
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
    this.estreias.imediatas = true;
    try {
      for (const pose of poses) {
        if (pose !== primeira) this.pedir(pose, lugar);
        a.ator.raiz.position.set(0.5, 0, 0.5);
        a.ator.raiz.visible = true;
        this.soEle(a.ator.raiz, camera);
      }
      // Desenhado, tudo o que ele veste está pronto: o primeiro quadro da partida já o mostra inteiro.
      this.conferir(a);
      if (classe === 'mago') {
        this.transformacao.preparar(a.ator.raiz, { a: 0, b: 1, forca: 1, cheia: true }, a.altura, 0);
        this.porCima(a, this.transformar, camera);
      }
      this.porCima(a, this.piscar, camera);
    } finally {
      this.estreias.imediatas = false;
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
    // Quem trocou de corpo à vista (a forma do Druida) não some; quem era só o viajante continua sendo até a roupa ficar pronta.
    const jaVisto = !!a?.mostrado && a.ator.base !== this.reserva;
    if (a && a.ator.base !== base) {
      a.provisorio?.removeFromParent();
      a.alvorada?.destruir();
      for (const m of a.translucidos?.values() ?? []) m.dispose();
      this.elenco.soltar(a.ator);
      a = undefined;
    }
    if (!a) {
      const ator = this.elenco.novoAtor(base);
      a = { ator, escalaBase: ator.raiz.scale.clone(), semPedido: 0, sombraPosta: false, tinta: 0xffffff, alfa: 1, brilho: 0, transformacao: null, altura: 1, translucidos: null,
        programas: new ProgramasDoAtor(this.estreias, this.compilar), desdeMs: performance.now(), mostrado: jaVisto };
      if (chave === 'npc:alvorada') {
        a.alvorada = new LuzAlvorada(this.estreias, this.compilar);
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
      if (a.provisorio) a.provisorio.visible = false;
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
    a.alvorada?.atualizar(this.origem, p.tempoMs, this.escuro);
    if (!p.golem) a.ator.raiz.scale.copy(a.escalaBase).multiplyScalar(lugar.escala);
    a.ator.raiz.visible = this.podeAparecer(a, base === this.reserva);
    this.porProvisorio(a, !!lugar.jogador && !a.mostrado, lugar.escala);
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

  /**
   * 24/12/2026 (D-240): quem acabou de chegar só aparece com os programas da roupa prontos (ou com o que já tem, se
   * demorar). Quem já está à vista não some: a peça nova que ainda compila é que espera (`antesDoQuadro`).
   */
  private podeAparecer(a: NoMundo, provisorio: boolean): boolean {
    // O corpo provisório é uma malha só, preparada no carregamento: aparece na hora.
    if (provisorio) a.programas.listar(a.ator.raiz, a.ator.roupa);
    else this.conferir(a);
    a.mostrado ||= !a.programas.incompleto || performance.now() - a.desdeMs > ESPERA_DE_QUEM_CHEGA_MS;
    return a.mostrado;
  }

  /** Enquanto a pessoa espera a roupa, o viajante fica no lugar dela (os mortos e as criaturas só surgem depois). */
  private porProvisorio(a: NoMundo, esperando: boolean, escala: number): void {
    if (!esperando) {
      a.provisorio?.removeFromParent();
      a.provisorio = undefined;
      return;
    }
    if (!a.provisorio) {
      a.provisorio = (this.reserva ??= viajante()).modelo.clone();
      this.cena.add(a.provisorio);
    }
    a.provisorio.visible = true;
    a.provisorio.scale.setScalar(escala);
    a.provisorio.position.copy(a.ator.raiz.position);
    a.provisorio.rotation.y = a.ator.raiz.rotation.y;
  }

  private conferir(a: NoMundo): void {
    a.programas.conferir(a.ator.raiz, a.ator.roupa, a.ator.sinaisRetorta ? 1 : 0);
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

  /** As cópias transparentes dos materiais do ator, no lugar deles enquanto `fazer` roda. */
  private comTranslucidos(a: NoMundo, fazer: () => void): void {
    const t = (a.translucidos ??= new Map<THREE.Material, THREE.Material>());
    const copia = (m: THREE.Material): THREE.Material => {
      let c = t.get(m);
      if (!c) {
        c = m.clone();
        c.transparent = true;
        c.depthWrite = false;
        t.set(m, c);
      }
      c.opacity = a.alfa * m.opacity;
      return c;
    };
    const originais = a.programas.malhas.map((malha) => [malha, malha.material as THREE.Material | THREE.Material[]] as const);
    for (const [malha, m] of originais) malha.material = Array.isArray(m) ? m.map(copia) : copia(m);
    try {
      fazer();
    } finally {
      for (const [malha, m] of originais) malha.material = m;
    }
  }

  /** Pede os programas das cópias transparentes que o ator ainda não tem. */
  private pedirTranslucidos(a: NoMundo): void {
    const falta = (m: THREE.Material) => !a.translucidos?.has(m);
    if (a.programas.malhas.some(({ material: m }) => (Array.isArray(m) ? m.some(falta) : falta(m as THREE.Material)))) {
      this.comTranslucidos(a, () => { this.compilar(a.ator.raiz); });
    }
  }

  /** Tira do desenho as peças cujo programa ainda compila (`mostrarEscondidas` as devolve). */
  private esconder(malhas: readonly THREE.Mesh[]): void {
    for (const m of malhas) {
      if (!m.visible) continue;
      m.visible = false;
      this.escondidas.push(m);
    }
  }

  private mostrarEscondidas(): void {
    for (const m of this.escondidas) m.visible = true;
    this.escondidas.length = 0;
  }

  /**
   * 12/12/2026: antes do desenho principal: refaz os rastros e tira dele quem está meio transparente (o furtivo, o
   * que some no escuro), que é desenhado depois, sobre a cena pronta. `escuro`: 0 de dia, 1 com a noite fechada.
   */
  antesDoQuadro(escuro = 0): void {
    this.escuro = escuro;
    // O relógio das amostras (performance.now, o mesmo de `pedir`).
    this.rastros.quadro(performance.now());
    this.fumaca.quadro(performance.now());
    this.adiados.length = 0;
    for (const a of this.atores.values()) {
      const translucido = a.alfa > 0.02 && a.alfa < 0.98;
      // Quem ainda espera a roupa já pede também a versão transparente, para não esperar duas vezes.
      if (translucido && a.semPedido <= 1) this.pedirTranslucidos(a);
      if (!a.ator.raiz.visible) continue;
      if (a.alfa <= 0.02) a.ator.raiz.visible = false;
      else if (translucido) {
        a.ator.raiz.visible = false;
        this.adiados.push(a);
      } else this.esconder(a.programas.faltam);
    }
  }

  /** Depois do desenho principal: os meio transparentes, a tinta e o piscar, cada um só com o próprio ator. */
  depoisDoQuadro(): void {
    for (const a of this.adiados) {
      a.ator.raiz.visible = true;
      this.comTranslucidos(a, () => {
        this.esconder(a.programas.malhas.filter((m) => !this.estreias.pronta(a.ator.raiz, m)));
        this.soEle(a.ator.raiz);
      });
    }
    for (const a of this.atores.values()) {
      if (!a.ator.raiz.visible || a.alfa < 0.98) continue;
      if (a.alvorada) this.porCima(a, a.alvorada.banho);
      if (a.tinta !== 0xffffff) {
        this.tingir.material.color.setHex(a.tinta);
        this.porCima(a, this.tingir);
      }
      // D-225: o corpo tomado pelo elemento, por cima da tinta e antes do piscar.
      if (a.transformacao) {
        this.transformacao.preparar(a.ator.raiz, a.transformacao, a.altura, performance.now() / 1000);
        this.porCima(a, this.transformar);
      }
      if (a.brilho > 0.01) {
        this.piscar.material.opacity = 0.6 * a.brilho;
        this.porCima(a, this.piscar);
      }
    }
    this.mostrarEscondidas();
    this.estrear();
  }

  /** O primeiro desenho da próxima peça da fila, sozinha e num pixel do canto; a seguinte, só quando a placa acabar. */
  private estrear(): void {
    const e = this.estreando ? null : this.estreias.proxima();
    if (!e) return;
    const { renderer } = this;
    const { raiz, malha } = e;
    const material = malha.material as THREE.Material | THREE.Material[];
    const camadas: (readonly [THREE.Object3D, number])[] = [];
    raiz.traverse((o) => {
      if (o === malha || !(o instanceof THREE.Mesh)) return;
      camadas.push([o, o.layers.mask]);
      o.layers.mask = 0;
    });
    const ocultos: THREE.Object3D[] = [];
    for (let o: THREE.Object3D | null = malha; o && o !== this.cena; o = o.parent) {
      if (o.visible) continue;
      o.visible = true;
      ocultos.push(o);
    }
    const recorte = renderer.getScissor(new THREE.Vector4());
    const recortando = renderer.getScissorTest();
    malha.material = e.material;
    this.estreando = true;
    try {
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      this.soEle(raiz);
    } finally {
      malha.material = material;
      for (const [o, mascara] of camadas) o.layers.mask = mascara;
      for (const o of ocultos) o.visible = false;
      renderer.setScissor(recorte);
      renderer.setScissorTest(recortando);
      const gl = renderer.getContext();
      const fim = () => { this.estreando = false; };
      if ('fenceSync' in gl) void esperarGpu(gl).then(fim);
      else fim();
    }
  }

  /** Desenha o ator de novo com o material da passada (nada, enquanto o programa dela compila). */
  private porCima(a: NoMundo, p: Passada, camera = this.camera): void {
    if (!p.vestir(a.ator.raiz, a.programas.malhas)) return;
    try {
      this.soEle(a.ator.raiz, camera);
    } finally {
      p.despir();
    }
  }

  /** Desenha só `raiz` por cima do quadro. */
  private soEle(raiz: THREE.Object3D, camera = this.camera): void {
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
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
      this.renderer.autoClear = auto;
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
        if (a.provisorio) a.provisorio.visible = false;
        if (a.alvorada) a.alvorada.visible = false;
      }
      if (a.semPedido > ESQUECER_APOS) {
        for (const m of a.translucidos?.values() ?? []) m.dispose();
        this.elenco.soltar(a.ator);
        a.provisorio?.removeFromParent();
        a.alvorada?.destruir();
        this.atores.delete(id);
      }
    }
  }

  /** Quantos atores estão na cena agora. */
  contagem(): number {
    let n = 0;
    for (const a of this.atores.values()) if (a.ator.raiz.visible || a.provisorio?.visible === true) n++;
    return n;
  }

  /**
   * Depois do quadro: o contorno de `id` onde algo da cena o cobre (o teste de profundidade invertido, sem escrever
   * nela). Na cena 2D a parede da frente e a árvore esmaeciam; aqui o personagem aparece através delas.
   */
  contornar(id: string): void {
    const a = this.atores.get(id);
    if (!a || !a.ator.raiz.visible) return;
    this.porCima(a, this.silhueta);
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
    for (const p of [this.tingir, this.piscar, this.transformar, this.silhueta]) p.destruir();
    for (const m of (this.amostra?.children ?? []) as THREE.Mesh[]) m.geometry.dispose();
    this.atores.clear();
    this.reserva?.modelo.geometry.dispose();
    this.reserva?.modelo.material.dispose();
    this.elenco.destruir();
  }
}
