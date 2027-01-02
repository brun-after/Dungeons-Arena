// O elenco vivo (09/12/2026, D-220): a parte do personagem em tempo real que não depende do atlas, tirada de
// palco-vivo.ts (o teto de linhas): carregar e aquecer cada modelo, montar a base (os clipes, as peças), criar o ator,
// vestir, posar, inclinar e endireitar as armas. O palco vivo (o atlas dos jogadores) e a cena 3D do protótipo
// (render/cena3d/atores3d.ts) usam o mesmo elenco: lá cada ator vai para a vaga do atlas; aqui, para o lugar dele.

import { posarNaBorda } from './pose-relevo';
import { vestirGolem } from './golem-vivo';
import { KINGMACHINA } from './kingmachina';
import { posarArtifice, Propulsores } from './propulsores-artifice';
import { posarDeslize } from './pose-deslize';
import { ajustarPecaDruida, prepararDruidaHumano } from './druida/humano';
import { ajustarClipe } from './druida/ossos';
import { desenhoDeAljava, instrumentoDoDesenho } from '../../data/instrumentos';
import { animarFlechaDaAljava, tocarTrompa } from './gesto-das-reliquias';
import * as THREE from 'three';
import { EstampasDeCapa } from './estampas-de-capa';
import { AcervoEquipado } from './acervo-equipado';
import { pecaIlustrada } from './peca-ilustrada';
import { CICLO_MS, CLIPES_DO_MOVIMENTO, GOLPES, PREPARO_DA_MAGIA, VARIACOES } from './clipes-de-combate';
import { espelharBracos } from './espelhar-bracos';
import { posarSaque, type Bainha } from './saque-secundario';
import { animarInstrumento } from './instrumentos-de-classe';
import { vestirGuia } from './tomo-guia';
import { adicionarVooArcano } from './voo-arcano';
import { armarAtor } from './armas-do-ator';
import { chaveDaOmbreira, ehOmbreira, montarOmbreira } from './ombreira-no-braco';
import { Liquidos, VIDRO_ALQUIMICO } from './retorta-viva';
import { AcervoDaRetorta } from './materia-retorta';
import { retortaAtiva, SinaisDaRetorta } from './sinais-retorta';
import { golpearComArma, repousarArma, type ArmaEmPe } from './manejo/golpe-com-a-arma';
import { posarBracoDeApoio, animarEmpunhadura, faseDoGesto, gestoDoPedido, posarGesto } from './gesto-da-arma';
import { abrirFolio } from './folio-equipado';
import { dividirEsqueletos } from './esqueletos';
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { posarNaSela } from './sela';
import { clipesDoBebedor, golpesExtras, noEsqueletoDaBiblioteca, REACOES } from './golpes-extras';
import { poseDoBebedor } from './vazio/pose';
import { CorrentesDoVazio } from './vazio/correntes';
import { fundirEmEtapas, malhasDe, type MalhaFundida } from './fundir-pecas';
import { medirModelo } from './medida-da-pele';
import { clipesComuns } from './clipes-comuns';
import { animacoesEmFatias, ModelosGlb } from './modelos-glb';
import { concluir, respirar, type Etapas } from './montagem-em-fatias';
import { BATIDA_DO_VOO_MS, FRACAO_PLANAR, fracaoDaVolta, peloGolpe, SEM_PASSO, PERFIL_PADRAO, PERFIS_DE_GOLPE, progressoDoGolpe, semAVolta, voltaDoGolpe, type PerfilDoGolpe } from '../quadros-personagem';
const saida = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 2;
import { ehNucleo, PECAS_DE_ARMADURA } from '../equipamento-3d';
import { flutuarNucleos } from './nucleos-do-artifice';
import { definirDetalhe, type PecaSombria } from './armaduras-sombrias';
import { encaixeDaCabeca, grauDaChave, montarVesteViva, realcar } from './vestes-vivas';
import { aplicarVento, avancarVento, novoEstadoDeVento, novosUniformes, type EstadoDoVento, type UniformesDeVento } from './skin-pano';
import { CLASSES, noLugar, recortar, URLS_DOS_MODELOS as URLS, type Classe, type PedidoVivo } from './classes-vivas';
import { ehCriaturaViva } from './chefes-vivos';

/** O detalhe das peças torneadas: a 48 px × dpr, um terço dos segmentos do atlas basta. */
const DETALHE = 0.4;

/** O modelo de referência de uma classe: o rig, os clipes e as peças já fundidas por grau. */
export interface Base {
  nome: string;
  modelo: THREE.Object3D;
  escala: number;
  largura: number;
  clipes: Map<string, THREE.AnimationClip>;
  pernas: Map<string, THREE.AnimationClip>;
  tronco: Map<string, THREE.AnimationClip>;
  nomesDosOssos: string[];
  /** As peças já montadas (`null`: a peça não existe no kit). */
  pecas: Map<string, PecaFundida | null>;
  /** 09/11/2026 (D-144): monta uma peça de armadura quando alguém a veste pela primeira vez. */
  montarPeca: (chave: string) => PecaFundida | null;
}
export interface PecaFundida {
  malhas: MalhaFundida[];
  tecido: THREE.Material | null;
  calca: THREE.Material | null;
  esconder: RegExp | null;
}
const semMalhas = (r: PecaSombria): Omit<PecaFundida, 'malhas'> => ({ tecido: r.tecido ?? null, calca: r.calca ?? null, esconder: r.esconder ? new RegExp(r.esconder) : null });
export interface Ator {
  guia?: ReturnType<typeof vestirGuia>;
  forja?: import('../cena3d/transformacao3d').Transformacao3d;
  sinaisRetorta?: SinaisDaRetorta;
  liquidos?: Liquidos;
  bainha: Bainha | null;
  base: Base;
  raiz: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  ossos: THREE.Bone[];
  esqueleto: THREE.Skeleton;
  /** 27/12/2026 (D-257): os do corpo do modelo, um por conjunto de ossos (o de cima é o das peças vestidas). */
  doModelo: readonly THREE.Skeleton[];
  roupa: string;
  extras: THREE.Object3D[];
  /** As armas em pé e o giro delas no corpo (refeito a cada quadro, depois da pose). */
  folios: THREE.Group[];
  emPe: ArmaEmPe[];
  originais: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  /** 24/12/2026 (D-244): o corpo que a roupa esconde, com as peças que o cobrem, e as peças que são o próprio corpo. */
  cobertas: Map<THREE.Mesh, readonly THREE.Mesh[]>;
  doCorpo: Set<THREE.Mesh>;
  /** O vento do pano da skin: os uniformes do ator, o estado da mola; `panos` são os materiais clonados com ele. */
  vento: { u: UniformesDeVento; estado: EstadoDoVento } | null;
  panos: THREE.Material[];
  propulsores?: Propulsores;
  correntes?: CorrentesDoVazio;
  vagas: number;
}

/** Como a cena 3D prepara os modelos (render/cena3d/fila-de-programas.ts). O atlas dos retratos não tem fila. */
export interface PreparoDoElenco {
  aquecer: (base: Base) => Promise<void>;
  /** Resolve quando o jogo não estiver travando. */
  calma: () => Promise<void>;
}

export class ElencoVivo {
  private acervoRetorta?: AcervoDaRetorta;
  readonly estampas: EstampasDeCapa;
  private readonly acervo = new AcervoEquipado(id => this.estampas.ilustracao(id)?.textura);
  private readonly bases = new Map<string, Base | 'carregando' | 'falhou'>();
  private readonly modelos = new ModelosGlb();
  /** D-202: os modelos prontos com os shaders ainda compilando em paralelo (até lá, o atlas desenha). */
  private readonly aquecendo = new Set<string>();
  private destruido = false;

  /** 24/12/2026 (D-244): na cena 3D, `preparo` põe os shaders do modelo na fila de todos e segura a montagem nas travadas. */
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly cena: THREE.Scene, private readonly camera: THREE.Camera, private readonly detalhe = DETALHE, private readonly preparo?: PreparoDoElenco) {
    this.estampas = new EstampasDeCapa(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));
  }

  /** O estado de cada modelo (diagnóstico). */
  estados(): Record<string, string> {
    const bases: Record<string, string> = {};
    for (const [n, b] of this.bases) bases[n] = typeof b === 'string' ? b : 'pronto';
    return bases;
  }

  /** O modelo ainda está carregando ou compilando? */
  carregando(modelo: string): boolean {
    return this.bases.get(modelo) === 'carregando' || this.aquecendo.has(modelo);
  }

  /** Há modelo em tempo real para a classe? */
  suporta(modelo: string): boolean {
    const c = Object.hasOwn(CLASSES, modelo) ? CLASSES[modelo] : undefined;
    return !!c && (!!c.proc || Object.keys(URLS).some((u) => u.endsWith(`/${c.glb}.glb`)));
  }

  /** `deUmaVez`: monta sem ceder a vez aos quadros (o corpo de quem joga, atrás da tela de carregamento). */
  base(modelo: string, deUmaVez = false): Base | null {
    const b = this.bases.get(modelo);
    if (b && b !== 'carregando' && b !== 'falhou') return this.aquecendo.has(modelo) ? null : b;
    if (b) return null;
    const classe = Object.hasOwn(CLASSES, modelo) ? CLASSES[modelo] : undefined;
    if (classe?.proc) {
      // 25/12/2026 (D-245): as comuns de O Último Sino chegam em bando e também saem com menos segmentos que no atlas.
      // 27/12/2026 (D-256): e os dragões, que levam no jogo cerca de metade dos triângulos do retrato.
      const leve = /^(forma[:_]|sino_|chefe:dragao_)/.test(modelo);
      if (leve) definirDetalhe(this.detalhe);
      try {
        const { grupo, animacoes } = classe.proc();
        this.bases.set(modelo, this.aquecer(concluir(this.montarBase(modelo, classe, grupo, animacoes))));
      } finally {
        if (leve) definirDetalhe(1);
      }
      return null;
    }
    const url = classe && Object.entries(URLS).find(([c]) => c.endsWith(`/${classe.glb}.glb`))?.[1];
    if (!url) {
      this.bases.set(modelo, 'falhou');
      return null;
    }
    this.bases.set(modelo, 'carregando');
    // Junto com o modelo, e não depois dele. Se falhar, quem avisa é a leitura do modelo.
    clipesComuns(deUmaVez ? undefined : animacoesEmFatias).catch(() => undefined);
    void url()
      .then((u) => Promise.all([this.modelos.ler(u, deUmaVez), modelo === 'skin:necromante-vazio' ? clipesDoBebedor() : golpesExtras()]))
      .then(async ([g, extras]) => {
        // 12/12/2026: mais a volta dos golpes e as reações (golpes-extras.ts), no mesmo esqueleto.
        const nomes = new Set(g.animacoes.map((c) => c.name));
        const todos = noEsqueletoDaBiblioteca(g.cena) ? [...g.animacoes, ...extras.filter((c) => !nomes.has(c.name))] : g.animacoes;
        // 24/12/2026 (D-240 e D-241): a veste do servo do Necromante levava 0,4 s numa tarefa só; um quadro cabe entre as etapas.
        const montagem = this.montarBase(modelo, classe, g.cena, todos);
        for (;;) {
          if (!deUmaVez) {
            await respirar();
            await this.preparo?.calma();
          }
          if (this.encerrado()) return;
          const etapa = montagem.next();
          if (!etapa.done) continue;
          this.bases.set(modelo, this.aquecer(etapa.value));
          return;
        }
      })
      .catch(() => {
        this.bases.set(modelo, 'falhou');
      });
    return null;
  }

  /**
   * 22/11/2026 (D-202): compila os shaders do modelo em paralelo (KHR_parallel_shader_compile) antes do primeiro quadro
   * dele. Compilados no meio do quadro, a criatura nunca vista (as das Ruínas do Norte) parava a troca de região.
   */
  private aquecer(base: Base): Base {
    this.aquecendo.add(base.nome);
    const fim = () => { this.aquecendo.delete(base.nome); };
    (this.preparo?.aquecer(base) ?? this.renderer.compileAsync(base.modelo, this.camera, this.cena)).then(fim, fim);
    return base;
  }

  /** Lido de novo depois de cada espera: a cena pode ter acabado no meio dela. */
  private encerrado(): boolean { return this.destruido; }

  /** A base do modelo, com a veste da classe esculpida e fundida, em etapas. */
  private *montarBase(nome: string, classe: Classe, modelo: THREE.Object3D, brutas: THREE.AnimationClip[]): Etapas<Base> {
    // Marco 61 (D-223): a postura da quimera do Druida vai nos clipes antes de tudo (as peças assentam nela).
    const postura = classe.postura;
    const animacoes = postura ? brutas.map((c) => ajustarClipe(c, postura)) : brutas;
    const clipes = new Map(animacoes.map((c) => [c.name, /^(Sword|Melee|Punch|Shield|TreeChopping|OverhandThrow)/.test(c.name) ? noLugar(c) : c]));
    adicionarVooArcano(nome, clipes);
    const mixer = new THREE.AnimationMixer(modelo);
    const parado = clipes.get(classe.clipes.parado);
    if (parado) {
      mixer.clipAction(parado).play();
      mixer.setTime(0);
    }
    const caixa = medirModelo(modelo);
    // As formas voadoras incluem a distância do chão. A envergadura também limita o tamanho.
    const forma = nome.startsWith('forma:') || nome.startsWith('forma_');
    const medida = forma ? Math.max(caixa.max.y, (caixa.max.x-caixa.min.x)*0.72, (caixa.max.z-caixa.min.z)*0.87) : caixa.max.y - caixa.min.y;
    const escala = classe.escala ?? classe.altura / (medida || 1);
    for (const m of malhasDe(modelo)) {
      m.frustumCulled = false;
      // O chefe recolore o rig do monstro de origem (a cópia do material vale para todos os atores).
      for (const [chave, cor] of Object.entries(classe.tingir ?? {})) {
        const trocar = (x: THREE.Material) => {
          if (!x.name.includes(chave) || !(x instanceof THREE.MeshStandardMaterial)) return x;
          const novo = x.clone();
          novo.color.setHex(cor);
          return novo;
        };
        m.material = Array.isArray(m.material) ? m.material.map(trocar) : trocar(m.material);
      }
    }
    const nomesDosOssos: string[] = [];
    modelo.traverse((o) => {
      if (o instanceof THREE.Bone) nomesDosOssos.push(o.name);
    });
    // As peças: montadas no modelo de referência em repouso, já na escala do jogo. 09/11/2026 (D-144): só quando
    // alguém veste cada uma (antes, as 36 peças de todos os graus saíam juntas e o jogo travava quando chegava um
    // jogador de uma classe ainda não vista; o ping medido subia junto).
    const ossos = { modelo, get: (n: string) => modelo.getObjectByName(n) as THREE.Bone | undefined };
    const emRepouso = <T>(montar: (inverso: THREE.Matrix4) => T): T => {
      if (parado) {
        mixer.clipAction(parado).play();
        mixer.setTime(0);
      }
      modelo.scale.set(escala * classe.largura, escala, escala * classe.largura);
      modelo.updateMatrixWorld(true);
      definirDetalhe(this.detalhe);
      try {
        return montar(modelo.matrixWorld.clone().invert());
      } finally {
        definirDetalhe(1);
        mixer.stopAllAction();
        modelo.scale.setScalar(1);
        modelo.updateMatrixWorld(true);
      }
    };
    const fundida = (r: PecaSombria, inverso: THREE.Matrix4): PecaFundida => ({
      malhas: concluir(fundirEmEtapas(r.extras, nomesDosOssos, inverso)),
      ...semMalhas(r),
    });
    /** Cada etapa acha os ossos no repouso, e entre elas o modelo volta à pose dele. */
    const emEtapas = function* <T>(comecar: (inverso: THREE.Matrix4) => Etapas<T>): Etapas<T> {
      let etapas: Etapas<T> | undefined;
      for (;;) {
        const r = emRepouso((inverso) => (etapas ??= comecar(inverso)).next());
        if (r.done) return r.value;
        yield;
      }
    };
    const pecas = new Map<string, PecaFundida | null>();
    let encaixe: THREE.Matrix4 | null | undefined, gola: THREE.Matrix4 | null | undefined;
    const montarPeca = (chave: string): PecaFundida | null => {
      const pronta = pecas.get(chave);
      if (pronta !== undefined) return pronta;
      // Marco 46 (D-189): a peça do propósito (o kit), com o estilo e a marca; a chave diz tudo.
      const f = emRepouso((inverso) => {
        if (chave.startsWith('cabeca|') && encaixe === undefined) encaixe = encaixeDaCabeca(ossos, modelo);
        if (chave.startsWith('cabeca|') && chave.includes('capuz') && gola === undefined) gola = encaixeDaCabeca(ossos, modelo, 'spine_03');
        const v = montarOmbreira(ossos, chave) ?? pecaIlustrada(this.acervo, ossos, chave, encaixe, gola) ?? montarVesteViva(ossos, chave, encaixe);
        if (v && nome === 'aventureiro') ajustarPecaDruida(ossos, chave, v);
        return v ? fundida(v, inverso) : null;
      });
      pecas.set(chave, f);
      return f;
    };
    mixer.stopAllAction();
    modelo.updateMatrixWorld(true);
    if (nome === 'aventureiro') emRepouso(() => {
      encaixe = encaixeDaCabeca(ossos, modelo);
      prepararDruidaHumano(ossos, modelo, encaixe);
    });
    const veste = classe.veste;
    if (veste) {
      yield;
      const esculpida = yield* emEtapas(function* () {
        const r = veste(ossos);
        return 'next' in r ? yield* r : r;
      });
      yield;
      const malhas = yield* emEtapas((inverso) => fundirEmEtapas(esculpida.extras, nomesDosOssos, inverso));
      pecas.set('veste', { malhas, ...semMalhas(esculpida) });
      yield;
    }
    return {
      nome, modelo, escala, largura: classe.largura, clipes, nomesDosOssos, pecas, montarPeca,
      pernas: new Map(animacoes.map((c) => [c.name, recortar(c, true)])),
      tronco: new Map(animacoes.map((c) => [c.name, recortar(c, false)])),
    };
  }

  novoAtor(base: Base): Ator {
    const raiz = clonarComEsqueleto(base.modelo);
    const doModelo = dividirEsqueletos(raiz);
    raiz.scale.set(base.escala * base.largura, base.escala, base.escala * base.largura);
    const ossos = base.nomesDosOssos.map((n) => raiz.getObjectByName(n) as THREE.Bone);
    const mixer = new THREE.AnimationMixer(raiz);
    // O esqueleto das peças: o inverso de cada osso tirado em repouso, com a raiz na origem.
    const parado = base.clipes.get(CLASSES[base.nome]?.clipes.parado ?? '') ?? base.clipes.values().next().value;
    if (parado) {
      mixer.clipAction(parado).play();
      mixer.setTime(0);
    }
    raiz.updateMatrixWorld(true);
    const esqueleto = new THREE.Skeleton(ossos);
    mixer.stopAllAction();
    this.cena.add(raiz);
    const originais = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    for (const m of malhasDe(raiz)) originais.set(m, m.material);
    return { base, raiz, mixer, ossos, esqueleto, doModelo, roupa: '', bainha: null, extras: [], folios: [], emPe: [], originais, cobertas: new Map(), doCorpo: new Set(), vento: null, panos: [], vagas: 0 };
  }

  /** Veste as peças e as armas do pedido (só quando mudam). */
  vestir(a: Ator, p: PedidoVivo): void {
    const roupa = JSON.stringify([p.pecas, p.desenhos, p.acabamentos, p.arma, p.secundaria, p.grauDoApoio, p.realce]);
    if (a.roupa === roupa) return;
    if (a.forja) {
      a.forja.destruir();
      delete a.forja;
    }
    a.roupa = roupa;
    for (const x of a.extras) x.removeFromParent();
    a.extras = [];
    a.cobertas.clear();
    a.doCorpo.clear();
    a.emPe = [];
    a.bainha = null;
    a.folios = [];
    for (const x of a.panos) x.dispose();
    a.panos = [];
    delete a.liquidos;
    a.vento = null;
    for (const [m, mat] of a.originais) {
      m.material = mat;
      m.visible = true;
    }
    // Em repouso, na origem: o bind das peças casa com o do modelo de referência.
    const pos = a.raiz.position.clone();
    const rot = a.raiz.rotation.y;
    a.raiz.position.set(0, 0, 0);
    a.raiz.rotation.y = 0;
    a.raiz.updateMatrixWorld(true);
    const vestidas: [string, boolean][] = PECAS_DE_ARMADURA.flatMap((peca) => {
      const veste = p.pecas[peca];
      return veste === undefined ? [] : [[`${peca}|${veste}|${p.desenhos?.[peca] ?? ''}`, peca === 'corpo'] as [string, boolean]];
    });
    if (a.base.pecas.get('veste')) vestidas.push(['veste', true]);
    for (const slot of ['anel','amuleto'] as const) if (p.desenhos?.[slot]) vestidas.push([slot+'||'+p.desenhos[slot],false]);
    const aljava = desenhoDeAljava(p.desenhos?.arma_secundaria) ? p.desenhos?.arma_secundaria : undefined;
    if (aljava && !instrumentoDoDesenho(aljava)) vestidas.push(['aljava||'+aljava,false]);
    const braco = p.arma ?? CLASSES[p.modelo]?.arma; // D-215: a ombreira do Alquimista é vestida no braço, não segurada
    if (braco && ehOmbreira(braco.modelo)) vestidas.push([chaveDaOmbreira(braco.modelo, braco.grau), false]);
    for (const [chave, doCorpo] of vestidas) {
      const f = a.base.montarPeca(chave);
      if (!f) continue;
      const postas: THREE.Mesh[] = [];
      for (const { geometria, material } of f.malhas) {
        // o pano da skin leva o vento do ator (um clone do material, com os uniformes dele); D-189: o realce do grau e do elemento
        let mat = realcar(material, grauDaChave(chave), p.realce, a.panos);
        if (material === VIDRO_ALQUIMICO) {
          if (!a.liquidos) {
            a.liquidos = new Liquidos();
            a.panos.push(a.liquidos.material);
          }
          mat = a.liquidos.material;
        }
        if (mat instanceof THREE.MeshStandardMaterial && typeof mat.userData.couraca === 'string') this.estampas.aplicar(mat.userData.couraca, mat);
        if (material.userData.vento) {
          a.vento ??= { u: novosUniformes(), estado: novoEstadoDeVento() };
          mat = aplicarVento(mat, a.vento.u);
          if (material.userData.capaExterior && p.pecas.capa && mat instanceof THREE.MeshStandardMaterial) {
            this.estampas.aplicar(p.pecas.capa, mat);
          }
          a.panos.push(mat);
        }
        const s = new THREE.SkinnedMesh(geometria, mat);
        if (material.name === 'braco-kingmachina') s.name = material.name;
        s.frustumCulled = false;
        // 24/12/2026 (D-241): sem ela, o three a mede vértice a vértice no primeiro desenho de cada ator.
        if (geometria.boundingSphere) s.boundingSphere = geometria.boundingSphere.clone();
        a.raiz.add(s);
        s.updateMatrixWorld(true);
        s.bind(a.esqueleto, s.matrixWorld);
        a.extras.push(s);
        postas.push(s);
      }
      // 24/12/2026 (D-244): a veste do chefe, da criatura, do NPC e do servo é o corpo deles; a armadura é a roupa por cima do corpo.
      const ehOCorpo = chave === 'veste' && (a.base.nome.includes(':') || ehCriaturaViva(a.base.nome));
      if (ehOCorpo) for (const s of postas) a.doCorpo.add(s);
      for (const m of a.originais.keys()) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        if (f.esconder && (f.esconder.test(m.name) || mats.some((x) => f.esconder?.test(x.name)))) {
          m.visible = false;
          if (!ehOCorpo && postas.length > 0) a.cobertas.set(m, [...(a.cobertas.get(m) ?? []), ...postas]);
        }
        else if (f.tecido && doCorpo && /_Body|_Arms|Bracer/.test(m.name) && mats.some((x) => x.name.includes('Ranger') || x.name.includes('Peasant'))) m.material = f.tecido;
        else if (f.calca && doCorpo && /_Legs|_Feet/.test(m.name)) m.material = f.calca;
      }
    }
    armarAtor(this.acervo,a,p,CLASSES[p.modelo]?.arma ?? null,!!aljava);
    if (p.modelo === 'skin:mago-guia') a.guia = vestirGuia(a, p);
    a.raiz.position.copy(pos);
    a.raiz.rotation.y = rot;
  }

  /**
   * Marco 40 (13/11/2026): o voo deitado (o nado da UAL) afunda no chão; quanto subir para o corpo todo ficar acima dele
   * (o osso mais baixo, mais a espessura do corpo). A altura do voo vem do desenho (corpo-movimento.ts).
   */
  private acimaDoChao(a: Ator): number {
    a.raiz.updateMatrixWorld(true);
    let menor = Infinity;
    // A árvore já foi atualizada acima. A translação Y fica na coluna de posição da matriz.
    for (const o of a.ossos) menor = Math.min(menor, o.matrixWorld.elements[13]);
    return Number.isFinite(menor) ? Math.max(0, a.raiz.position.y - menor) + 0.1 : 0;
  }

  /** Posa o ator no estado do pedido. */
  posar(a: Ator, p: PedidoVivo): void {
    a.liquidos?.atualizar(p.retorta, p.instanteRetorta?.uso ?? p.instanteRetorta?.ultimate);
    const classe = CLASSES[p.modelo];
    if (!classe) return;
    if (p.travessia && p.estado === 'saltar' && posarNaBorda(a.mixer, a.base.clipes, classe.clipes.parado, p.travessia)) return;
    const base = p.estado === 'andarGolpe' ? 'golpe' : p.estado === 'andarConjurar' ? 'conjurar' : p.estado;
    const doMovimento = classe.voo && p.estado === 'correr' ? undefined : CLIPES_DO_MOVIMENTO[p.estado]?.find((n) => a.base.clipes.has(n)); // quem voa não corre
    const reserva = SEM_PASSO[p.estado];
    const daClasse = doMovimento ?? (base in classe.clipes ? classe.clipes[base as keyof Classe['clipes']] : reserva in classe.clipes ? classe.clipes[reserva as keyof Classe['clipes']] : classe.clipes.parado);
    const g = p.golpe;
    const deGolpe = peloGolpe(p.estado);
    // O golpe: a variação da vez entre as que o modelo tem; a magia prepara com as mãos subindo.
    const gesto = deGolpe || base==='conjurar' ? gestoDoPedido(p) : undefined;
    const opcoes = (gesto && a.base.clipes.has(gesto[0]) ? [gesto[0]] : GOLPES[p.estado] ?? (base === 'golpe' ? VARIACOES[daClasse] : undefined) ?? [daClasse]).filter((n) => a.base.clipes.has(n));
    const preparaMagia = !deGolpe && base === 'conjurar' && g?.preparo != null && a.base.clipes.has(PREPARO_DA_MAGIA);
    const nome = preparaMagia ? PREPARO_DA_MAGIA : deGolpe && opcoes.length > 0 ? (opcoes[(g?.variacao ?? 0) % opcoes.length] ?? daClasse) : daClasse;
    // 12/12/2026: depois do seguimento, a volta do autor (o `_Rec` do golpe), quando o modelo a tem.
    const doPerfil = PERFIS_DE_GOLPE[nome] ?? PERFIL_PADRAO;
    const perfil = doPerfil.volta && !a.base.clipes.has(doPerfil.volta.clipe) ? semAVolta(doPerfil) : doPerfil;
    const fVolta = deGolpe && g ? fracaoDaVolta(perfil, g.desdeMs, g.comPreparo) : null;
    const tocado = fVolta !== null && perfil.volta ? perfil.volta.clipe : nome;
    const clipe = a.base.clipes.get(tocado);
    a.mixer.stopAllAction();
    if (!clipe) return;
    const passo = p.estado.startsWith('andar') ? classe.passada ?? 1 : 1;
    const ciclo = preparaMagia || deGolpe ? undefined : (CICLO_MS[p.estado] ?? Number.NaN) * passo || undefined;
    const bebedor = p.modelo === 'skin:necromante-vazio' ? poseDoBebedor(p) : null;
    const tempo = (c: THREE.AnimationClip, ms: number | undefined) => {
      if (bebedor) return Math.min(c.duration - 1e-3, bebedor.clipe * c.duration);
      if (p.estado === 'morte') return Math.min(c.duration - 1e-3, (p.tempoMs / (ms ?? 660)) * c.duration);
      if (p.estado === 'voar') return Math.min(1, Math.max(0, p.tempoMs) / BATIDA_DO_VOO_MS) * FRACAO_PLANAR * c.duration;
      if (preparaMagia) return Math.min(c.duration - 1e-3, saida(g.preparo ?? 0) * c.duration);
      if (deGolpe && g && fVolta !== null) return fVolta * c.duration;
      if (deGolpe && g) return progressoDoGolpe(perfil, g.preparo, g.desdeMs, g.comPreparo, g.conjuraMs) * c.duration;
      return ms !== undefined ? ((p.tempoMs % ms) / ms) * c.duration : Math.min(c.duration - 1e-3, p.fracao * c.duration);
    };
    const tocadas: THREE.AnimationAction[] = [];
    const tocar = (c: THREE.AnimationClip, t: number, peso = 1) => {
      const acao = a.mixer.clipAction(c);
      acao.reset();
      acao.play();
      acao.time = t;
      acao.setEffectiveWeight(peso);
      tocadas.push(acao);
    };
    // 26/12/2026 (D-252): a skin golpeia com a arma dela por cima da pose parada (ou do passo, andando).
    repousarArma(a, classe.manejo);
    if (p.manejo && classe.manejo) {
      const andar = p.estado.startsWith('andar') ? a.base.pernas.get(classe.clipes.andar) : undefined;
      const quieto = (andar ? a.base.tronco : a.base.clipes).get(classe.clipes.parado);
      if (andar) tocar(andar, ((p.tempoMs % (760 * passo)) / (760 * passo)) * andar.duration);
      if (quieto) tocar(quieto, ((p.tempoMs % 880) / 880) * quieto.duration);
      a.mixer.update(0);
      golpearComArma(a, p, classe.manejo, classe.glb, !!andar);
      return;
    }
    // A guarda: o golpe sai da pose parada no começo da carga e volta a ela no fim da volta (sem o estalo de trocar
    // de clipe; as espadadas da UAL começam e terminam com a espada em lugares diferentes).
    let guarda = 0;
    // O pé volta à pose apoiada antes de cada novo impulso do trampolim.
    if (p.estado === 'saltar' && p.quique !== undefined) guarda = 1 - p.quique;
    // 26/12/2026 (D-248): a forma que conjura em ciclo sai da pose parada no começo do preparo.
    if (base === 'conjurar' && !preparaMagia && classe.conjuraEmCiclo && g?.preparo != null) guarda = 1 - saida(Math.min(1, g.preparo / 0.3));
    else if ((deGolpe || preparaMagia) && g) {
      if (g.desdeMs === null) guarda = 1 - saida((g.preparo ?? 0) / 0.3);
      // A volta do autor já termina na guarda: só o fim dela se mistura com a pose parada (os pés e a empunhadura).
      else if (perfil.volta) guarda = fVolta === null ? 0 : Math.max(0, (fVolta - 0.72) / 0.28);
      else {
        const volta = voltaDoGolpe(perfil);
        const inicio = volta * 0.45;
        guarda = Math.min(1, Math.max(0, (g.desdeMs - inicio) / (volta * 0.55)));
      }
    }
    const parado = classe.clipes.parado;
    const tParado = (c: THREE.AnimationClip) => ((p.tempoMs % 880) / 880) * c.duration;
    if (p.estado === 'andarGolpe' || p.estado === 'andarConjurar') {
      const andar = a.base.pernas.get(classe.clipes.andar);
      const tronco = a.base.tronco.get(tocado);
      const troncoParado = a.base.tronco.get(parado);
      const fase = bebedor?.passo ?? (p.tempoMs % (760 * passo)) / (760 * passo);
      if (andar) tocar(andar, fase * andar.duration);
      if (tronco) tocar(tronco, tempo(clipe, ciclo), 1 - guarda);
      if (troncoParado && guarda > 0) tocar(troncoParado, tParado(troncoParado), guarda);
    } else {
      tocar(clipe, tempo(clipe, ciclo), 1 - guarda);
      const cParado = a.base.clipes.get(parado);
      if (cParado && guarda > 0 && cParado !== clipe) tocar(cParado, tParado(cParado), guarda);
    }
    if (!bebedor) this.reagir(a, p, deGolpe || preparaMagia || base === 'conjurar', tocadas, tocar);
    a.mixer.update(0);
    if (p.deslize && p.estado === 'parado') posarDeslize(a.ossos, p.deslize);
    if (a.bainha) a.bainha.arma.quaternion.copy(a.bainha.pega);
    for (const x of a.extras) {
      if (x.name === 'instrumento-de-classe') animarInstrumento(x,p,deGolpe || base==='conjurar');
      if (x.name === 'municao-da-aljava') animarFlechaDaAljava(x,p,deGolpe);
    }
    animarEmpunhadura(a.extras,p,deGolpe||base==='conjurar');
    if (g?.esquerda && (deGolpe || base === 'conjurar')) espelharBracos(a.esqueleto);
    if (gesto) posarGesto(a.ossos,p,gesto);
    posarBracoDeApoio(a.ossos,p,deGolpe || base === 'conjurar');
    // Sobre a pose amostrada neste quadro. Deixe o clipe controlar as mãos ao atacar.
    if (p.posturaGuerreiro !== undefined && (p.estado === 'parado' || p.estado === 'andar' || p.estado === 'correr')) {
      const postura = p.posturaGuerreiro;
      const direito = a.esqueleto.getBoneByName('upperarm_r');
      const esquerdo = a.esqueleto.getBoneByName('upperarm_l');
      const tronco = a.esqueleto.getBoneByName('spine_02');
      if (postura === 0) {
        direito?.rotateZ(-.27);
        tronco?.rotateY(-.11);
      } else if (postura === 1) {
        esquerdo?.rotateX(.35);
        a.esqueleto.getBoneByName('lowerarm_l')?.rotateZ(.42);
        direito?.rotateZ(-.12);
      } else {
        tronco?.rotateY(.19);
        direito?.rotateX(-.23);
        esquerdo?.rotateX(.19);
      }
    }
    if(a.folios.length) {
      const abertura=g?.desdeMs!=null ? Math.max(0,1-g.desdeMs/410) : Math.min(1,(g?.preparo ?? p.fracao)*1.8);
      const amplitude=0.80+0.15*Math.abs(gesto?.[4] ?? 0);
      for(const livro of a.folios) {
        const esquerda = livro.parent?.parent?.name === 'arma-equipada-l';
        const lendo = livro.userData.apoio ? base === 'conjurar' || gesto?.[0] === 'Spell_Simple_Shoot'
          : esquerda === !!g?.esquerda && (base === 'conjurar' || deGolpe);
        abrirFolio(livro, lendo ? amplitude*abertura : 0);
      }
    }
    if ((deGolpe || preparaMagia) && g) this.inclinar(a, g, PERFIS_DE_GOLPE[nome] ?? PERFIL_PADRAO, preparaMagia || nome.startsWith('Spell'));
    if (deGolpe || base === 'conjurar') tocarTrompa(a.esqueleto,a.raiz,p);
    if (p.modelo === 'skin:necromante-vazio') {
      a.correntes ??= new CorrentesDoVazio(a.raiz,a.esqueleto);
      a.correntes.posar(p);
    }
  }

  /**
   * 12/12/2026: quem apanha reage com o clipe do autor (no peito, na cabeça em golpes seguidos, o tranco no crítico),
   * por cima da pose: o peso dele cresce na hora e sai na segunda metade. Andando, só o tronco reage; golpeando ou
   * conjurando, não (o golpe não é interrompido na tela).
   */
  private reagir(a: Ator, p: PedidoVivo, ocupado: boolean, tocadas: THREE.AnimationAction[], tocar: (c: THREE.AnimationClip, t: number, peso: number) => void): void {
    const r = p.golpeado;
    if (!r || ocupado || p.estado === 'morte') return;
    const nome = r.forte ? REACOES.tranco : r.variacao % 2 ? REACOES.cabeca : REACOES.peito;
    const andando = p.estado.startsWith('andar') || p.estado === 'correr';
    const c = (andando ? a.base.tronco : a.base.clipes).get(nome);
    if (!c) return;
    const t = (r.desdeMs / 1000) * 1.15;
    if (t >= c.duration) return;
    const meio = c.duration * 0.5;
    const w = t < meio ? 1 : 1 - (t - meio) / (c.duration - meio);
    for (const acao of tocadas) acao.setEffectiveWeight(acao.getEffectiveWeight() * (1 - w));
    tocar(c, t, w);
  }

  /**
   * Marco 37 (05/11/2026): o peso do golpe por cima do clipe. O tronco recua enquanto carrega (a magia, mais) e se
   * lança para a frente no impacto, voltando na volta. Giro em torno do eixo da direita do corpo, no espaço do mundo.
   */
  private inclinar(a: Ator, g: NonNullable<PedidoVivo['golpe']>, perfil: PerfilDoGolpe, magia: boolean): void {
    let angulo: number;
    if (g.desdeMs === null) angulo = -(magia ? 0.16 : 0.2) * saida((g.preparo ?? 0) / 0.8);
    else {
      const volta = voltaDoGolpe(perfil);
      const t = g.desdeMs / volta;
      angulo = (magia ? 0.24 : 0.2) * Math.max(0, 1 - saida(Math.min(1, t * 1.3)));
    }
    // A magia: o catalisador (o cajado, o tomo) sobe enquanto carrega e é lançado para a frente no lançamento.
    let braco = 0;
    if (magia) {
      if (g.desdeMs === null) braco = -1.5 * saida((g.preparo ?? 0) / 0.85);
      else {
        const t = g.desdeMs / voltaDoGolpe(perfil);
        braco = t < 0.12 ? -1.5 + 0.2 * saida(t / 0.12) : -1.3 * (1 - saida(Math.min(1, (t - 0.12) / 0.88)));
      }
    }
    if (Math.abs(angulo) < 1e-3 && Math.abs(braco) < 1e-3) return;
    // getWorldQuaternion atualiza a cadeia de pais, inclusive os giros aplicados no passo anterior.
    const direita = this.eixo.set(0, 0, 1).applyQuaternion(a.raiz.getWorldQuaternion(this.rotacao));
    const giros: [string, number][] = [['spine_01', angulo * 0.4], ['spine_02', angulo * 0.35], ['spine_03', angulo * 0.25], ['upperarm_r', braco]];
    for (const [nomeOsso, giro] of giros) {
      const osso = a.ossos.find((o) => o.name === nomeOsso);
      if (!osso?.parent || Math.abs(giro) < 1e-4) continue;
      const mundo = osso.getWorldQuaternion(this.rotacao);
      const pai = osso.parent.getWorldQuaternion(this.rotacaoPai);
      osso.quaternion.copy(pai.invert().multiply(this.inclinacao.setFromAxisAngle(direita, giro)).multiply(mundo));
    }
  }

  private readonly eixo = new THREE.Vector3();
  private readonly rotacao = new THREE.Quaternion();
  private readonly rotacaoPai = new THREE.Quaternion();
  private readonly inclinacao = new THREE.Quaternion();

  /** As armas em pé: o giro do corpo (a raiz) com a inclinação da arma, desfeito o giro do osso da mão. */
  endireitar(a: Ator, p: PedidoVivo): void {
    const corpo = a.raiz.getWorldQuaternion(this.rotacao);
    const osso = this.rotacaoPai.identity();
    for (const { g, giro, golpe } of a.emPe) {
      g.parent?.getWorldQuaternion(osso);
      g.quaternion.copy(osso.invert().multiply(corpo).multiply(golpe ?? giro));
      const gesto = peloGolpe(p.estado) || p.estado.endsWith('onjurar') ? gestoDoPedido(p) : undefined;
      if (gesto && g.parent?.name === (p.golpe?.esquerda?'hand_l':'hand_r')) {
        const {carga,solta}=faseDoGesto(p);
        g.rotateX(gesto[5]*carga + gesto[6]*solta);
      }
    }
    if (a.bainha) posarSaque(a.bainha,p,peloGolpe(p.estado) || p.estado.endsWith('onjurar'));
  }

  /**
   * Pose do quadro no lugar `origem` (unidades do mundo do elenco): veste, posa, o vento, o rumo, a flutuação, o voo,
   * a sela e as armas em pé. Era o corpo do laço de `PalcoVivo.desenhar`.
   */
  atualizar(a: Ator, p: PedidoVivo, origem: THREE.Vector3): void {
    this.vestir(a, p);
    this.posar(a, p);
    const motor = p.propulsao;
    if (motor) {
      const rei = p.modelo === 'skin:' + KINGMACHINA;
      posarArtifice(a.esqueleto, motor, rei, peloGolpe(p.estado) || p.estado.endsWith('onjurar') || !!p.manejo);
      if (motor.tipo === 'jetpack') a.propulsores ??= new Propulsores(a.raiz, a.esqueleto, rei);
    }
    a.propulsores?.atualizar(motor);
    CLASSES[p.modelo]?.aoPosar?.(a.raiz, p, performance.now());
    if (a.vento) avancarVento(a.vento.estado, a.vento.u, p.estado.startsWith('andar') || p.estado === 'correr' || p.estado === 'voar', p.angulo, performance.now());
    const giro = p.estado === 'golpeGiro' ? 2 * Math.PI * p.fracao : 0;
    a.raiz.rotation.y = Math.atan2(Math.cos(p.angulo), Math.sin(p.angulo)) + giro + (motor?.tipo === 'vortice' ? motor.giro : 0);
    // 22/11/2026: quem voa se inclina para a frente conforme ganha velocidade (o ritmo suavizado do vento)
    if (CLASSES[p.modelo]?.voo && a.vento) { a.raiz.rotation.order = 'YXZ'; a.raiz.rotation.x = 0.3 * Math.max(0, Math.min(1, a.vento.estado.ritmo)); }
    a.raiz.position.copy(origem);
    a.raiz.position.y += (CLASSES[p.modelo]?.elevacao ?? 0) * (1 + 0.12 * Math.sin(performance.now() / 420)); // flutua sobe e desce (06/11/2026)
    if (p.estado === 'voar') a.raiz.position.y += this.acimaDoChao(a);
    posarNaSela(a.raiz, p.estado === 'montar', this.camera); // D-188, adendo: as pernas abraçam o lobo e o urso.
    if (a.emPe.length > 0 || a.bainha) this.endireitar(a,p);
    if (p.arma && ehNucleo(p.arma.modelo)) flutuarNucleos(a.raiz, a.extras, p); // Marco 63 (D-239)
    if (!a.sinaisRetorta && retortaAtiva(p.retorta, p.instanteRetorta)) {
      a.sinaisRetorta = new SinaisDaRetorta(this.acervoRetorta ??= new AcervoDaRetorta(), a.raiz, a.esqueleto, a.base.escala, a.base.largura);
    }
    a.sinaisRetorta?.atualizar(p.retorta, p.instanteRetorta, this.camera, a.extras);
    a.guia?.(p, performance.now(), a.raiz.rotation.y);
    if (p.golem) vestirGolem(a,p.golem,p.tempoMs);
  }

  /** Solta o ator (a cena, o esqueleto e os panos dele). */
  soltar(a: Ator): void {
    a.propulsores?.destruir();
    a.correntes?.destruir();
    a.forja?.destruir();
    a.sinaisRetorta?.destruir();
    a.raiz.removeFromParent();
    for (const material of a.panos) material.dispose();
    a.esqueleto.dispose();
    for (const e of a.doModelo) e.dispose();
  }

  destruir(): void {
    this.destruido = true;
    this.estampas.destruir();
    this.acervoRetorta?.destruir();
    this.acervo.destruir();
    this.modelos.esquecer();
  }
}
