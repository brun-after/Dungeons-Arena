import { MesasNoMundo } from '../oficina/mundo';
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
import { ElencoVivo, type Ator, type Base } from '../vivos/elenco-vivo';
import type { AparenciaDoVivo, LugarDoVivo, PalcoDosVivos, QuadroVivo } from '../vivos/palco-vivo';
import { peloGolpe } from '../quadros-personagem';
import { ehAura, tomAstral } from '../vivos/druida/orango/aura';
import { materialDasTrevas } from './trevas3d';
import { Contorno3d } from './contorno3d';
import { COS_ELEVACAO } from './escala';
import { FumacaIra } from './fumaca-ira';
import { Tecnomagia3d, type LugarDaTecnomagia } from './artifice/tecnomagia3d';
import type { Entidade } from '../../entities/entidade';
import type { EstadoJogo } from '../../core/estado';
import { RastrosDaLamina } from './rastro-da-lamina';
import { daMalha, FilaDeProgramas, PACOTE, type Pacote, type Quem } from './fila-de-programas';
import { amostraDeMalhas, Estreias, Passada, ProgramasDoAtor, type Presente } from './programas-fora';
import { esperarGpu } from './programas3d';
import { Transformacao3d, type DesenhoDaTransformacao } from './transformacao3d';
import { vultoDe, Vultos3d } from './vultos3d';

/** Quadros sem pedido até o ator ser solto (volta a ser montado quando reaparece). */
const ESQUECER_APOS = 45;
/** 24/12/2026 (D-244): com o corpo pronto, quanto se espera pela roupa que já vem chegando, para ninguém piscar sem ela. */
const ESPERA_DA_ROUPA_MS = 300;
/** Quanto a alma do morto que o Necromante ergue fica sozinha, mesmo com o corpo pronto. */
export const ALMA_MS = 500;
/** Abaixo disto, quem está meio transparente some até a versão transparente compilar; acima, fica opaco. */
const ALFA_OPACO = 0.35;

interface NoMundo {
  ator: Ator;
  alvorada?: LuzAlvorada;
  escalaBase: THREE.Vector3;
  semPedido: number;
  sombraPosta: boolean;
  /** 12/12/2026: a tinta e a transparência que a cena 2D daria ao sprite, e o piscar de quem apanhou. */
  trevas?: boolean;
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
  quem: Presente;
  /** Quando o corpo ficou pronto (a roupa ainda pode faltar), e se ele já apareceu. */
  corpoMs: number | null;
  mostrado: boolean;
  /** 24/12/2026 (D-244): o corpo novo de quem trocou de forma à vista, preparado fora dela; até lá fica este. */
  proximo?: NoMundo | undefined;
}

/** O pacote de cada malha: o corpo, a roupa opaca, e por fim o que brilha ou deixa ver através. */
function pacoteDe({ originais, doCorpo }: Ator, m: THREE.Mesh): Pacote {
  if (originais.has(m)) return PACOTE.corpo;
  if (daMalha(m).some((x) => x.transparent || x.blending !== THREE.NormalBlending)) return PACOTE.detalhe;
  return doCorpo.has(m) ? PACOTE.corpo : PACOTE.roupa;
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
  /** 24/12/2026 (D-244): a fila única do preparo e quem fica no lugar de quem ainda não tem corpo. */
  private readonly fila: FilaDeProgramas;
  get perfilPreparo() { return this.fila.preparo; }
  set perfilPreparo(perfil: FilaDeProgramas['preparo']) { this.fila.preparo = perfil; }
  private readonly vultos: Vultos3d;
  /** Os modelos que alguém espera, com a distância de quem está mais perto do jogador. */
  private readonly esperas = new Map<string, Quem>();
  private foco: { x: number; y: number } | null = null;
  private estreouMs = 0;
  private readonly origem = new THREE.Vector3();
  private readonly pontoDasAsas = new THREE.Vector3();
  /** 26/12/2026 (D-249): o jogador atrás de parede, telhado ou árvore aparece em contorno (desenhado por último). */
  private readonly contorno: Contorno3d;
  private destruido = false;
  /** 12/12/2026: o rastro da lâmina nos golpes de perto (rastro-da-lamina.ts). */
  private readonly fumaca: FumacaIra;
  private readonly rastros: RastrosDaLamina;
  /** As passadas por cima do ator: a tinta (multiplica) e o piscar de quem apanhou (soma). */
  private readonly trevas: Passada;
  private readonly tingir: Passada<THREE.MeshBasicMaterial>;
  private readonly piscar: Passada<THREE.MeshBasicMaterial>;
  /** Marco 62 (13/12/2026, D-225): a passada da transformação elemental do Mago. */
  private readonly transformacao = new Transformacao3d();
  private readonly transformar: Passada;
  /** Os meio transparentes, tirados do desenho principal e desenhados depois. */
  private readonly adiados: NoMundo[] = [];
  /** 24/12/2026 (D-240): as peças de fora deste quadro porque o programa delas ainda compila (programas-fora.ts). */
  private readonly escondidas: THREE.Mesh[] = [];
  private readonly estreias: Estreias;
  /** A placa ainda faz o primeiro desenho de uma peça: a seguinte espera. */
  private estreando = false;
  private amostra?: THREE.Group;
  private escuro = 0;
  private readonly bancadas: MesasNoMundo;

  /** `altura(x, y)`: o chão em unidades no ponto (células, o centro da célula é o inteiro + 0,5). */
  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly cena: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly altura: (x: number, y: number) => number,
    private readonly sombras: boolean,
    private readonly reduzido?: (() => boolean) | undefined,
  ) {
    this.astrais = new AnimaisAstrais(cena);
    this.passagens = new Passagens3d(cena, altura);
    this.bancadas = new MesasNoMundo(cena, altura, this.passagens);
    this.artifice = new Tecnomagia3d(cena, camera, altura, id => {
      const a = this.atores.get(id);
      return a && a.semPedido === 0 && a.ator.raiz.visible ? a.ator : undefined;
    });
    this.vultos = new Vultos3d(cena);
    this.fila = new FilaDeProgramas(renderer, camera, cena);
    this.elenco = new ElencoVivo(renderer, cena, camera, undefined, {
      aquecer: (base) => {
        // O corpo que a veste esconde (o do servo, o das skins) nunca é desenhado: não ocupa a fila.
        const some = base.pecas.get('veste')?.esconder;
        const malhas: THREE.Mesh[] = [];
        base.modelo.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const m = o as THREE.Mesh;
          if (!some?.test(m.name) && !daMalha(m).some((x) => some?.test(x.name))) malhas.push(m);
        });
        return this.fila.aquecer(this.espera(base.nome), malhas);
      },
      calma: () => this.fila.calma(),
    });
    this.fumaca = new FumacaIra(cena);
    this.rastros = new RastrosDaLamina(cena);
    this.estreias = new Estreias(this.fila);
    const porCima = { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 } as const;
    const passada = <M extends THREE.Material>(m: M) => new Passada<M>(this.estreias, m);
    this.trevas = passada<THREE.Material>(materialDasTrevas());
    this.tingir = passada(new THREE.MeshBasicMaterial({ ...porCima, color: 0xffffff, blending: THREE.MultiplyBlending, premultipliedAlpha: true }));
    this.piscar = passada(new THREE.MeshBasicMaterial({ ...porCima, color: 0xff5a4a, blending: THREE.AdditiveBlending }));
    this.contorno = new Contorno3d(this.estreias, cena, renderer.getContextAttributes().stencil === true);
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
    if (classe === 'aventureiro') void this.astrais.preparar(this.fila);
    if (classe === 'mago') this.aquecerPassadas();
    if (this.suporta(modelo)) this.elenco.base(modelo, true);
  }

  /** Quem espera este modelo (a distância é refeita a cada quadro, pelos pedidos). */
  private espera(modelo: string): Quem {
    let q = this.esperas.get(modelo);
    if (!q) this.esperas.set(modelo, q = { raiz: null, distancia: Infinity });
    return q;
  }

  private longe(x: number, y: number): number {
    return this.foco ? Math.hypot(x - this.foco.x, y - this.foco.y) : 0;
  }

  /**
   * 24/12/2026 (D-244): alguém deste modelo está por perto, ainda fora da vista: o modelo dele já entra na fila, atrás de
   * quem está na tela. Devolve se o corpo pode ser pedido.
   */
  conhecer(modelo: string, x: number, y: number): boolean {
    const chave = this.destruido ? null : this.chave(modelo);
    if (!chave) return false;
    const q = this.espera(chave);
    q.distancia = Math.min(q.distancia, this.longe(x, y));
    return this.elenco.base(chave) !== null;
  }

  /**
   * 24/12/2026 (D-240): pede os programas do que se desenha por cima do corpo sem esperar por eles: a transformação do
   * Mago é vista por quem está perto, qualquer que seja a classe de quem joga. Devolve se já estão todos prontos.
   */
  aquecerPassadas(): boolean {
    if (this.destruido) return true;
    const amostra = (this.amostra ??= amostraDeMalhas());
    const malhas = amostra.children as THREE.Mesh[];
    let prontas = this.contorno.compilado();
    for (const p of [this.transformar, this.tingir, this.piscar]) {
      if (!p.compilada({ raiz: null, distancia: 0 }, malhas)) prontas = false;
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
    const noJogo = !this.fila.imediata;
    this.fila.imediata = this.estreias.imediatas = true;
    try {
      this.pedir(primeira, lugar);
      const a = this.atores.get(primeira.id);
      if (!a) return;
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
      a.ator.raiz.visible = false;
    } finally {
      this.estreias.imediatas = false;
      this.fila.imediata = !noJogo;
      this.vultos.esquecer(primeira.id);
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

  /** 26/12/2026 (D-254): onde está um osso do corpo à vista, na pose deste quadro (o rastro do Guerreiro sai deles). */
  osso(id: string, nome: string, saida: THREE.Vector3): THREE.Vector3 | null {
    const a = this.atores.get(id);
    return (a?.ator.raiz.visible && a.ator.esqueleto.getBoneByName(nome)?.getWorldPosition(saida)) || null;
  }

  /** 26/12/2026 (D-251): a peça que está na mão agora (a aura dela é o que o Arqueiro dispara). */
  armaNaMao(id: string, esquerda: boolean): { chave: string; objeto: THREE.Object3D } | null {
    const mao = this.atores.get(id)?.ator.extras.find((x) => x.name === (esquerda ? 'arma-equipada-l' : 'arma-equipada-r')), objeto = mao?.children[0];
    return objeto ? { chave: String(mao.userData.desenho ?? ''), objeto } : null;
  }

  private novoNoMundo(base: Base, chave: string): NoMundo {
    const ator = this.elenco.novoAtor(base);
    const quem = { raiz: ator.raiz, distancia: 0 };
    const a: NoMundo = { ator, quem, escalaBase: ator.raiz.scale.clone(), semPedido: 0, sombraPosta: false, tinta: 0xffffff, alfa: 1, brilho: 0, transformacao: null, altura: 1, translucidos: null,
      programas: new ProgramasDoAtor(this.estreias, quem, (m) => pacoteDe(ator, m)), corpoMs: null, mostrado: false };
    if (chave === 'npc:alvorada') {
      a.alvorada = new LuzAlvorada(this.estreias);
      this.cena.add(a.alvorada);
    }
    return a;
  }

  private soltar(a: NoMundo): void {
    if (a.proximo) this.soltar(a.proximo);
    a.alvorada?.destruir();
    for (const m of a.translucidos?.values() ?? []) m.dispose();
    this.elenco.soltar(a.ator);
  }

  /**
   * O ator que representa `id` neste quadro: o do modelo pedido ou, enquanto ele se prepara fora da vista, o corpo que
   * já estava lá (a forma do Druida). Null: ninguém ainda.
   */
  private atorDe(p: PedidoVivo, chave: string, base: Base | null): NoMundo | null {
    const a = this.atores.get(p.id);
    if (a && (a.ator.base === base || (a.mostrado && a.semPedido <= 1))) {
      if (a.proximo && a.proximo.ator.base !== base) {
        this.soltar(a.proximo);
        a.proximo = undefined;
      }
      if (!base || a.ator.base === base) return a;
      a.proximo ??= this.novoNoMundo(base, chave);
      const { proximo } = a;
      proximo.quem.distancia = a.quem.distancia;
      this.elenco.atualizar(proximo.ator, p, this.origem);
      proximo.ator.raiz.visible = false;
      this.conferir(proximo);
      if (!this.pronto(proximo, ESPERA_DA_ROUPA_MS)) return a;
      a.proximo = undefined;
      this.soltar(a);
      proximo.mostrado = true;
      this.atores.set(p.id, proximo);
      return proximo;
    }
    if (a) {
      this.soltar(a);
      this.atores.delete(p.id);
    }
    if (!base) return null;
    const novo = this.novoNoMundo(base, chave);
    this.atores.set(p.id, novo);
    return novo;
  }

  pedir(p: PedidoVivo, lugar?: LugarDoVivo): QuadroVivo | null {
    if (this.destruido || !lugar) return null;
    const chave = this.chave(p.modelo);
    if (!chave) return null;
    const pedido = chave === p.modelo ? p : { ...p, modelo: chave };
    const base = this.conhecer(chave, lugar.x, lugar.y) ? this.elenco.base(chave) : null;
    // Só uma falha real pede o atlas; enquanto o modelo chega, fica o corpo anterior ou um vulto (vultos3d.ts).
    if (!base && !this.elenco.carregando(chave)) {
      this.vultos.esquecer(p.id);
      return null;
    }
    // A altura do voo vem em px de tela (como na cena 2D): em unidades, dividida pelo cos30°.
    this.origem.set(lugar.x + 0.5, this.altura(lugar.x, lugar.y) + lugar.alturaPx / (CELULA_PX * COS_ELEVACAO), lugar.y + 0.5);
    const v = lugar.travessia;
    const arremesso = pedido.instanteRetorta?.ultimate?.arremesso;
    if (arremesso) arremesso.piso = this.altura(arremesso.x, arremesso.y);
    const comRumo = v ? { ...pedido, travessia: v } : pedido;
    const a = this.atorDe(comRumo, chave, base);
    if (a) {
      a.semPedido = 0;
      a.quem.distancia = this.longe(lugar.x, lugar.y);
    }
    if (lugar.druida || lugar.astral || lugar.impulso) void this.astrais.preparar(this.fila);
    if (lugar.impulso) this.astrais.mostrar(lugar.impulso, this.origem, p.angulo, lugar.escala, p.tempoMs / 1000, (lugar.impulsoMs ?? 0) / 460, tomAstral(p.modelo, lugar.impulso));
    if (lugar.astral && this.astrais.mostrar(lugar.astral, this.origem, p.angulo, lugar.escala, p.tempoMs / 1000, undefined, tomAstral(p.modelo, lugar.astral))) {
      if (a) a.ator.raiz.visible = false;
      this.vultos.esquecer(p.id);
      return { textura: Texture.EMPTY, ancoraX: 0.5, ancoraY: 1, escala: 1, topo: 1.22 * CELULA_PX };
    }
    const doQuadro = CLASSES[a?.ator.base.nome ?? chave];
    const quadro = { textura: Texture.EMPTY, ancoraX: 0.5, ancoraY: 1, escala: 1, topo: ((doQuadro?.altura ?? 1.14) + (doQuadro?.elevacao ?? 0) * 1.15) * CELULA_PX };
    if (!a) return this.porVulto(pedido, lugar) ? quadro : null;
    const novo = a.ator.base === base;
    // Fora da vista, o corpo pronto não precisa de pose.
    if (lugar.foraDaVista && novo && a.corpoMs !== null && !a.programas.incompleto) {
      a.ator.raiz.visible = false;
      return quadro;
    }
    const raiz = a.ator.raiz;
    raiz.rotation.set(0, 0, 0);
    if (novo) this.elenco.atualizar(a.ator, comRumo, this.origem);
    else {
      // O equipamento do pedido novo pode ser incompatível com o esqueleto anterior.
      this.elenco.posar(a.ator, { ...p, modelo: a.ator.base.nome });
      raiz.position.copy(this.origem);
      raiz.rotation.y = Math.atan2(Math.cos(p.angulo), Math.sin(p.angulo));
    }
    if (lugar.marcial && lugar.deitarMs === undefined && !v) {
      const { postura, carga } = lugar.marcial;
      raiz.rotateX(carga * .18 + (postura === 0 ? .075 : postura === 1 ? -.04 : .02));
      if (postura === 1) raiz.position.y -= .045;
      if (postura === 2) raiz.rotateY(.16);
    }
    if (lugar.deitarMs !== undefined) {
      const t = Math.min(1, Math.max(0, lugar.deitarMs / 850));
      const curva = t * t * (3 - 2 * t);
      raiz.rotation.set(-curva * Math.PI / 2, Math.PI / 4, 0, 'YXZ');
      raiz.position.x += curva * .44;
      raiz.position.z += curva * .44;
      raiz.position.y += curva * (.22 + .014 * Math.sin(lugar.deitarMs / 630));
    }
    if (a.alvorada) {
      a.alvorada.quem.distancia = a.quem.distancia;
      a.alvorada.atualizar(this.origem, p.tempoMs, this.escuro);
    }
    if (!p.golem) raiz.scale.copy(a.escalaBase).multiplyScalar(lugar.escala);
    this.conferir(a);
    const pronto = this.pronto(a, ESPERA_DA_ROUPA_MS);
    a.mostrado ||= pronto && !lugar.foraDaVista;
    const naAlma = lugar.almaMs !== undefined && lugar.almaMs < ALMA_MS;
    raiz.visible = a.mostrado && !naAlma && !lugar.foraDaVista;
    if (raiz.visible) this.vultos.sair(p.id, this.origem, p.angulo, lugar.escala, performance.now());
    else if (!this.porVulto(pedido, lugar)) return null;
    if (v) this.passagens.desenhar(v, raiz, lugar.escala, this.astrais, p.angulo);
    a.brilho = lugar.brilho ?? 0;
    if (lugar.ira) this.fumaca.corpo(raiz, performance.now(), lugar.escala, lugar.ira.reduzido);
    // O rastro: a lâmina da mão que golpeia, já na pose deste quadro.
    if (lugar.rastro != null && p.golpe && peloGolpe(p.estado)) {
      raiz.updateMatrixWorld(true);
      // A skin bate sempre com a arma dela, na direita (26/12/2026).
      const arma = a.ator.extras.find((x) => x.name === (p.golpe?.esquerda && !p.manejo ? 'arma-equipada-l' : 'arma-equipada-r'));
      if (arma) this.rastros.amostrar(p.id, arma, lugar.rastro, performance.now(), lugar.ira?.basico ? { fumaca: this.fumaca, escala: lugar.escala, reduzido: lugar.ira.reduzido } : undefined);
    }
    if (!a.sombraPosta) {
      // Sem sombra do sol: a cena 2D já põe a sombra no chão debaixo de cada um (render/sprites.ts), e o mapa de sombra
      // só se redesenha quando a vista anda (luz3d.ts).
      raiz.traverse((m) => { m.castShadow = false; m.receiveShadow = this.sombras; });
      a.sombraPosta = true;
    }
    a.altura = ((doQuadro?.altura ?? 1.14) + (doQuadro?.elevacao ?? 0)) * lugar.escala;
    return quadro;
  }

  /**
   * 24/12/2026 (D-244): o corpo já pode aparecer? O primeiro pacote precisa estar pronto; a roupa que já vem chegando
   * ainda ganha `esperaMs`, e o resto entra com a pessoa à vista (`antesDoQuadro` esconde a peça que falta).
   */
  private pronto(a: NoMundo, esperaMs: number): boolean {
    if (a.programas.semCorpo) return false;
    a.corpoMs ??= performance.now();
    return !a.programas.incompleto || performance.now() - a.corpoMs >= esperaMs;
  }

  /** O vulto no lugar de quem ainda não tem corpo. O golem não tem: a cena das magias desenha o dele (encantos3d.ts). */
  private porVulto(p: PedidoVivo, lugar: LugarDoVivo): boolean {
    if (p.golem) return false;
    if (!lugar.foraDaVista && p.estado !== 'morte') this.vultos.mostrar(p.id, vultoDe(p.modelo), this.origem, p.angulo, lugar.escala, performance.now());
    return true;
  }

  /**
   * A entrada dos mortos que são placas (os reanimados e os ecos), igual à do servo: primeiro a alma, e ela fica até a
   * imagem do corpo chegar. Devolve se o corpo ainda não aparece.
   */
  alma(id: string, x: number, y: number, angulo: number, escala: number, desdeMs: number, corpoPronto: boolean): boolean {
    if (this.destruido) return false;
    const espera = desdeMs < ALMA_MS || !corpoPronto;
    if (!espera && !this.vultos.tem(id)) return false;
    this.origem.set(x + 0.5, this.altura(x, y), y + 0.5);
    if (espera) this.vultos.mostrar(id, 'alma', this.origem, angulo, escala, performance.now());
    else this.vultos.sair(id, this.origem, angulo, escala, performance.now());
    return espera;
  }

  private conferir(a: NoMundo): void {
    a.programas.conferir(a.ator.roupa, a.ator.sinaisRetorta ? 1 : 0, a.ator.cobertas);
  }

  conjurando(obra: string, king = false): void { this.artifice.conhecer([], obra, king); }
  /** Marco 63 (D-239): vem depois de `pedir`, com o ator já na pose do quadro. */
  tecnomagia(e: Entidade, l: LugarDaTecnomagia): number | null {
    const a = this.atores.get(e.id);
    return this.artifice.pedir(e, l, a && a.semPedido === 0 && a.ator.raiz.visible ? a.ator : undefined);
  }

  aparencia(id: string, ap: AparenciaDoVivo): void {
    // Quem se esconde não pode ser entregue pelo vulto.
    if (ap.alfa < ALFA_OPACO) this.vultos.esquecer(id);
    const a = this.atores.get(id);
    if (!a) return;
    a.trevas = !!ap.trevas;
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
    const originais = a.programas.malhas.map((malha) => [malha, malha.material] as const);
    for (const [malha, m] of originais) malha.material = Array.isArray(m) ? m.map(copia) : copia(m);
    try {
      fazer();
    } finally {
      for (const [malha, m] of originais) malha.material = m;
    }
  }

  /** As cópias transparentes do ator já podem ser desenhadas? O que falta entra na fila. */
  private translucidoPronto(a: NoMundo): boolean {
    let pronto = true;
    this.comTranslucidos(a, () => {
      for (const m of a.programas.malhas) if (m.visible && !this.estreias.pronta(a.quem, m, PACOTE.roupa)) pronto = false;
    });
    return pronto;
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
   * que some no escuro), que é desenhado depois, sobre a cena pronta. `escuro`: 0 de dia, 1 com a noite fechada;
   * `foco`: onde está o jogador (quem está mais perto dele é preparado antes).
   */
  antesDoQuadro(escuro = 0, foco: { x: number; y: number } | null = null): void {
    this.escuro = escuro;
    this.foco = foco;
    // O relógio das amostras (performance.now, o mesmo de `pedir`).
    this.rastros.quadro(performance.now());
    this.fumaca.quadro(performance.now());
    this.adiados.length = 0;
    for (const a of this.atores.values()) {
      const translucido = a.alfa > 0.02 && a.alfa < 0.98;
      // Quem ainda espera a roupa já pede também a versão transparente, para não esperar duas vezes.
      const pronto = translucido && a.semPedido <= 1 && this.translucidoPronto(a);
      if (!a.ator.raiz.visible) continue;
      if (a.alfa <= 0.02) a.ator.raiz.visible = false;
      else if (translucido && (pronto || a.alfa < ALFA_OPACO)) {
        a.ator.raiz.visible = false;
        this.adiados.push(a);
      } else this.esconder(a.programas.faltam);
    }
  }

  /** Depois do desenho principal: os meio transparentes, a tinta e o piscar, cada um só com o próprio ator. */
  depoisDoQuadro(): void {
    this.semRefazerMatrizes(() => { this.porCimaDoQuadro(); });
  }

  /**
   * 27/12/2026 (D-257): os desenhos a mais do mesmo quadro acham todos no lugar em que o desenho principal os deixou; sem
   * isto, o three refazia as matrizes da cena inteira em cada um.
   */
  private semRefazerMatrizes(desenhar: () => void): void {
    const antes = this.cena.matrixWorldAutoUpdate;
    this.cena.matrixWorldAutoUpdate = false;
    try {
      desenhar();
    } finally {
      this.cena.matrixWorldAutoUpdate = antes;
    }
  }

  private porCimaDoQuadro(): void {
    for (const a of this.adiados) {
      a.ator.raiz.visible = true;
      this.comTranslucidos(a, () => {
        this.esconder(a.programas.malhas.filter((m) => !this.estreias.pronta(a.quem, m, PACOTE.roupa)));
        this.soEle(a.ator.raiz);
      });
    }
    for (const a of this.atores.values()) {
      if (!a.ator.raiz.visible || a.alfa < 0.98) continue;
      if (a.trevas) this.porCima(a, this.trevas);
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
    // A estreia é trabalho da placa: também não cai no meio de um travamento.
    const agora = performance.now();
    if (this.fila.ritmo.pronto(agora, this.estreouMs)) this.estrear(agora);
  }

  /** O primeiro desenho da próxima peça da fila, sozinha e num pixel do canto; a seguinte, só quando a placa acabar. */
  private estrear(agora: number): void {
    const e = this.estreando ? null : this.estreias.proxima();
    if (!e) return;
    this.estreouMs = agora;
    const { renderer } = this;
    const { quem: { raiz }, malha } = e;
    const material = malha.material;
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
    // 26/12/2026 (D-248): a aura é luz, não corpo: a tinta e o piscar passam por baixo dela.
    const luzes = a.programas.malhas.filter((m) => m.visible && ehAura(m));
    const corpo = luzes.length ? a.programas.malhas.filter((m) => !ehAura(m)) : a.programas.malhas;
    if (!p.vestir(a.quem, corpo)) return;
    for (const m of luzes) m.visible = false;
    try {
      this.soEle(a.ator.raiz, camera);
    } finally {
      p.despir();
      for (const m of luzes) m.visible = true;
    }
  }

  /** Desenha só `raiz` (e `junto`) por cima do quadro. */
  private soEle(raiz: THREE.Object3D, camera = this.camera, junto: readonly THREE.Object3D[] = []): void {
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    const visiveis: THREE.Object3D[] = [];
    for (const filho of this.cena.children) {
      // As luzes ficam (o ator meio transparente continua iluminado); o resto sai deste desenho.
      if (filho !== raiz && filho.visible && !(filho instanceof THREE.Light) && !junto.includes(filho)) {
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

  /** Esconde quem não foi pedido neste quadro e solta quem sumiu há tempo. Uma vez por quadro, com os pedidos feitos. */
  desenhar(estado: EstadoJogo | null = null, quadroMs?: number): void {
    const agora = performance.now();
    this.vultos.quadro(agora);
    // 24/12/2026 (D-244): a fila anda aqui, e não no desenho, que acontece mais de uma vez por quadro com a party à vista.
    this.fila.quadro(agora, quadroMs);
    for (const q of this.esperas.values()) q.distancia = Infinity;
    this.artifice.quadro(estado, this.fila.ritmo.fluindo);
    this.astrais.finalizarPedidos();
    this.bancadas.quadro(estado, agora, this.reduzido?.() ?? false);
    this.passagens.finalizarPedidos();
    for (const [id, a] of this.atores) {
      a.semPedido++;
      if (a.semPedido > 1) {
        a.ator.raiz.visible = false;
        if (a.alvorada) a.alvorada.visible = false;
      }
      if (a.semPedido > ESQUECER_APOS) {
        this.soltar(a);
        this.atores.delete(id);
      }
    }
  }

  /** Quantos atores e vultos estão na cena agora. */
  contagem(): number {
    let n = this.vultos.contagem();
    for (const a of this.atores.values()) if (a.ator.raiz.visible) n++;
    return n;
  }

  /** O preparo de quem chega (diagnóstico): quantos vultos esperam e quantos programas faltam. */
  preparo(): { vultos: number; fila: number } {
    return { vultos: this.vultos.contagem(), fila: this.fila.contagem() };
  }

  /**
   * Depois do quadro: o contorno de `id` onde algo da cena o cobre (contorno3d.ts). Na cena 2D a parede da frente e a
   * árvore esmaeciam; aqui o personagem aparece através delas.
   */
  contornar(id: string): void {
    const a = this.atores.get(id);
    if (!a?.ator.raiz.visible || !this.contorno.pronto()) return;
    // O que o Artífice veste é outro objeto na cena, mas é ele: não o cobre.
    const vestes = this.artifice.vestidas(id);
    const malhas = vestes.length ? [...a.programas.malhas, ...vestes.flatMap((v) => v.children as THREE.Mesh[])] : a.programas.malhas;
    // A peça que ainda compila ficou fora do quadro, e fica fora daqui também.
    this.esconder(a.programas.faltam);
    try {
      this.contorno.comMarca(malhas, this.camera, () => { this.semRefazerMatrizes(() => { this.soEle(a.ator.raiz, this.camera, [this.contorno.tela, ...vestes]); }); });
    } finally {
      this.mostrarEscondidas();
    }
  }

  destruir(): void {
    this.destruido = true;
    this.fila.destruir();
    for (const a of this.atores.values()) this.soltar(a);
    this.vultos.destruir();
    this.astrais.destruir();
    this.artifice.destruir();
    this.bancadas.destruir();
    this.passagens.destruir();
    this.fumaca.destruir();
    this.rastros.destruir();
    this.contorno.destruir();
    for (const p of [this.tingir, this.piscar, this.transformar, this.trevas]) p.destruir();
    for (const m of (this.amostra?.children ?? []) as THREE.Mesh[]) m.geometry.dispose();
    this.atores.clear();
    this.elenco.destruir();
  }
}
