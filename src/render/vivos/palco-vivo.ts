// Personagens 3D em tempo real (marco 37, 04/11/2026): os jogadores (e, depois, os chefes) deixam o atlas
// pré-renderizado e são desenhados pelo three.js a cada quadro, na resolução da tela, com a armadura sombria do grau de
// cada peça (armaduras-sombrias.ts) e as armas 3D presas nos ossos das mãos (armas3d.ts). Todos os personagens saem
// numa passada só, cada um no seu quadrinho de um atlas dinâmico; o Pixi mostra os quadrinhos como sprites (a ordem
// de desenho com paredes e telhados continua a do jogo). O protótipo (bench/modelos3d.ts) mediu, numa Intel UHD, 20
// personagens a 10 ms por quadro e 40 a 23 ms com uma passada só (contra 32 ms para 20 com uma passada por personagem).
// Enquanto o modelo carrega (ou se falhar), quem pede recebe null e o atlas pré-renderizado continua.
// 09/12/2026 (D-220): o modelo, a base e o ator saíram para elenco-vivo.ts e classes-vivas.ts; aqui ficou o atlas.

import type { DesenhoDaTransformacao } from '../cena3d/transformacao3d';
import * as THREE from 'three';
import { ambiente3d } from '../cena3d/ambiente3d';
import { Rectangle, Texture } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { cameraDoRetrato } from './camera-do-retrato';
import { peloGolpe } from '../quadros-personagem';
import { ventoParado } from './skin-pano';
import { CLASSES, type PedidoVivo } from './classes-vivas';
import { ElencoVivo, type Ator } from './elenco-vivo';
import { ehNucleo } from '../equipamento-3d';
import { flutuarNucleos } from './nucleos-do-artifice';

export { chaveDaSkin, chaveDoChefe, type PedidoVivo } from './classes-vivas';

/** O quadrinho de cada personagem, em células (como o quadro do atlas, mais largo para o montante). */
const QL = 2;
const QA = 2.1;
const BAIXO = 0.45;
const COLUNAS = 8;
const ELEVACAO = Math.PI / 6;
/** O detalhe das peças torneadas: a 48 px × dpr, um terço dos segmentos do atlas basta. */
const DETALHE = 0.4;
/** Quadros sem pedido até o personagem sair do palco. */
const ESQUECER_APOS = 30;

export interface QuadroVivo {
  textura: Texture;
  /** A âncora dos pés (fração do quadrinho) e a escala que leva o quadrinho a CELULA_PX por célula. */
  ancoraX: number;
  ancoraY: number;
  escala: number;
  /** A altura do topo acima dos pés (px de mundo). */
  topo: number;
}

/**
 * 10/12/2026 (D-221): onde a entidade está (células), o porte (a escala do atlas: chefe, nível) e a altura do voo (px de
 * tela). O atlas não usa: quem desenha o personagem no lugar dele (render/cena3d/vivos3d.ts) precisa.
 */
export interface LugarDoVivo {
  jogador?: boolean;
  travessia?: import('../movimento/travessia-visual').TravessiaVisual | undefined;
  druida?: boolean;
  astral?: import('../../combat/druida/dados').Animal | undefined;
  impulso?: import('../../combat/druida/dados').Animal | undefined;
  deitarMs?: number;
  /** 24/12/2026 (D-244): há quanto tempo o Necromante ergueu este morto (a alma vem antes do corpo). */
  almaMs?: number;
  /** Quem ainda não está à vista: o corpo é preparado, sem aparecer (antecipar-corpo.ts). */
  foraDaVista?: boolean;
  impulsoMs?: number;
  x: number;
  y: number;
  escala: number;
  alturaPx: number;
  /** 12/12/2026: o piscar de quem apanhou (0 a 1) e a cor do rastro da lâmina no golpe de perto (null: sem rastro). */
  brilho?: number;
  rastro?: number | null;
  marcial?: { postura: number; carga: number } | undefined;
  ira?: { basico: boolean; reduzido: boolean } | undefined;
}

/** 12/12/2026: o que a cena 2D pintava por cima do corpo (a tinta das invocações e da afinidade, a transparência). */
export interface AparenciaDoVivo {
  trevas?: boolean;
  tinta: number;
  alfa: number;
  /** Marco 62 (13/12/2026, D-225): a transformação elemental do Mago (cena3d/transformacao3d.ts); null: nenhuma. */
  transformacao?: DesenhoDaTransformacao | null;
}

/** O que a camada das entidades pede a quem desenha os vivos: o atlas (este palco) ou a cena 3D. */
export interface PalcoDosVivos {
  readonly perfilPreparo?: import('../cena3d/preparo-adaptativo').PerfilPreparo;
  /** 12/12/2026: a cena 3D repete a tinta e a transparência que o Pixi daria ao sprite (a 2D as põe no sprite). */
  aparencia?: (id: string, a: AparenciaDoVivo) => void;
  /** 23/12/2026 (D-231): os grãos do corpo que se desfaz (só a cena 3D; na 2D são de rastros-movimento.ts). */
  desfazer?: (v: import('../movimento/travessia-visual').TravessiaVisual, escala: number) => void;
  /** Marco 63 (23/12/2026, D-239): os construtos e a máquina deste corpo (só a cena 3D); devolve a altura do topo em px. */
  tecnomagia?: (e: import('../../entities/entidade').Entidade, l: import('../cena3d/artifice/tecnomagia3d').LugarDaTecnomagia) => number | null;
  /** Marco 63: alguém conjura esta obra-prima (o modelo dela entra no forno). */
  conjurando?: (obra: string, king?: boolean) => void;
  suporta: (modelo: string) => boolean;
  carregando?: (modelo: string) => boolean;
  /** 24/12/2026 (D-244): alguém deste modelo está por perto (o preparo dele começa); a alma dos mortos que são placas. */
  conhecer?: (modelo: string, x: number, y: number) => boolean;
  alma?: (id: string, x: number, y: number, angulo: number, escala: number, desdeMs: number, corpoPronto: boolean) => boolean;
  pedir: (p: PedidoVivo, lugar?: LugarDoVivo) => QuadroVivo | null;
  desenhar: (estado?: import('../../core/estado').EstadoJogo, quadroMs?: number) => void;
}

/** O ator no atlas: a vaga dele, o recorte e o último pedido. */
interface NoAtlas {
  ator: Ator;
  preparando: boolean;
  vaga: number;
  textura: Texture;
  pedido: PedidoVivo | null;
  semPedido: number;
}

export class PalcoVivo implements PalcoDosVivos {
  private readonly elenco: ElencoVivo;
  private readonly atores = new Map<string, NoAtlas>();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly cena = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-QL / 2, QL / 2, QA - BAIXO, -BAIXO, -50, 50);
  private readonly tela = document.createElement('canvas');
  private readonly fonte: Texture;
  private readonly direita: THREE.Vector3;
  private readonly cima: THREE.Vector3;
  private readonly origem = new THREE.Vector3();
  private linhas = 0;
  private livres: number[] = [];
  private pedidos = 0;
  private destruido = false;
  private ultimoDesenhoMs = -Infinity;

  // `resolucao`: px de tela por px de mundo (o dpr, limitado pela qualidade). `detalhe`: os segmentos das peças torneadas
  // (0,4 no jogo; 1 nos retratos dos menus). `intervaloMs` (D-199, 21/11/2026): o mínimo entre redesenhos (0 = todo
  // quadro; no toque, ~30 por segundo com 4 ms de folga: a pose anda a 30, o corpo desliza a cada quadro no Pixi).
  constructor(private readonly resolucao: number, private readonly detalhe = DETALHE, private readonly intervaloMs = 0) {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.tela, antialias: true, alpha: true, premultipliedAlpha: true });
    this.renderer.setPixelRatio(1);
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // D-202: o log de cada programa custa segundos no Windows
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.cena.environment = ambiente3d(this.renderer);
    this.cena.environmentIntensity = 0.6;
    // A luz da ferramenta de sprites (tools/sprites/pagina.ts, receita sombria): tocha, recorte frio e recorte quente.
    this.cena.add(new THREE.HemisphereLight(0x8a96b0, 0x1a1410, 0.45));
    for (const [cor, forca, x, y, z] of [[0xffc98a, 3.4, -4, 9, 6], [0x9fbcff, 4.2, -6, 5, -7], [0xffa860, 2.0, 7, 3, -4]] as const) {
      const luz = new THREE.DirectionalLight(cor, forca);
      luz.position.set(x, y, z);
      this.cena.add(luz);
    }
    const d = 20;
    this.camera.position.set(Math.cos(ELEVACAO) * Math.SQRT1_2 * d, Math.sin(ELEVACAO) * d, Math.cos(ELEVACAO) * Math.SQRT1_2 * d);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    this.direita = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.cima = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.elenco = new ElencoVivo(this.renderer, this.cena, this.camera, this.detalhe);
    this.dimensionar(1);
    this.fonte = Texture.from(this.tela);
    // Só no desenvolvimento: o palco à mão no console (diagnóstico do 3D em tempo real).
    if (import.meta.env.DEV) (globalThis as { palcoVivo?: PalcoVivo }).palcoVivo = this;
  }

  /** Diagnóstico: o estado de cada modelo e os atores no palco. */
  diagnostico(): { bases: Record<string, string>; atores: number; tela: string } {
    return { bases: this.elenco.estados(), atores: this.atores.size, tela: `${this.tela.width}×${this.tela.height}` };
  }

  private get pxCelula(): number {
    return CELULA_PX * this.resolucao;
  }
  private get quadroL(): number {
    return Math.round(QL * this.pxCelula);
  }
  private get quadroA(): number {
    return Math.round(QA * this.pxCelula);
  }

  /** Há modelo em tempo real para a classe? */
  suporta(modelo: string): boolean {
    return this.elenco.suporta(modelo);
  }

  private dimensionar(linhas: number): void {
    const antes = this.linhas;
    this.linhas = linhas;
    this.renderer.setSize(COLUNAS * this.quadroL, linhas * this.quadroA, false);
    for (let v = antes * COLUNAS; v < linhas * COLUNAS; v++) this.livres.push(v);
    this.camera.right = -QL / 2 + COLUNAS * QL;
    this.camera.bottom = QA - BAIXO - linhas * QA;
    this.camera.updateProjectionMatrix();
    if (antes > 0) {
      // Os sprites pedidos antes do crescimento ainda serão desenhados neste quadro.
      // O resize atualiza as UVs dos recortes sem invalidar a fonte já entregue ao Pixi.
      this.fonte.source.resize(this.tela.width, this.tela.height);
      this.ultimoDesenhoMs = -Infinity;
    }
  }

  private recorte(vaga: number): Texture {
    const x = (vaga % COLUNAS) * this.quadroL;
    const y = Math.floor(vaga / COLUNAS) * this.quadroA;
    return new Texture({ source: this.fonte.source, dynamic: true, frame: new Rectangle(x, y, this.quadroL, this.quadroA) });
  }

  /** A base não inclui armas e peças geradas ao vestir. O atlas continua até os materiais estarem prontos. */
  private async aquecerEquipamento(a: NoAtlas): Promise<void> {
    a.ator.raiz.visible = false;
    a.preparando = true;
    try {
      await this.renderer.compileAsync(a.ator.raiz, this.camera, this.cena);
    } catch {
      // Se a pré-compilação falhar, deixar o desenho normal tentar, como no aquecimento da base.
    } finally {
      a.preparando = false;
    }
  }

  /** O quadro do personagem (null enquanto o modelo carrega: o atlas continua). */
  pedir(p: PedidoVivo, lugar?: LugarDoVivo): QuadroVivo | null {
    if (this.destruido) return null;
    const base = this.elenco.base(p.modelo);
    if (!base) return null;
    let a = this.atores.get(p.id);
    // 22/11/2026 (D-202): o palco passa de cena em cena, e os ids se repetem entre as salas: outro modelo, outro ator.
    if (a && a.ator.base !== base) { this.soltarAtor(p.id, a); a = undefined; }
    if (!a) {
      a = this.novoNoAtlas(base);
      this.atores.set(p.id, a);
      this.elenco.vestir(a.ator, p);
      if (a.ator.extras.length) void this.aquecerEquipamento(a);
    }
    a.semPedido = 0;
    if (a.preparando) return null;
    if (!a.pedido) this.ultimoDesenhoMs = -Infinity;
    a.pedido = lugar?.travessia ? { ...p, travessia: lugar.travessia } : p;
    this.pedidos++;
    const classe = CLASSES[p.modelo];
    return {
      textura: a.textura,
      ancoraX: 0.5,
      ancoraY: (QA - BAIXO) / QA,
      escala: 1 / this.resolucao,
      topo: ((classe?.altura ?? 1.14) + (classe?.elevacao ?? 0) * 1.15) * CELULA_PX, // quem flutua tem o topo mais alto (06/11/2026)
    };
  }

  /** Um ator novo do elenco, na primeira vaga livre do atlas (o atlas cresce uma linha quando enche). */
  private novoNoAtlas(base: NonNullable<ReturnType<ElencoVivo['base']>>): NoAtlas {
    const ator = this.elenco.novoAtor(base);
    if (this.livres.length === 0) this.dimensionar(this.linhas + 1);
    const vaga = this.livres.shift() ?? 0;
    return { ator, preparando: false, vaga, textura: this.recorte(vaga), pedido: null, semPedido: 0 };
  }

  /** Desenha, numa passada só, todos os personagens pedidos neste quadro. */
  desenhar(): void {
    if (this.destruido) return;
    if (this.intervaloMs > 0 && performance.now() - this.ultimoDesenhoMs < this.intervaloMs - 4) return;
    this.ultimoDesenhoMs = performance.now();
    for (const [id, a] of this.atores) {
      if (a.semPedido++ > ESQUECER_APOS) this.soltarAtor(id, a);
    }
    if (this.pedidos === 0) return;
    this.pedidos = 0;
    for (const a of this.atores.values()) {
      const p = a.pedido;
      a.ator.raiz.visible = p !== null && a.semPedido <= 1;
      if (!p || !a.ator.raiz.visible) continue;
      const col = a.vaga % COLUNAS;
      const lin = Math.floor(a.vaga / COLUNAS);
      this.origem.copy(this.direita).multiplyScalar(col * QL).addScaledVector(this.cima, -lin * QA);
      this.elenco.atualizar(a.ator, p, this.origem);
    }
    this.renderer.render(this.cena, this.camera);
    this.fonte.source.update();
  }

  /**
   * O retrato dos menus (04/11/2026, marco 37): o mesmo modelo do jogo, sozinho, de corpo inteiro em perspectiva e a
   * três quartos, na resolução pedida. Espera o modelo carregar; null se ele não existir ou falhar.
   */
  private retratoEmCache: { chave: string; ator: NoAtlas } | null = null;

  private async baseDoRetrato(p: PedidoVivo) {
    let base = this.elenco.base(p.modelo);
    for (let i = 0; !base && i < 600 && this.elenco.carregando(p.modelo) && !this.destruido; i++) {
      await new Promise((r) => setTimeout(r, 50));
      base = this.elenco.base(p.modelo);
    }
    if (p.pecas.capa) await this.elenco.estampas.carregar(p.pecas.capa)?.pronta;
    await Promise.all(Object.values(p.desenhos ?? {}).map(async id => { await this.elenco.estampas.ilustracao(id)?.pronta; }));
    if (p.pecas.corpo) await this.elenco.estampas.couraca(p.pecas.corpo.split('.')[1] ?? '')?.pronta;
    if (!base || this.destruido) return null;
    return base;
  }

  /** Usa o contexto dos retratos e um esqueleto independente, sem alterar o retrato em cache. */
  async atorDeOficina(p: PedidoVivo) {
    const base = await this.baseDoRetrato(p);
    if (!base) return null;
    const ator = this.elenco.novoAtor(base);
    ator.raiz.removeFromParent();
    this.elenco.vestir(ator, p);
    const repouso = base.clipes.get('Idle_Loop');
    if (repouso) ator.mixer.clipAction(repouso).play();
    return {
      ator, renderer: this.renderer, ambiente: this.cena.environment,
      posar: () => {
        if (repouso) ator.mixer.setTime(p.tempoMs/1000);
        else this.elenco.posar(ator,p);
        ator.guia?.(p, performance.now(), 0);
      },
      destruir: () => { this.elenco.soltar(ator); },
    };
  }

  async retrato(p: PedidoVivo, largura: number, altura: number, giro = -0.42, saida = document.createElement('canvas')): Promise<HTMLCanvasElement | null> {
    const base = await this.baseDoRetrato(p);
    if (!base) return null;
    const chave = JSON.stringify(p);
    if (this.retratoEmCache?.chave !== chave) {
      this.liberarRetrato();
      const ator = this.novoNoAtlas(base);
      this.elenco.vestir(ator.ator,p);
      this.elenco.posar(ator.ator,p);
      CLASSES[p.modelo]?.aoPosar?.(ator.ator.raiz, p, null);
      if (ator.ator.vento) ventoParado(ator.ator.vento.u);
      this.retratoEmCache = {chave, ator};
    }
    const a = this.retratoEmCache.ator.ator;
    for (const outro of this.atores.values()) outro.ator.raiz.visible = false;
    this.cena.add(a.raiz);
    a.raiz.position.set(0, CLASSES[p.modelo]?.elevacao ?? 0, 0);
    a.raiz.rotation.y = giro;
    a.guia?.(p, performance.now(), giro);
    // Marco 63 (D-239): na foto, o Núcleo fica parado ao lado do ombro e gira junto com o Artífice.
    if (p.arma && ehNucleo(p.arma.modelo)) flutuarNucleos(a.raiz, a.extras, p, (0.6 - giro) / 1.1);
    if (a.bainha) a.bainha.arma.quaternion.copy(a.bainha.pega);
    if (a.emPe.length || a.bainha) this.elenco.endireitar(a,p);
    const alto = ((CLASSES[p.modelo]?.altura ?? 1.14) + (CLASSES[p.modelo]?.elevacao ?? 0)) * (p.modelo.startsWith('skin:') ? 1.22 : 1);
    this.renderer.setSize(largura, altura, false);
    this.renderer.render(this.cena, cameraDoRetrato(alto, largura/altura, peloGolpe(p.estado) || p.estado.endsWith('onjurar')));
    if (saida.width !== largura) saida.width = largura;
    if (saida.height !== altura) saida.height = altura;
    const ctx = saida.getContext('2d');
    ctx?.clearRect(0,0,largura,altura);
    ctx?.drawImage(this.tela, 0, 0);
    a.raiz.removeFromParent();
    this.renderer.setSize(COLUNAS * this.quadroL, this.linhas * this.quadroA, false);
    return saida;
  }

  private liberarRetrato(): void {
    const a = this.retratoEmCache?.ator;
    if (!a) return;
    this.elenco.soltar(a.ator);
    a.textura.destroy(false);
    this.livres.push(a.vaga);
    this.retratoEmCache = null;
  }

  /** Tira o ator do palco e libera a vaga dele no atlas. */
  private soltarAtor(id: string, a: NoAtlas): void {
    this.elenco.soltar(a.ator);
    a.textura.destroy(false);
    this.livres.push(a.vaga);
    this.atores.delete(id);
  }

  /** D-202: o palco compartilhado (palco-compartilhado.ts) só volta a ser usado se não foi destruído. */
  get ativo(): boolean { return !this.destruido; }

  destruir(): void {
    this.destruido = true;
    this.liberarRetrato();
    for (const [id, a] of this.atores) this.soltarAtor(id, a);
    this.fonte.destroy(true);
    this.elenco.destruir();
    this.cena.environment?.dispose();
    this.renderer.dispose();
  }
}
