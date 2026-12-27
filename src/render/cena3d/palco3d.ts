// O palco da cena 3D (protótipo, 09/12/2026, D-220): um WebGLRenderer só, no canvas da página, com a câmera
// ortográfica isométrica que segue um ponto (células). Sem o Pixi: o chão, o cenário, as construções e os
// personagens vivem na mesma cena, e a profundidade sai do z-buffer (a ordem de desenho da cena 2D some).
// O tom (ACES, exposição 1,2, sRGB) e o reflexo de ambiente são os do palco vivo, para os personagens saírem iguais
// aos de hoje.

import * as THREE from 'three';
import { ambiente3d } from './ambiente3d';
import { direcaoDaCamera, meiaVista } from './escala';
import { parar } from './parados';
import { TETO_DPR } from '../stage';
import { CELULA_PX } from '../camera-calculo';

export interface Palco3d {
  renderer: THREE.WebGLRenderer;
  cena: THREE.Scene;
  camera: THREE.OrthographicCamera;
  canvas: HTMLCanvasElement;
  /** O contexto do canvas (para o `finish` da medida). */
  gl: WebGL2RenderingContext | WebGLRenderingContext;
  zoom: number;
  /** Centra a câmera no ponto (células; `altura` em unidades). */
  seguir: (x: number, y: number, altura: number) => void;
  /**
   * 10/12/2026 (D-221): a câmera da cena 2D. O ponto (`x`, `y`) do chão no nível zero (células) aparece em
   * (`telaX`, `telaY`) px CSS, com `zoom` (o mesmo da câmera do Pixi, que desenha por cima).
   */
  alinhar: (x: number, y: number, zoom: number, telaX: number, telaY: number) => void;
  /** Largura e altura da tela (px CSS). */
  tamanho: () => { largura: number; altura: number };
  /** 12/12/2026: o tamanho do desenho (px de CSS), quando não é o do host (o painel da visão da party). */
  dimensionar: (largura: number, altura: number, resolucao?: number) => void;
  desenhar: () => void;
  destruir: () => void;
}

/** Distância da câmera ao alvo (unidades): longe o bastante para o relevo e as árvores não saírem do recorte. */
const DISTANCIA = 60;

export class FalhaAoCriarWebGL3d extends Error {}

export function criarPalco3d(host: HTMLElement, zoom = 1, embaixo = false): Palco3d {
  const canvas = document.createElement('canvas');
  canvas.className = embaixo ? 'palco-3d palco-3d-jogo' : 'palco-3d';
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  // O estêncil é do contorno do jogador (26/12/2026, D-249; contorno3d.ts).
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: 'high-performance' });
  } catch (cause) {
    throw new FalhaAoCriarWebGL3d('WebGL 2 indisponível para o mundo', { cause });
  }
  if (embaixo) host.prepend(canvas);
  else host.append(canvas);
  renderer.setPixelRatio(Math.min(TETO_DPR, Math.max(1, globalThis.devicePixelRatio || 1)));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // 1,2 no palco vivo, que tem a luz dele; aqui o sol e o céu já somam (o chão lavava).
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.setClearColor(0x05060a, 1);
  const cena = new THREE.Scene();
  // 27/12/2026 (D-257): a raiz não anda. Refeita a cada desenho, ela obrigava a cena inteira a se refazer (parados.ts).
  parar(cena);
  // O reflexo de ambiente do palco vivo (os metais e o couro das armaduras ficam pretos sem ele).
  const ambiente = ambiente3d(renderer);
  cena.environment = ambiente;
  cena.environmentIntensity = 0.6;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCIA * 2 + 40);
  const dir = direcaoDaCamera();
  let largura = 1;
  let altura = 1;
  const palco: Palco3d = {
    renderer,
    cena,
    camera,
    canvas,
    gl: renderer.getContext(),
    zoom,
    seguir: (x, y, h) => {
      camera.position.set(x + dir.x * DISTANCIA, h + dir.y * DISTANCIA, y + dir.z * DISTANCIA);
      camera.lookAt(x, h, y);
    },
    alinhar: (x, y, z, telaX, telaY) => {
      const porUnidade = CELULA_PX * z;
      palco.zoom = z;
      camera.left = -telaX / porUnidade;
      camera.right = (largura - telaX) / porUnidade;
      camera.top = telaY / porUnidade;
      camera.bottom = -(altura - telaY) / porUnidade;
      camera.updateProjectionMatrix();
      camera.position.set(x + dir.x * DISTANCIA, dir.y * DISTANCIA, y + dir.z * DISTANCIA);
      camera.lookAt(x, 0, y);
    },
    tamanho: () => ({ largura, altura }),
    dimensionar: (l, a, resolucao = renderer.getPixelRatio()) => {
      if (l === largura && a === altura && resolucao === renderer.getPixelRatio()) return;
      largura = Math.max(1, l);
      altura = Math.max(1, a);
      renderer.setDrawingBufferSize(largura, altura, resolucao);
      // O canvas fica no canto, do tamanho do Pixi (que a visão da party reduz ao painel).
      canvas.style.width = `${largura}px`;
      canvas.style.height = `${altura}px`;
    },
    desenhar: () => {
      renderer.render(cena, camera);
    },
    destruir: () => {
      observador.disconnect();
      ambiente.dispose();
      renderer.dispose();
      // dispose solta os objetos do Three, mas o navegador pode manter o contexto
      // e seus buffers até coletar o canvas. Cada sala tem seu próprio canvas.
      if (!palco.gl.isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    },
  };
  const ajustar = () => {
    largura = Math.max(1, host.clientWidth);
    altura = Math.max(1, host.clientHeight);
    renderer.setSize(largura, altura, false);
    const m = meiaVista(largura, altura, palco.zoom);
    camera.left = -m.x;
    camera.right = m.x;
    camera.top = m.y;
    camera.bottom = -m.y;
    camera.updateProjectionMatrix();
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(host);
  ajustar();
  return palco;
}
