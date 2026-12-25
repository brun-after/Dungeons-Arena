import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';
// Página da ferramenta de personagens (marco 32, 31/10/2026, D-131): roda no Chromium do Playwright e renderiza cada
// receita (receitas.ts) num atlas: 8 direções (linhas) e os quadros de cada estado (colunas), no ângulo do isométrico
// do jogo e com a luz do clima sombrio, como os objetos (tools/objetos/pagina.ts). O traje da Quaternius não tem rosto:
// a cabeça vem do corpo base, religada ao esqueleto do traje; os ossos do resto desse corpo viram um osso de escala
// quase zero preso ao pescoço (o corpo emprestado some dentro da gola, em qualquer pose).
// As camadas de equipamento (equipamento-3d.ts) saem na mesma pose de cada quadro: o corpo só escreve profundidade
// (esconde o que fica atrás dele) e a peça da camada pinta por cima; as peças tingidas saem em cinza.

import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarComEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { posarNaSela } from '../../src/render/vivos/sela';
import { BASE, COLUNAS_POR_FAIXA, DIRECOES, ehMovimento, ehVariante, estadosDe, MOVIMENTOS, QUADROS, VARIANTES, type Arma, type Estado, type EstadoBase, type Receita, type Variante } from './receitas';
import { posProcessar } from './pos';
import { renderizarArmas } from './icones';
import { montarOmbreira } from '../../src/render/vivos/ombreira-no-braco';
import { asas, bacinete, capa, elmo, pecaDeCabeca, peito, protegerMembros, tiara } from './armaduras3d';
import { KITS_POR_PROPOSITO, type PecaSombria } from '../../src/render/vivos/armaduras-sombrias';
import { VESTES_DO_ATLAS } from '../../src/render/vivos/chefes-vivos';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criatura } from './criaturas3d';
import type { PecaDeArmadura } from '../../src/render/equipamento-3d';

/** Pixels por célula no atlas (o jogo desenha a 48: 1,5× para ficar nítido sem pesar). */
const ELEVACAO = Math.PI / 6;
const QUADRO_PADRAO = { largura: 1.5, altura: 1.75, baixo: 0.35 };

/** Uma camada de equipamento: as malhas do corpo que pinta, as peças a mais, as armas e a capa. */
export interface PedidoDeCamada {
  nome: string;
  tingir: boolean;
  malhas?: string;
  material?: string;
  esconder?: string;
  pecas?: string[];
  armas?: Arma[];
  /** A peça de armadura em 3D (armaduras3d.ts) e o grau dela; a cor da raridade também tinge as malhas do traje. */
  armadura?: { peca: PecaDeArmadura; grau: number; acento: number; proposito: string };
  /** 06/12/2026 (D-215): a ombreira do Alquimista no braço (a chave de ombreira-no-braco.ts). */
  ombreira?: string;
}

export interface SaidaAtlas {
  /** O corpo ('' quando o pedido foi só de camadas). */
  png: string;
  camadas: string[];
  /**
   * As mãos das classes (marco 32, D-131), por direção e coluna: x e y do punho no quadro (px), o ângulo da arma na
   * tela (rad, 0 = para cima, horário), o encurtamento (1 = de lado) e se a mão está na frente do tronco (1) ou atrás (0).
   * `d` é a direita (a arma), `e` a esquerda (a mão secundária); 5 números por quadro.
   */
  maos: { d: number[]; e: number[] } | null;
  quadroL: number;
  quadroA: number;
  ancoraX: number;
  ancoraY: number;
  pxCelula: number;
  colunas: number;
  /** As colunas por faixa (a coluna c fica na faixa c ÷ faixa, cada faixa com as 8 direções). */
  faixa: number;
  estados: Record<Estado, { inicio: number; n: number }>;
}

const carregador = new GLTFLoader();
// 02/11/2026: dragão CC0 de Cethiel/Drummyfish, com animações em Collada.
const carregadorCollada = new ColladaLoader();
const cache = new Map<string, Promise<{ cena: THREE.Object3D; animacoes: THREE.AnimationClip[] }>>();
function carregar(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = url.endsWith('.dae') ? carregadorCollada.loadAsync(url).then(async g => {
      if (!g) throw new Error(`Collada inválido: ${url}`);
      // Os clipes Collada referem UUIDs de cada arquivo; nomes dos ossos permitem
      // reutilizá-los no corpo clonado, inclusive nas animações exportadas separadamente.
      const animacoes = g.scene.animations.map(original => {
        const clip = original.clone();
        clip.name = 'padrao';
        for (const track of clip.tracks) {
          const separador = track.name.lastIndexOf('.');
          const id = track.name.slice(0, separador);
          const alvo = g.scene.getObjectByProperty('uuid', id);
          if (alvo) track.name = alvo.name + track.name.slice(separador);
        }
        return clip;
      });
      g.scene.traverse(o => { if (o instanceof THREE.Mesh) {
        const converter = (m: THREE.Material) => {
          const novo = new THREE.MeshStandardMaterial({ color: m instanceof THREE.MeshPhongMaterial || m instanceof THREE.MeshLambertMaterial ? m.color : 0xffffff, map: m instanceof THREE.MeshPhongMaterial || m instanceof THREE.MeshLambertMaterial ? m.map : null, roughness: .85, side: THREE.DoubleSide });
          novo.name = m.name;
          return novo;
        };
        const material = o.material as Mats;
        o.material = Array.isArray(material) ? material.map(converter) : converter(material);
      } });
      await Promise.all(malhas(g.scene).flatMap(m => materiais(m).map(async material => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        const imagem: unknown = material.map?.source.data;
        if (imagem instanceof HTMLImageElement) await imagem.decode();
      })));
      return { cena: g.scene, animacoes };
    }) : carregador.loadAsync(url).then((g) => ({ cena: g.scene, animacoes: g.animations }));
    cache.set(url, p);
  }
  return p;
}

type Urls = Record<string, string>;
type Mats = THREE.Material | THREE.Material[];

function malhas(o: THREE.Object3D): THREE.Mesh[] {
  const lista: THREE.Mesh[] = [];
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) lista.push(x as THREE.Mesh);
  });
  return lista;
}

function materiais(m: THREE.Mesh): THREE.Material[] {
  return Array.isArray(m.material) ? m.material : [m.material];
}

/** Tinge e acende os materiais pelo nome (cópias: o cache dos arquivos fica intacto). */
function colorir(raiz: THREE.Object3D, cores: Record<string, number> = {}, emissao: Record<string, number> = {}): void {
  for (const m of malhas(raiz)) {
    const novos = materiais(m).map((mat) => {
      const c = mat.clone();
      if (c instanceof THREE.MeshStandardMaterial) {
        for (const [chave, cor] of Object.entries(cores)) if (c.name.includes(chave)) c.color.multiply(new THREE.Color(cor));
        for (const [chave, forca] of Object.entries(emissao)) {
          if (!c.name.includes(chave)) continue;
          c.emissive = new THREE.Color(0xff4020);
          c.emissiveIntensity = forca;
        }
      }
      return c;
    });
    m.material = novos.length === 1 ? (novos[0] as THREE.Material) : novos;
  }
}

function ossosPorNome(raiz: THREE.Object3D): Map<string, THREE.Bone> {
  const mapa = new Map<string, THREE.Bone>();
  raiz.traverse((o) => {
    if (o instanceof THREE.Bone) mapa.set(o.name, o as THREE.Bone);
  });
  return mapa;
}

interface Montado {
  grupo: THREE.Group;
  mixer: THREE.AnimationMixer;
  ossos: Map<string, THREE.Bone>;
  /** A escala de ossos por nome, reaplicada depois de cada pose. */
  escalas: Record<string, number>;
  adornosCabeca?: THREE.Mesh[];
  /** As criaturas de geometria (`proc:`): a pose de cada estado por deformação. */
  animar?: (estado: EstadoBase, f: number) => void;
}

/** Os ossos da cabeça emprestada que ficam (o resto do corpo base some). */
const OSSOS_DA_CABECA = new Set(['Head', 'neck_01']);

const urlDe = (urls: Urls, m: string) => {
  const u = urls[m];
  if (!u) throw new Error(`sem caminho: ${m}`);
  return u;
};

/** As malhas de um arquivo do mesmo esqueleto, religadas aos ossos do traje pelos nomes (`trocar`: outro osso). */
async function religadas(url: string, ossos: Map<string, THREE.Bone>, trocar?: (b: THREE.Bone) => THREE.Bone): Promise<THREE.Mesh[]> {
  const base = clonarComEsqueleto((await carregar(url)).cena);
  for (const m of malhas(base)) {
    if (!(m instanceof THREE.SkinnedMesh)) continue;
    const novos = m.skeleton.bones.map((b) => (trocar ? trocar(b) : (ossos.get(b.name) ?? b)));
    m.bind(new THREE.Skeleton(novos, m.skeleton.boneInverses), m.bindMatrix);
  }
  // Só as malhas: o esqueleto do arquivo não entra na cena (a animação acharia os ossos dele pelo nome).
  return malhas(base);
}

function vestir(mt: Montado, v: PecaSombria | null): void {
  if (!v) return;
  const esconder = v.esconder ? new RegExp(v.esconder) : null;
  for (const m of malhas(mt.grupo)) {
    if (v.extras.some((x) => x === m || x.getObjectById(m.id))) continue;
    const mats = materiais(m);
    if (esconder && (esconder.test(m.name) || mats.some((x) => esconder.test(x.name)))) { m.visible = false; continue; }
    if (v.tecido && /_Body|_Arms|Bracer/.test(m.name) && mats.some((x) => x.name.includes('Ranger') || x.name.includes('Peasant'))) m.material = v.tecido;
    else if (v.calca && /_Legs|_Feet/.test(m.name)) m.material = v.calca;
  }
  // 24/12/2026 (D-243): o pano de dois ossos por vértice (`sa`, `sb`, `sw`) entra com pele, como no palco vivo
  // (fundir-pecas.ts); sem isso a veste longa ficaria parada no lugar enquanto o corpo anda.
  for (const x of v.extras) {
    const tabela = x.userData.tabela as string[] | undefined;
    if (!(x instanceof THREE.Mesh) || x.parent || !tabela) continue;
    const m = x as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const g = m.geometry, sa = g.getAttribute('sa'), sb = g.getAttribute('sb'), sw = g.getAttribute('sw');
    const n = g.getAttribute('position').count, si = new Uint16Array(n * 4), pesos = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = Math.round(sa.getX(i));
      si[i * 4 + 1] = Math.round(sb.getX(i));
      pesos[i * 4] = sw.getX(i);
      pesos[i * 4 + 1] = 1 - sw.getX(i);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pesos, 4));
    const ossos = tabela.map((nome) => mt.ossos.get(nome)).filter((o): o is THREE.Bone => o !== undefined);
    if (ossos.length !== tabela.length) throw new Error(`osso que falta no pano: ${tabela.join(', ')}`);
    const pele = new THREE.SkinnedMesh(g, m.material);
    pele.frustumCulled = false;
    mt.grupo.attach(pele);
    pele.updateMatrixWorld(true);
    pele.bind(new THREE.Skeleton(ossos), pele.matrixWorld);
  }
}

async function montar(r: Receita, urls: Urls): Promise<Montado> {
  const grupo = new THREE.Group();
  if (r.corpo.startsWith('proc:')) {
    const c = criatura(r.corpo.slice(5));
    if (!c) throw new Error(`criatura desconhecida: ${r.corpo}`);
    grupo.add(c.grupo);
    c.animar('parado', 0);
    return { grupo, mixer: new THREE.AnimationMixer(grupo), ossos: new Map(), escalas: {}, animar: (e, f) => { c.animar(e, f); } };
  }
  const corpo = clonarComEsqueleto((await carregar(urlDe(urls, r.corpo))).cena);
  grupo.add(corpo);
  const ossos = ossosPorNome(corpo);
  const capuzes = malhas(corpo).filter(m => m.name.includes('Hood'));
  if (r.semCapuz) for (const m of capuzes) m.visible = false;
  const temCapuz = (!r.semCapuz && capuzes.length > 0) || r.adornosCabeca?.some(ref => ref.includes('Hood'));
  if (r.cabeca) {
    const pescoco = ossos.get('neck_01');
    const colapso = new THREE.Bone();
    colapso.scale.setScalar(1e-4);
    pescoco?.add(colapso);
    // A cabeça vai para onde o pescoço do traje está; o resto do corpo base, para o osso que some.
    for (const m of await religadas(urlDe(urls, r.cabeca), ossos, (b) => (OSSOS_DA_CABECA.has(b.name) ? (ossos.get(b.name) ?? b) : colapso))) {
      // Com capuz, o cabelo some (atravessaria o pano).
      if (temCapuz && materiais(m).some((mat) => mat.name.includes('Hair'))) m.visible = false;
      grupo.add(m);
    }
  }
  const adornosCabeca = (await Promise.all((r.adornosCabeca ?? []).map(ref => religadas(urlDe(urls, ref), ossos)))).flat();
  if (adornosCabeca.length > 0) grupo.add(...adornosCabeca);
  colorir(grupo, r.cores, r.emissao);
  const mixer = new THREE.AnimationMixer(grupo);
  return { grupo, mixer, ossos, escalas: r.ossos ?? {}, adornosCabeca };
}

async function clipe(nome: string, urls: Urls): Promise<THREE.AnimationClip> {
  const [biblioteca = '', ...resto] = nome.split(':');
  const id = resto.join(':');
  const [arquivo, animacao] = biblioteca === 'kes' ? [`kes-anim:${id.split(':')[0] ?? ''}`, id.split(':')[1] ?? ''] : [biblioteca, id];
  const u = urls[arquivo];
  if (!u) throw new Error(`biblioteca sem caminho: ${arquivo}`);
  const c = (await carregar(u)).animacoes.find((a) => a.name === animacao);
  if (!c) throw new Error(`animação não encontrada: ${nome}`);
  return c;
}

function pose(mt: Montado, c: THREE.AnimationClip | null, t: number): void {
  if (!c) {
    mt.grupo.updateMatrixWorld(true);
    return;
  }
  mt.mixer.stopAllAction();
  const acao = mt.mixer.clipAction(c);
  acao.reset();
  acao.play();
  mt.mixer.setTime(t);
  for (const [nome, k] of Object.entries(mt.escalas)) mt.ossos.get(nome)?.scale.setScalar(k);
  mt.grupo.updateMatrixWorld(true);
}

/** Os ossos das pernas (Quaternius e KayKit): no golpe andando, a pose deles vem do andar. */
const OSSOS_DAS_PERNAS = /^(root|pelvis|hips|thigh|calf|foot|ball|upperleg|lowerleg|toes)/i;

/**
 * Marco 32 (31/10/2026, D-131): a pose do andar nas pernas e a do golpe (ou da conjuração) no resto, para quem ataca
 * andando não deslizar duro pelo chão.
 */
function poseAndando(mt: Montado, andar: THREE.AnimationClip | null, tAndar: number, tronco: THREE.AnimationClip | null, t: number): void {
  pose(mt, andar, tAndar);
  const pernas: [THREE.Bone, THREE.Quaternion, THREE.Vector3][] = [];
  for (const [nome, o] of mt.ossos) if (OSSOS_DAS_PERNAS.test(nome)) pernas.push([o, o.quaternion.clone(), o.position.clone()]);
  pose(mt, tronco, t);
  for (const [o, q, p] of pernas) {
    o.quaternion.copy(q);
    o.position.copy(p);
  }
  mt.grupo.updateMatrixWorld(true);
}

/** Prende a arma no osso (o tamanho é a maior medida, em células). */
async function armar(mt: Montado, a: Arma, urls: Urls): Promise<THREE.Object3D | null> {
  const osso = mt.ossos.get(a.osso);
  if (!osso) return null;
  const u = urls[a.m];
  if (!u) return null;
  const arma = clonarComEsqueleto((await carregar(u)).cena);
  if (a.cor) colorir(arma, { '': a.cor });
  const caixa = new THREE.Box3().setFromObject(arma);
  const t = caixa.getSize(new THREE.Vector3());
  const escalaOsso = osso.getWorldScale(new THREE.Vector3()).x || 1;
  const k = a.tamanho / Math.max(t.x, t.y, t.z) / escalaOsso;
  arma.scale.setScalar(k);
  const [gx = 0, gy = 0, gz = 0] = a.giro ?? [];
  arma.rotation.set((gx * Math.PI) / 180, (gy * Math.PI) / 180, (gz * Math.PI) / 180);
  const [px = 0, py = 0, pz = 0] = a.p ?? [];
  arma.position.set(px / escalaOsso, py / escalaOsso, pz / escalaOsso);
  osso.add(arma);
  return arma;
}

const INVISIVEL = new THREE.MeshBasicMaterial({ visible: false });

/** O eixo da arma no espaço do osso da mão (a lâmina, o cabo do cajado): o mesmo giro das armas presas antes. */
const EIXO_DA_ARMA = new THREE.Vector3(-1, 0, 0);
/** O comprimento (células) usado para medir o encurtamento. */
const MEDIDA = 0.3;

/** O punho e o eixo da arma de uma mão, na tela do quadro. */
const raio = new THREE.Raycaster();

/**
 * Marco 32 (31/10/2026, D-131): a arma vai na frente se, onde ela cobre o corpo na tela, estiver mais perto da câmera
 * que ele (raios da câmera por pontos ao longo da lâmina e em volta do punho, para o tomo). Sem sobreposição, vale a
 * profundidade da mão contra o tronco; no empate, a frente (a arma inteira à vista).
 */
function naFrenteDoCorpo(punho: THREE.Vector3, eixo: THREE.Vector3, camera: THREE.Camera, corpo: THREE.Mesh[], padrao: boolean): number {
  const direcao = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
  const lado = new THREE.Vector3(1, 0, 0).transformDirection(camera.matrixWorld);
  const cima = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
  const pontos = [0.06, 0.14, 0.22, 0.32].map((s) => punho.clone().addScaledVector(eixo, s));
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) pontos.push(punho.clone().addScaledVector(lado, a * 0.08).addScaledVector(cima, b * 0.08));
  let sobre = 0;
  let perto = 0;
  for (const p of pontos) {
    raio.set(p.clone().addScaledVector(direcao, -50), direcao);
    const acerto = raio.intersectObjects(corpo, false)[0];
    if (!acerto) continue;
    sobre++;
    if (acerto.distance >= 50 - 0.005) perto++;
  }
  if (sobre === 0) return padrao ? 1 : 0;
  return perto * 2 >= sobre ? 1 : 0;
}

function medirMao(mt: Montado, lado: 'r' | 'l', camera: THREE.Camera, quadroL: number, quadroA: number, pxCelula: number, corpo: THREE.Mesh[] = []): number[] {
  const mao = mt.ossos.get(`hand_${lado}`);
  const meio = mt.ossos.get(`middle_01_${lado}`);
  const tronco = mt.ossos.get('spine_02');
  if (!mao) return [0, 0, 0, 1, 1];
  const punho = mao.getWorldPosition(new THREE.Vector3());
  if (meio) punho.lerp(meio.getWorldPosition(new THREE.Vector3()), 0.55);
  const eixo = EIXO_DA_ARMA.clone().applyQuaternion(mao.getWorldQuaternion(new THREE.Quaternion())).normalize();
  const tela = (v: THREE.Vector3) => {
    const p = v.clone().project(camera);
    return { x: ((p.x + 1) / 2) * quadroL, y: ((1 - p.y) / 2) * quadroA };
  };
  const a = tela(punho);
  const b = tela(punho.clone().addScaledVector(eixo, MEDIDA));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = Math.min(1, Math.hypot(dx, dy) / (MEDIDA * pxCelula));
  const prof = (v: THREE.Vector3) => v.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const porProfundidade = tronco ? prof(punho) > prof(tronco.getWorldPosition(new THREE.Vector3())) : true;
  const frente = corpo.length ? naFrenteDoCorpo(punho, eixo, camera, corpo, porProfundidade) : porProfundidade ? 1 : 0;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return [r2(a.x), r2(a.y), r2(Math.atan2(dx, -dy)), r2(Math.max(0.25, k)), frente];
}

/** O material por pedaço de cada malha do corpo na camada, e as peças que só ela mostra. */
interface CamadaMontada {
  pedido: PedidoDeCamada;
  mats: Map<THREE.Mesh, Mats>;
  pinta: Set<THREE.Mesh>;
  extras: THREE.Object3D[];
}

function variante(cache: Map<THREE.Material, THREE.Material>, mat: THREE.Material, f: (c: THREE.Material) => void): THREE.Material {
  let c = cache.get(mat);
  if (!c) {
    c = mat.clone();
    f(c);
    cache.set(mat, c);
  }
  return c;
}
const soProfundidade = new Map<THREE.Material, THREE.Material>();
const cinzas = new Map<THREE.Material, THREE.Material>();
const naFrente = new Map<THREE.Material, THREE.Material>();
const profundidade = (m: THREE.Material) => variante(soProfundidade, m, (c) => (c.colorWrite = false));
const igualOuFrente = (c: THREE.Material) => (c.depthFunc = THREE.LessEqualDepth);
const cinza = (m: THREE.Material) =>
  variante(cinzas, m, (c) => {
    if (c instanceof THREE.MeshStandardMaterial) c.color.set(0xffffff);
    igualOuFrente(c);
  });
const frente = (m: THREE.Material) => variante(naFrente, m, igualOuFrente);
/** O pano do traje na cor da raridade, por cima do corpo (sem a textura escura do traje: a cor com a luz). */
const tingido = (m: THREE.Material, cor: number) => {
  const c = m.clone();
  if (c instanceof THREE.MeshStandardMaterial) {
    c.map = null;
    c.color = new THREE.Color(0xa8a298).lerp(new THREE.Color(cor), 0.6);
  }
  igualOuFrente(c);
  return c;
};

async function montarCamada(mt: Montado, corpo: THREE.Mesh[], p: PedidoDeCamada, urls: Urls, classe: string): Promise<CamadaMontada> {
  const mats = new Map<THREE.Mesh, Mats>();
  const pinta = new Set<THREE.Mesh>();
  // 04/11/2026 (marco 37): a classe com kit sombrio troca o pano tingido pela raridade pelo material do nível.
  // Marco 46 (D-189): o kit é o do propósito da peça (no corpo da classe).
  const kit = p.armadura ? KITS_POR_PROPOSITO[p.armadura.proposito] : undefined;
  const sombria: PecaSombria | null = p.ombreira ? montarOmbreira(mt.ossos, p.ombreira) : kit && p.armadura ? kit(mt.ossos, p.armadura.peca, p.armadura.grau) : null;
  const tecido = sombria?.tecido ? sombria.tecido.clone() : null;
  if (tecido) igualOuFrente(tecido);
  const reMalha = p.malhas ? new RegExp(p.malhas) : null;
  const esconder = [p.esconder, sombria?.esconder].filter(Boolean).join('|');
  const reEsconder = esconder ? new RegExp(esconder) : null;
  for (const m of corpo) {
    const lista = materiais(m).map((mat) => {
      if (reEsconder && sombria && (reEsconder.test(mat.name) || reEsconder.test(m.name))) return INVISIVEL;
      if (reMalha?.test(m.name) && (!p.material || mat.name.includes(p.material))) {
        pinta.add(m);
        if (tecido) return tecido;
        if (p.armadura) return tingido(mat, p.armadura.acento);
        return p.tingir ? cinza(mat) : frente(mat);
      }
      if (reEsconder && (reEsconder.test(mat.name) || reEsconder.test(m.name))) return INVISIVEL;
      return profundidade(mat);
    });
    mats.set(m, lista.length === 1 ? (lista[0] as THREE.Material) : lista);
  }
  const extras: THREE.Object3D[] = [];
  // A classe com kit sombrio desenha a própria cabeça (o capuz tingido do traje sai).
  for (const ref of sombria ? [] : p.pecas ?? []) {
    for (const m of await religadas(urlDe(urls, ref), mt.ossos)) {
      // As peças do traje (o capuz, as ombreiras de pano) na cor da raridade.
      const cor = p.armadura?.acento;
      if (cor !== undefined) m.material = Array.isArray(m.material) ? m.material.map((x) => tingido(x, cor)) : tingido(m.material, cor);
      mt.grupo.add(m);
      extras.push(m);
    }
  }
  for (const a of p.armas ?? []) {
    const arma = await armar(mt, a, urls);
    if (arma) extras.push(arma);
  }
  const a = p.armadura;
  if (sombria) {
    // As peças já estão presas nos ossos do traje (seguem a pose de cada quadro).
    extras.push(...sombria.extras);
  } else if (a) {
    if (a.peca === 'cabeca') {
      if ((classe === 'arqueiro' && a.grau < 2) || (a.grau >= 2 && (classe === 'aventureiro' || classe === 'mago' || classe === 'necromante'))) {
        extras.push(...pecaDeCabeca(mt.ossos, classe, a.grau, a.acento));
      } else {
        const montarElmo = classe === 'guerreiro' ? bacinete : elmo;
        extras.push(...(a.grau >= 2 ? montarElmo(mt.ossos, a.grau, a.acento) : a.grau === 1 ? tiara(mt.ossos, a.acento) : []));
      }
    }
    if (a.peca === 'corpo') extras.push(...peito(mt.ossos, a.grau, a.acento));
    if (a.peca === 'capa') extras.push(...capa(mt.ossos, a.grau, a.acento));
    if (a.peca === 'maos' || a.peca === 'pernas' || a.peca === 'pes') extras.push(...protegerMembros(mt.ossos, a.peca, a.grau));
  }
  for (const x of extras) {
    x.visible = false;
    for (const m of malhas(x)) {
      m.renderOrder = 2;
      if (p.tingir) m.material = Array.isArray(m.material) ? m.material.map(cinza) : cinza(m.material);
    }
  }
  return { pedido: p, mats, pinta, extras };
}

/** Quantiza só a luz. A textura, as cores e as máscaras de profundidade continuam nos materiais do rig. */
function luzEmFaixas(): (mats: Mats) => Mats {
  const cache = new Map<THREE.Material, THREE.Material>();
  const converter = (mat: THREE.Material): THREE.Material => {
    if (!(mat instanceof THREE.MeshStandardMaterial) || !mat.colorWrite) return mat;
    const existente = cache.get(mat);
    if (existente) return existente;
    const tinta = mat.clone();
    tinta.roughness = 0.95;
    tinta.metalness = 0;
    tinta.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        vec3 luz = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        vec3 pesos = vec3(0.2126, 0.7152, 0.0722);
        float intensidade = dot(luz, pesos) / max(dot(diffuseColor.rgb, pesos), 0.001);
        float faixa = intensidade < 0.42 ? 0.41 : intensidade < 0.77 ? 0.78 : 1.27;
        reflectedLight.directDiffuse = diffuseColor.rgb * faixa;
        reflectedLight.indirectDiffuse = vec3(0.0);
      `);
    };
    cache.set(mat, tinta);
    return tinta;
  };
  return (mats) => Array.isArray(mats) ? mats.map(converter) : converter(mats);
}

/**
 * O atlas do corpo (com `comCorpo`) e o das camadas pedidas, na mesma pose de cada quadro. As camadas de uma vez
 * pesam (um canvas do tamanho do atlas cada): o chamador reparte em lotes.
 */
export async function renderizarAtlas(r: Receita, urls: Urls, camadas: PedidoDeCamada[] = [], comCorpo = true, referenciaMaos: SaidaAtlas['maos'] = null): Promise<SaidaAtlas> {
  const PX_CELULA = r.pxCelula ?? 72;
  cinzas.clear();
  naFrente.clear();
  soProfundidade.clear();
  const mt = await montar(r, urls);
  const clipes = {} as Record<EstadoBase, THREE.AnimationClip | null>;
  for (const e of ['parado', 'andar', 'golpe', 'conjurar', 'morte'] as const) clipes[e] = r.animacoes ? await clipe(r.animacoes[e], urls) : null;
  const ESTADOS = estadosDe(r);
  const variantes = {} as Record<Variante, THREE.AnimationClip | null>;
  for (const e of ESTADOS) if (ehVariante(e)) variantes[e] = r.animacoes ? await clipe(VARIANTES[e], urls) : null;
  // Marco 40 (13/11/2026): os estados do movimento da classe.
  const movimentos = new Map<string, THREE.AnimationClip | null>();
  for (const e of ESTADOS) if (ehMovimento(e)) movimentos.set(e, r.animacoes ? await clipe(MOVIMENTOS[e].clipe, urls) : null);

  // A altura: a pessoa parada (o primeiro quadro do parado) mede `altura` células.
  pose(mt, clipes.parado, 0);
  const adornos = mt.adornosCabeca ?? [];
  // O cabelo muda a silhueta, mas não muda a escala, a âncora ou os encaixes.
  mt.grupo.remove(...adornos);
  const caixa = new THREE.Box3().setFromObject(mt.grupo, !!r.apoiarNoChao);
  if (adornos.length > 0) mt.grupo.add(...adornos);
  const k = r.altura / (caixa.max.y - caixa.min.y || 1);
  const largura = r.largura ?? 1;
  mt.grupo.scale.set(k * largura, k, k * largura);
  mt.grupo.updateMatrixWorld(true);
  // 03/11/2026: o dragão Collada tem a origem deslocada. Medir a pele posada, não a caixa em bind pose.
  const apoio = new THREE.Vector3();
  if (r.apoiarNoChao) {
    const limites = new THREE.Box3().setFromObject(mt.grupo, true);
    limites.getCenter(apoio);
    apoio.set(-apoio.x, -limites.min.y, -apoio.z);
  }
  for (const a of r.armas ?? []) await armar(mt, a, urls);
  if (r.armadura) {
    const { cabeca, corpo: peitoral, acento } = r.armadura;
    elmo(mt.ossos, cabeca, acento);
    peito(mt.ossos, peitoral, acento);
  }
  if (r.asas !== undefined) asas(mt.ossos, r.asas);
  // Marco 45 (16/11/2026, D-182): a veste de peças próprias da criatura de Filo, presa nos ossos (segue cada pose); o que
  // ela esconde do traje some e o tecido dela entra no lugar do pano do traje.
  if (r.veste) vestir(mt, VESTES_DO_ATLAS[r.veste]?.(mt.ossos) ?? null);
  const corpo = malhas(mt.grupo);
  // As malhas do corpo com pele (os raios da frente da arma); as peças sem esqueleto (asas, armadura fixa) ficam de fora.
  const pele = corpo.filter((m) => m instanceof THREE.SkinnedMesh);
  const originais = new Map<THREE.Mesh, Mats>(corpo.map((m) => [m, m.material]));
  const montadas: CamadaMontada[] = [];
  for (const p of camadas) montadas.push(await montarCamada(mt, corpo, p, urls, r.nome));

  const cena = new THREE.Scene();
  const pivo = new THREE.Group();
  pivo.add(mt.grupo);
  cena.add(pivo);
  if (r.sombrio) {
    // Marco 37 (04/11/2026): a luz de tocha vinda de cima e da frente, um recorte frio forte por trás (separa a
    // silhueta do chão escuro) e um recorte quente do outro lado; o mapa de ambiente dá reflexo ao metal.
    cena.add(new THREE.HemisphereLight(0x8a96b0, 0x1a1410, 0.45));
    const chave = new THREE.DirectionalLight(0xffc98a, 3.4);
    chave.position.set(-4, 9, 6);
    const frio = new THREE.DirectionalLight(0x9fbcff, 4.2);
    frio.position.set(-6, 5, -7);
    const quente = new THREE.DirectionalLight(0xffa860, 2.0);
    quente.position.set(7, 3, -4);
    cena.add(chave, frio, quente);
  } else {
    cena.add(new THREE.HemisphereLight(0x9aa6c0, 0x2a2018, 0.9));
    const principal = new THREE.DirectionalLight(0xffd9a8, 2.6);
    principal.position.set(-4, 9, 6);
    const recorte = new THREE.DirectionalLight(0x7fa6ff, 1.6);
    recorte.position.set(-6, 5, -7);
    const enchimento = new THREE.DirectionalLight(0xffffff, 0.4);
    enchimento.position.set(6, 3, 4);
    cena.add(principal, recorte, enchimento);
  }

  const q = r.quadro ?? QUADRO_PADRAO;
  const quadroL = Math.round(q.largura * PX_CELULA);
  const quadroA = Math.round(q.altura * PX_CELULA);
  const topo = q.altura - q.baixo;
  const camera = new THREE.OrthographicCamera(-quadroL / PX_CELULA / 2, quadroL / PX_CELULA / 2, topo, -q.baixo, -100, 100);
  const dist = 20;
  camera.position.set(Math.cos(ELEVACAO) * Math.SQRT1_2 * dist, Math.sin(ELEVACAO) * dist, Math.cos(ELEVACAO) * Math.SQRT1_2 * dist);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(quadroL, quadroA, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = r.exposicao ?? 1.6;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  if (r.sombrio) {
    cena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    cena.environmentIntensity = 0.6;
    // A mesma exposição do 3D em tempo real (palco-vivo.ts): o atlas de reserva e o modelo vivo saem iguais.
    renderer.toneMappingExposure = 1.2;
  }

  const estados = {} as Record<Estado, { inicio: number; n: number }>;
  let colunas = 0;
  for (const e of ESTADOS) {
    estados[e] = { inicio: colunas, n: QUADROS[e] };
    colunas += QUADROS[e];
  }
  const faixa = Math.min(colunas, COLUNAS_POR_FAIXA);
  const faixas = Math.ceil(colunas / faixa);
  const tela = () => {
    const c = document.createElement('canvas');
    c.width = faixa * quadroL;
    c.height = faixas * DIRECOES * quadroA;
    const g = c.getContext('2d');
    if (!g) throw new Error('sem canvas 2d');
    return { c, g };
  };
  const atlas = comCorpo ? tela() : null;
  const maos = comCorpo && r.equipamento ? { d: [] as number[], e: [] as number[] } : null;
  const telas = montadas.map(() => tela());

  const estilo = r.manga && !r.sombrio ? luzEmFaixas() : null;
  if (estilo) {
    for (const cm of montadas) for (const extra of cm.extras) {
      for (const m of malhas(extra)) m.material = estilo(m.material);
    }
  }
  const bacia = mt.ossos.get('pelvis') ?? (r.apoiarNoChao ? mt.ossos.get('base') : null) ?? null;
  const aplicar = (cm: CamadaMontada | null) => {
    for (const m of corpo) {
      const materiaisDoQuadro = (cm?.mats.get(m) ?? originais.get(m)) ?? m.material;
      m.material = estilo ? estilo(materiaisDoQuadro) : materiaisDoQuadro;
      // O que a camada pinta vem depois da máscara do resto do corpo.
      m.renderOrder = cm?.pinta.has(m) ? 1 : 0;
    }
    for (const outra of montadas) for (const x of outra.extras) x.visible = outra === cm;
  };

  for (let d = 0; d < DIRECOES; d++) {
    // A direção na grade: (cos a, sin a) em (x, z); o modelo olha para +z.
    const a = (d * Math.PI * 2) / DIRECOES;
    pivo.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    for (const e of ESTADOS) {
      const base = BASE[e];
      const solto = ehVariante(e) || ehMovimento(e);
      const c = ehVariante(e) ? variantes[e] : ehMovimento(e) ? (movimentos.get(e) ?? null) : clipes[base];
      let inicioDaBacia = new THREE.Vector3();
      const n = QUADROS[e];
      for (let i = 0; i < n; i++) {
        // Os ciclos repartem a volta toda; o golpe e a morte vão do começo ao fim (o último quadro é o fim).
        const ciclo = ehMovimento(e) ? MOVIMENTOS[e].ciclo : !ehVariante(e) && (base === 'parado' || base === 'andar' || base === 'conjurar');
        const duracao = c?.duration ?? 0;
        const t = Math.max(0, ciclo ? (duracao * i) / n : (duracao * i) / Math.max(1, n - 1) - (i === n - 1 ? 1e-3 : 0));
        // O giro: uma volta inteira do corpo ao longo do golpe.
        pivo.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)) + (e === 'golpeGiro' ? (2 * Math.PI * i) / n : 0);
        mt.grupo.position.set(0, 0, 0);
        if (base === e || solto) pose(mt, c, t);
        else poseAndando(mt, clipes.andar, ((clipes.andar?.duration ?? 0) * i) / n, c, t);
        // Os golpes de arma avançam o corpo (o bote do corte pesado): a bacia fica no lugar do começo, no chão, para
        // o corpo não sair do quadro (o jogo já anda a entidade).
        if ((solto || r.apoiarNoChao) && bacia) {
          if (i === 0) inicioDaBacia = pivo.worldToLocal(bacia.getWorldPosition(new THREE.Vector3()));
          const agora = pivo.worldToLocal(bacia.getWorldPosition(new THREE.Vector3()));
          mt.grupo.position.set(inicioDaBacia.x - agora.x, 0, inicioDaBacia.z - agora.z);
          mt.grupo.updateMatrixWorld(true);
        }
        // Marco 40 (13/11/2026): o voo deitado (o nado da UAL) fica com o corpo todo acima do chão.
        if (e === 'voar') {
          pivo.updateMatrixWorld(true);
          const limites = new THREE.Box3().setFromObject(mt.grupo, true);
          if (limites.min.y < 0) mt.grupo.position.y -= limites.min.y;
        }
        if (r.apoiarNoChao) {
          mt.grupo.position.add(apoio);
          pivo.updateMatrixWorld(true);
          const limites = new THREE.Box3().setFromObject(mt.grupo,true);
          if(limites.min.y<0)mt.grupo.position.y-=limites.min.y;
        }
        // D-188, adendo (20/11/2026): montado, as pernas abraçam o lobo e o urso; a de lá some atrás do bicho.
        cena.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        posarNaSela(mt.grupo, e === 'montar', camera);
        // As criaturas de geometria: o tronco do estado de base (o passo delas não se separa).
        mt.animar?.(base, ciclo ? i / n : i / Math.max(1, n - 1));
        // O pivô girou: as matrizes do mundo (e a da câmera) valem para as medidas das mãos.
        cena.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        const coluna = estados[e].inicio + i;
        const x = (coluna % faixa) * quadroL;
        const y = (Math.floor(coluna / faixa) * DIRECOES + d) * quadroA;
        let dx = 0;
        let dy = 0;
        if (maos || referenciaMaos) {
          const iMao = (d * colunas + coluna) * 5;
          const dAnterior = referenciaMaos?.d.slice(iMao, iMao + 5);
          const eAnterior = referenciaMaos?.e.slice(iMao, iMao + 5);
          if (dAnterior?.length === 5 && eAnterior?.length === 5) {
            const dAtual = medirMao(mt, 'r', camera, quadroL, quadroA, PX_CELULA);
            const eAtual = medirMao(mt, 'l', camera, quadroL, quadroA, PX_CELULA);
            dx = (dAnterior[0] ?? 0) - (dAtual[0] ?? 0);
            dy = (dAnterior[1] ?? 0) - (dAtual[1] ?? 0);
            // O UAL pode mudar a origem do golpe. A mesma translação nas duas mãos
            // preserva o encaixe da armadura; mudança na pose pede um atlas novo.
            const perto = (a: number, b: number) => Math.abs(a - b) <= 0.025;
            if (!perto(dx, (eAnterior[0] ?? 0) - (eAtual[0] ?? 0)) || !perto(dy, (eAnterior[1] ?? 0) - (eAtual[1] ?? 0)) ||
                !perto((dAnterior[2] ?? 0), (dAtual[2] ?? 0)) || !perto((eAnterior[2] ?? 0), (eAtual[2] ?? 0)) ||
                !perto((dAnterior[3] ?? 0), (dAtual[3] ?? 0)) || !perto((eAnterior[3] ?? 0), (eAtual[3] ?? 0))) {
              throw new Error(`Pose incompatível com a armadura: ${r.nome} / ${e} / ${d}:${i}`);
            }
            maos?.d.push(...dAnterior);
            maos?.e.push(...eAnterior);
          } else {
            maos?.d.push(...medirMao(mt, 'r', camera, quadroL, quadroA, PX_CELULA, pele));
            maos?.e.push(...medirMao(mt, 'l', camera, quadroL, quadroA, PX_CELULA, pele));
          }
        }
        const copiar = (g: CanvasRenderingContext2D) => {
          if (dx || dy) {
            g.save();
            g.beginPath();
            g.rect(x, y, quadroL, quadroA);
            g.clip();
            g.drawImage(renderer.domElement, x + dx, y + dy);
            g.restore();
          } else {
            g.drawImage(renderer.domElement, x, y);
          }
        };
        if (atlas) {
          aplicar(null);
          renderer.render(cena, camera);
          copiar(atlas.g);
        }
        montadas.forEach((cm, j) => {
          aplicar(cm);
          renderer.render(cena, camera);
          const tela = telas[j];
          if (tela) copiar(tela.g);
        });
      }
    }
  }
  renderer.dispose();
  if (atlas) posProcessar(atlas.g, atlas.c.width, atlas.c.height);
  const saidas = telas.map((t, j) => {
    return posProcessar(t.g, t.c.width, t.c.height, montadas[j]?.pedido.tingir ?? false)
      ? t.c.toDataURL('image/png') : '';
  });
  return {
    png: atlas ? atlas.c.toDataURL('image/png') : '',
    camadas: saidas,
    maos,
    quadroL,
    quadroA,
    ancoraX: quadroL / 2,
    ancoraY: (topo / q.altura) * quadroA,
    pxCelula: PX_CELULA,
    colunas,
    faixa,
    estados,
  };
}

/** Os clipes que só o 3D em tempo real usa (as variações de golpe e a preparação das magias). */
const CLIPES_DO_TEMPO_REAL = ['ual1:Sword_Attack', 'ual2:Sword_Regular_B', 'ual2:Sword_Regular_C', 'ual1:Punch_Cross', 'ual1:Punch_Jab',
  'ual2:Melee_Hook', 'ual2:TreeChopping_Loop', 'ual1:Spell_Simple_Enter'];

/** Exporta o rig já montado com os clipes de origem usados no atlas. */
async function exportarModelo(r: Receita, urls: Urls): Promise<string> {
  const { grupo } = await montar(r, urls);
  // Marco 37 (05/11/2026): mais os golpes alternados e a preparação das magias do 3D em tempo real (palco-vivo.ts).
  const nomes = new Set([...Object.values(r.animacoes ?? {}), ...Object.values(VARIANTES), ...Object.values(MOVIMENTOS).map((m) => m.clipe), ...CLIPES_DO_TEMPO_REAL]);
  const animations = await Promise.all([...nomes].map(nome => clipe(nome, urls)));
  grupo.name = r.nome;
  // Marco 37 (04/11/2026): o modelo do jogo em tempo real tem 48 px × dpr na tela. Sem mapas de normal e com as
  // texturas até 512 px, o GLB cai de 23 MB para poucos MB sem perda visível nesse tamanho.
  for (const m of malhas(grupo)) {
    for (const mat of materiais(m)) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.normalMap = null;
        mat.needsUpdate = true;
        // As texturas em WebP (EXT_texture_webp, lido pelo GLTFLoader): um quinto do PNG.
        for (const t of [mat.map, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap, mat.alphaMap]) if (t) t.userData.mimeType = 'image/webp';
      }
    }
  }
  const glb = await new GLTFExporter().parseAsync(grupo, { binary: true, animations, maxTextureSize: 512 });
  if (!(glb instanceof ArrayBuffer)) throw new Error('Exportação GLB não retornou bytes');
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => { reject(new Error('Falha ao codificar o GLB')); };
    leitor.onload = () => {
      if (typeof leitor.result !== 'string') { reject(new Error('Codificação GLB inválida')); return; }
      resolve(leitor.result.split(',')[1] ?? '');
    };
    leitor.readAsDataURL(new Blob([glb], { type: 'model/gltf-binary' }));
  });
}

declare global {
  interface Window {
    personagens: { renderizarAtlas: typeof renderizarAtlas; renderizarArmas: typeof renderizarArmas; exportarModelo: typeof exportarModelo };
  }
}
window.personagens = { renderizarAtlas, renderizarArmas, exportarModelo };
