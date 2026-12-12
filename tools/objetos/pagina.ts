// Página da ferramenta de objetos (marco 31, 31/10/2026, D-130): roda no Chromium do Playwright, carrega os modelos
// glTF dos pacotes CC0 (servidos de .brutos/ pela ferramenta) e renderiza cada receita no ângulo do isométrico do jogo
// (câmera ortográfica a 45° de giro e 30° de elevação: o chão sai 2:1), com a luz do clima sombrio: a principal quente
// de cima à esquerda, um recorte frio por trás e pouca luz ambiente. Depois, no canvas: menos saturação e um contorno
// escuro fino na silhueta. Devolve o PNG e a âncora dos pés (o ponto do chão no centro da célula).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarComEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Receita } from './receitas';
import { modeloProcedural } from '../../src/render/procedural/procedurais';
import { montarPeca } from '../../src/render/procedural/descidas';
import type { Escadaria } from '../../src/world/escadaria';

/** Pixels por célula na saída (o jogo desenha com a metade: 48 px por célula, nítido em tela de alta densidade). */
const PX_CELULA = 96;
const ELEVACAO = Math.PI / 6;
const DESSATURAR = 0.22;

export interface Saida {
  png: string;
  largura: number;
  altura: number;
  /** A âncora dos pés em px da imagem. */
  ancoraX: number;
  ancoraY: number;
}

const carregador = new GLTFLoader();
const cache = new Map<string, Promise<{ cena: THREE.Group; animacoes: THREE.AnimationClip[] }>>();

function carregar(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = carregador.loadAsync(url).then((g) => ({ cena: g.scene, animacoes: g.animations }));
    cache.set(url, p);
  }
  return p;
}

/** O tamanho do modelo (em unidades dele) e as animações: para calibrar as receitas. */
export async function medir(url: string): Promise<{ tamanho: number[]; animacoes: string[] }> {
  const { cena, animacoes } = await carregar(url);
  const caixa = new THREE.Box3().setFromObject(cena);
  const t = caixa.getSize(new THREE.Vector3());
  return { tamanho: [t.x, t.y, t.z].map((v) => Math.round(v * 100) / 100), animacoes: animacoes.map((a) => a.name) };
}

async function montar(receita: Receita, base: (m: string) => { url: string; escala: number }): Promise<THREE.Group> {
  const grupo = new THREE.Group();
  for (const peca of receita.pecas) {
    // Marco 43 (D-177): os modelos procedurais (`p:`) nascem aqui, sem arquivo.
    const procedural = peca.m.startsWith('p:') ? modeloProcedural(peca.m) : null;
    if (peca.m.startsWith('p:') && !procedural) throw new Error(`modelo procedural desconhecido: ${peca.m}`);
    const { url, escala } = procedural ? { url: '', escala: 1 } : base(peca.m);
    const { cena, animacoes } = procedural ? { cena: procedural, animacoes: [] as THREE.AnimationClip[] } : await carregar(url);
    const copia = procedural ? cena : clonarComEsqueleto(cena);
    const pose = peca.animacao;
    if (pose) {
      const clipe = animacoes.find((a) => a.name === pose.nome);
      if (clipe) {
        const mixer = new THREE.AnimationMixer(copia);
        const acao = mixer.clipAction(clipe);
        acao.play();
        mixer.setTime(clipe.duration * pose.t);
      }
    }
    const k = escala * (peca.escala ?? 1);
    const [ex = 1, ey = 1, ez = 1] = peca.estica ?? [];
    copia.scale.set(k * ex, k * ey, k * ez);
    const [x = 0, y = 0, z = 0] = peca.p ?? [];
    copia.position.set(x, y, z);
    copia.rotation.y = ((peca.giro ?? 0) * Math.PI) / 180;
    if (peca.cor) {
      copia.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          o.material = mats.map((m: THREE.Material) => {
            const c = m.clone();
            if (c instanceof THREE.MeshStandardMaterial) c.color.multiply(new THREE.Color(peca.cor));
            return c;
          });
        }
      });
    }
    grupo.add(copia);
  }
  grupo.rotation.y = ((receita.giro ?? 0) * Math.PI) / 180;
  return grupo;
}

/** Renderiza a receita. `base` diz a URL e a escala (células por unidade) de cada modelo. */
export async function renderizar(receita: Receita, base: (m: string) => { url: string; escala: number }): Promise<Saida> {
  const cena = new THREE.Scene();
  const grupo = await montar(receita, base);
  cena.add(grupo);
  grupo.updateMatrixWorld(true);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  const dist = 20;
  camera.position.set(Math.cos(ELEVACAO) * Math.SQRT1_2 * dist, Math.sin(ELEVACAO) * dist, Math.cos(ELEVACAO) * Math.SQRT1_2 * dist);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  // A caixa da tela: os cantos da caixa do grupo (e o ponto dos pés) no espaço da câmera.
  const caixa = new THREE.Box3().setFromObject(grupo);
  caixa.expandByPoint(new THREE.Vector3(0, 0, 0));
  const inv = camera.matrixWorldInverse;
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const cx of [caixa.min.x, caixa.max.x]) {
    for (const cy of [caixa.min.y, caixa.max.y]) {
      for (const cz of [caixa.min.z, caixa.max.z]) {
        const v = new THREE.Vector3(cx, cy, cz).applyMatrix4(inv);
        x0 = Math.min(x0, v.x);
        x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
    }
  }
  // Na câmera, uma célula no eixo x do chão mede √2/2 na horizontal: o jogo usa 48·√2/2 px; aqui, PX_CELULA·√2/2.
  const folga = 0.06;
  [x0, x1, y0, y1] = [x0 - folga, x1 + folga, y0 - folga, y1 + folga];
  const largura = Math.ceil((x1 - x0) * PX_CELULA);
  const altura = Math.ceil((y1 - y0) * PX_CELULA);
  camera.left = x0;
  camera.right = x0 + largura / PX_CELULA;
  camera.top = y1;
  camera.bottom = y1 - altura / PX_CELULA;
  camera.updateProjectionMatrix();

  cena.add(new THREE.HemisphereLight(0x8a96b0, 0x1a1410, 0.55));
  const principal = new THREE.DirectionalLight(0xffd9a8, 2.6);
  principal.position.set(-4, 9, 6);
  cena.add(principal);
  const recorte = new THREE.DirectionalLight(0x7fa6ff, 1.4);
  recorte.position.set(-6, 5, -7);
  cena.add(recorte);
  const enchimento = new THREE.DirectionalLight(0xffffff, 0.35);
  enchimento.position.set(6, 3, 4);
  cena.add(enchimento);
  if (receita.luz) {
    const l = new THREE.PointLight(receita.luz.cor, receita.luz.forca, 3, 1.5);
    l.position.set(...receita.luz.p);
    cena.add(l);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(largura, altura, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = receita.exposicao ?? 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.render(cena, camera);

  // O ponto dos pés: a origem do chão na imagem.
  const pe = new THREE.Vector3(0, 0, 0).applyMatrix4(inv);
  const ancoraX = (pe.x - x0) * PX_CELULA;
  const ancoraY = (y1 - pe.y) * PX_CELULA;

  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const g = tela.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  g.drawImage(renderer.domElement, 0, 0);
  posProcessar(g, largura, altura);
  renderer.dispose();
  return { png: tela.toDataURL('image/png'), largura, altura, ancoraX, ancoraY };
}

/** Menos saturação e o contorno escuro de 1 px por fora da silhueta (o mesmo para todos os pacotes). */
function posProcessar(g: CanvasRenderingContext2D, l: number, a: number): void {
  const img = g.getImageData(0, 0, l, a);
  const px = img.data;
  const alfa = (x: number, y: number) => (x < 0 || y < 0 || x >= l || y >= a ? 0 : (px[(y * l + x) * 4 + 3] ?? 0));
  const contorno: number[] = [];
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      const i = (y * l + x) * 4;
      const al = px[i + 3] ?? 0;
      if (al === 0) {
        const vizinho = Math.max(alfa(x - 1, y), alfa(x + 1, y), alfa(x, y - 1), alfa(x, y + 1));
        if (vizinho > 120) contorno.push(i);
        continue;
      }
      const r = px[i] ?? 0;
      const gg = px[i + 1] ?? 0;
      const b = px[i + 2] ?? 0;
      const lum = 0.3 * r + 0.59 * gg + 0.11 * b;
      px[i] = r + (lum - r) * DESSATURAR;
      px[i + 1] = gg + (lum - gg) * DESSATURAR;
      px[i + 2] = b + (lum - b) * DESSATURAR;
    }
  }
  for (const i of contorno) {
    px[i] = 10;
    px[i + 1] = 8;
    px[i + 2] = 12;
    px[i + 3] = 150;
  }
  g.putImageData(img, 0, 0);
}

/** Marco 57 (28/11/2026, D-210): a peça de escadaria em partes (descidas.ts), todas no mesmo quadro e na mesma âncora. */
export interface SaidaPeca {
  largura: number;
  altura: number;
  ancoraX: number;
  ancoraY: number;
  partes: Record<string, string>;
}

const SO_PROFUNDIDADE = new THREE.MeshBasicMaterial({ colorWrite: false });

function renderizarPeca(e: Escadaria): SaidaPeca {
  const m = montarPeca(e);
  const cena = new THREE.Scene();
  cena.add(m.grupo);
  m.grupo.updateMatrixWorld(true);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  const dist = 20;
  camera.position.set(Math.cos(ELEVACAO) * Math.SQRT1_2 * dist, Math.sin(ELEVACAO) * dist, Math.cos(ELEVACAO) * Math.SQRT1_2 * dist);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const inv = camera.matrixWorldInverse;
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  const v = new THREE.Vector3();
  m.grupo.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData['parte'] === 'oclusor') return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
  });
  const folga = 0.08;
  [x0, x1, y0, y1] = [x0 - folga, x1 + folga, y0 - folga, y1 + folga];
  const largura = Math.ceil((x1 - x0) * PX_CELULA);
  const altura = Math.ceil((y1 - y0) * PX_CELULA);
  camera.left = x0;
  camera.right = x0 + largura / PX_CELULA;
  camera.top = y1;
  camera.bottom = y1 - altura / PX_CELULA;
  camera.updateProjectionMatrix();
  cena.add(new THREE.HemisphereLight(0x8a96b0, 0x2a2420, 0.75));
  const principal = new THREE.DirectionalLight(0xffd9a8, 2.1);
  principal.position.set(-4, 9, 6);
  cena.add(principal);
  const recorte = new THREE.DirectionalLight(0x7fa6ff, 1.2);
  recorte.position.set(-6, 5, -7);
  cena.add(recorte);
  // As faces viradas para quem olha (sul e leste) recebem a luz de frente, fraca e fria (senão saem pretas).
  const enchimento = new THREE.DirectionalLight(0xc8d0e0, 1.9);
  enchimento.position.set(7, 4, 2);
  cena.add(enchimento);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(largura, altura, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const malhas: THREE.Mesh[] = [];
  m.grupo.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const malha = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      malha.userData['material'] = malha.material;
      malhas.push(malha);
    }
  });
  const ler = (): ImageData => {
    const c = document.createElement('canvas');
    c.width = largura;
    c.height = altura;
    const g = c.getContext('2d');
    if (!g) throw new Error('sem canvas 2d');
    g.drawImage(renderer.domElement, 0, 0);
    return g.getImageData(0, 0, largura, altura);
  };
  // A imagem com tudo (para o contorno de fora) e uma por parte, com as outras só tapando.
  renderer.render(cena, camera);
  const tudo = ler();
  const nomes = [...new Set(malhas.map((o) => String(o.userData['parte'])))].filter((n) => n !== 'oclusor');
  const partes: Record<string, string> = {};
  for (const nome of nomes) {
    for (const o of malhas) {
      const minha = o.userData['parte'] === nome;
      o.material = minha ? (o.userData['material'] as THREE.Material) : SO_PROFUNDIDADE;
      o.renderOrder = minha ? 0 : -1;
    }
    renderer.render(cena, camera);
    const img = ler();
    tratarParte(img, tudo);
    const c = document.createElement('canvas');
    c.width = largura;
    c.height = altura;
    c.getContext('2d')?.putImageData(img, 0, 0);
    partes[nome] = c.toDataURL('image/png');
  }
  renderer.dispose();
  const pe = new THREE.Vector3(0, 0, 0).applyMatrix4(inv);
  return { largura, altura, ancoraX: (pe.x - x0) * PX_CELULA, ancoraY: (y1 - pe.y) * PX_CELULA, partes };
}

/** Menos saturação e o contorno escuro só por fora da silhueta da peça inteira (as partes se encostam sem traço). */
function tratarParte(img: ImageData, tudo: ImageData): void {
  const { width: l, height: a } = img;
  const px = img.data;
  const alfaTudo = (x: number, y: number) => (x < 0 || y < 0 || x >= l || y >= a ? 0 : (tudo.data[(y * l + x) * 4 + 3] ?? 0));
  const alfa = (x: number, y: number) => (x < 0 || y < 0 || x >= l || y >= a ? 0 : (px[(y * l + x) * 4 + 3] ?? 0));
  const contorno: number[] = [];
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      const i = (y * l + x) * 4;
      if ((px[i + 3] ?? 0) === 0) {
        if (alfaTudo(x, y) === 0 && Math.max(alfa(x - 1, y), alfa(x + 1, y), alfa(x, y - 1), alfa(x, y + 1)) > 120) contorno.push(i);
        continue;
      }
      const r = px[i] ?? 0;
      const g = px[i + 1] ?? 0;
      const b = px[i + 2] ?? 0;
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      px[i] = r + (lum - r) * DESSATURAR;
      px[i + 1] = g + (lum - g) * DESSATURAR;
      px[i + 2] = b + (lum - b) * DESSATURAR;
    }
  }
  for (const i of contorno) {
    px[i] = 10;
    px[i + 1] = 8;
    px[i + 2] = 12;
    px[i + 3] = 150;
  }
}

export type Modelos = Record<string, { url: string; escala: number }>;

declare global {
  interface Window {
    objetos: { renderizar: (r: Receita, m: Modelos) => Promise<Saida>; medir: typeof medir; peca: (e: Escadaria) => Promise<SaidaPeca> };
  }
}
window.objetos = {
  renderizar: (r, m) =>
    renderizar(r, (nome) => {
      const b = m[nome];
      if (!b) throw new Error(`modelo sem caminho: ${nome}`);
      return b;
    }),
  medir,
  peca: (e) => Promise.resolve(renderizarPeca(e)),
};
