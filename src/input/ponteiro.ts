// Gestos no mapa (§4.8):
// - toque/clique curto sem arrastar -> ir até o ponto tocado (marco 26: o ponto contínuo, não o centro da célula);
// - segurar parado por 300 ms -> seguir o dedo, recalculando o caminho a cada célula (D-012);
// - arrastar além da zona morta (3 px no toque, 6 px no mouse) -> mover a câmera; acima de 4 px
//   o clique é suprimido;
// - dois dedos -> pinça de zoom ancorada no ponto médio, com arrasto;
// - roda do mouse -> zoom ±0.1 ancorado no cursor.
// Marco 26 (26/10/2026, D-115): o mouse não espera soltar. O botão esquerdo age ao apertar (vai ao ponto, seleciona o
// hostil) e, segurado, guia o personagem como o joystick: o vetor de tela do personagem até o cursor, a cada quadro
// (o personagem anda e o cursor parado muda de direção), pela inversa da projeção; soltar para. A câmera passa a ser
// arrastada com o botão do meio ou o direito. O toque segue como antes.

import type { Celula } from '../core/comandos';
import type { Camera } from '../render/camera';
import { PARADO, rumoMudou, vetorDaTela, type Rumo } from './direcao';

const SEGURAR_MS = 300;
const ZONA_MORTA_TOQUE_PX = 3;
const ZONA_MORTA_MOUSE_PX = 6;
const SUPRIME_CLIQUE_PX = 4;
const PASSO_RODA = 0.1;
const CACHE_RETANGULO_MS = 100;
/**
 * D-115: segurando o botão esquerdo por isto (ou movendo o cursor), o mouse passa a guiar. Marco 53 (22/11/2026,
 * D-203): eram 120 ms, menos que um clique comum; o clique virava "guiar" e, ao soltar, o personagem parava.
 */
export const GUIAR_APOS_MS = 260;
/**
 * Marco 53 (22/11/2026, D-203): no modo janela, o cursor encostado na borda da tela desliza a câmera para aquele lado
 * (antes, só arrastando com o botão do meio ou o direito). A faixa da borda (px) e a velocidade máxima (px de tela por
 * segundo), que cresce quanto mais perto da beirada.
 */
export const BORDA_PX = 28;
export const BORDA_VELOCIDADE = 900;

/** Marco 53 (D-203): quanto a câmera anda num eixo (px de tela por segundo, com sinal) com o cursor em `p` de `lado`. */
export function velocidadeDaBorda(p: number, lado: number): number {
  if (lado <= BORDA_PX * 3) return 0;
  if (p < BORDA_PX) return -BORDA_VELOCIDADE * (1 - Math.max(0, p) / BORDA_PX);
  if (p > lado - BORDA_PX) return BORDA_VELOCIDADE * (1 - Math.max(0, lado - p) / BORDA_PX);
  return 0;
}

/** Marco 53 (D-203): soltar até aqui depois de apertar, sem arrastar, ainda é um clique: segue até o ponto. */
const CLIQUE_ATE_MS = 400;
/** D-115: com o cursor a menos disto do personagem (px de tela), ele para. */
export const PARADO_PERTO_PX = 14;

type Gesto = 'nenhum' | 'pendente' | 'arrastando' | 'seguindo' | 'pinca' | 'ignorando';

interface Ponto {
  x: number;
  y: number;
  inicioX: number;
  inicioY: number;
  tipo: string;
}

export interface OpcoesPonteiro {
  camera: Camera;
  /** Marco 53 (22/11/2026, D-203): a sensibilidade do zoom das Configurações (1 = a de sempre). */
  sensibilidade?: () => number;
  /** Marco 53 (D-203): a câmera olha para onde o mouse aponta (Configurações). */
  cameraNoMouse?: () => boolean;
  /** Marco 53 (D-203): o cursor na borda desliza a câmera (no modo janela; Configurações). */
  cameraNaBorda?: () => boolean;
  /** A célula tocada (para achar quem está nela) e o ponto contínuo exato. `false`: não andou (selecionou um alvo). */
  aoIrPara: (celula: Celula, ponto: Celula, tela: Celula, seguindo: boolean) => boolean;
  cancelarClique?: () => void;
  /** D-115: o mouse guiando como o joystick (sem isto, o mouse se comporta como o toque). */
  guiar?: {
    /** O personagem local na tela (px do alvo), ou null sem personagem. */
    posicaoNaTela: () => { x: number; y: number } | null;
    aoMudarDirecao: (rumo: Rumo) => void;
    isometrico: () => boolean;
  };
}

export interface Ponteiro {
  /** A cada quadro: o mouse segurado reavalia a direção (o personagem andou). */
  atualizar: (agoraMs: number) => void;
  /** Marco 40 (13/11/2026): a célula sob o cursor (ou o último toque), para mirar as skills postas no campo. */
  celulaDoCursor: (sobreMapa?: boolean) => Celula | null;
  /** Direção contínua até o mouse no mapa ou capturado por um botão do HUD. */
  rumoDoMouse: (capturado?: PointerEvent) => Rumo;
  desligar: () => void;
}

interface MouseGuiando {
  id: number;
  x: number;
  y: number;
  inicioX: number;
  inicioY: number;
  desdeMs: number;
  guiando: boolean;
  /** O clique selecionou um alvo: segurar não guia. */
  semGuiar: boolean;
}

/**
 * Marco 53 (22/11/2026, D-203): o zoom da roda proporcional ao giro. A roda comum (um "clique" de 100 px) dá os
 * mesmos ±0,1 de antes; a pinça do touchpad (o navegador manda a roda com Ctrl, dezenas de eventos pequenos) passava
 * ±0,1 a cada um e voava do mínimo ao máximo num gesto. Agora cada evento conta o quanto girou.
 */
export function zoomDaRoda(zoom: number, ev: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>, sensibilidade = 1): number {
  const px = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaMode === 2 ? ev.deltaY * 400 : ev.deltaY;
  const giro = Math.max(-200, Math.min(200, px));
  // A pinça (Ctrl) vem em passos de poucos px: pesa mais por px, mas sem o salto fixo de antes.
  const porPx = (ev.ctrlKey ? 0.006 : PASSO_RODA / 100) * sensibilidade;
  return zoom * Math.exp(-giro * porPx);
}

export function ligarPonteiro(alvo: HTMLElement, opcoes: OpcoesPonteiro): Ponteiro {
  const { camera, guiar } = opcoes;
  const pontos = new Map<number, Ponto>();
  let gesto: Gesto = 'nenhum';
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let ultimaCelula: Celula | null = null;
  let pinca = { distancia: 1, zoom: 1, meioX: 0, meioY: 0 };
  let mouse: MouseGuiando | null = null;
  let rumo: Rumo = PARADO;
  /** Marco 53 (D-203): o cursor do mouse sobre o mapa (null fora dele) e o último quadro, para a borda. */
  let mouseNaTela: { x: number; y: number } | null = null;
  let quadroAntes = -1;

  let retangulo = alvo.getBoundingClientRect();
  let retanguloEm = 0;
  const local = (ev: PointerEvent | WheelEvent) => {
    const agora = performance.now();
    if (agora - retanguloEm > CACHE_RETANGULO_MS) {
      retangulo = alvo.getBoundingClientRect();
      retanguloEm = agora;
    }
    return { x: ev.clientX - retangulo.left, y: ev.clientY - retangulo.top };
  };

  // Marco 40 (13/11/2026): o último ponto do cursor na tela (a célula sai na hora, com a câmera de agora).
  let cursor: { x: number; y: number } | null = null;
  const irParaPonto = (p: { x: number; y: number }): boolean => {
    const celula = camera.celulaSob(p.x, p.y);
    if (ultimaCelula && ultimaCelula.x === celula.x && ultimaCelula.y === celula.y) return true;
    ultimaCelula = celula;
    return opcoes.aoIrPara(celula, camera.pontoSob(p.x, p.y), p, gesto === 'seguindo');
  };

  const emitirRumo = (novo: Rumo) => {
    if (!guiar || !rumoMudou(rumo, novo)) return;
    rumo = novo;
    guiar.aoMudarDirecao(novo);
  };

  /** D-115: a direção do personagem até o cursor, na projeção atual. */
  const rumoAte = (p: { x: number; y: number } | null) => {
    const eu = guiar?.posicaoNaTela();
    if (!p || !eu || !guiar) return PARADO;
    const dx = p.x - eu.x;
    const dy = p.y - eu.y;
    return Math.hypot(dx, dy) < PARADO_PERTO_PX ? PARADO : vetorDaTela(dx, dy, guiar.isometrico());
  };
  const guiarAgora = () => { emitirRumo(rumoAte(mouse)); };

  const medidasPinca = () => {
    const [a, b] = [...pontos.values()];
    if (!a || !b) return null;
    return { distancia: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), meioX: (a.x + b.x) / 2, meioY: (a.y + b.y) / 2 };
  };

  const aoBaixar = (ev: PointerEvent) => {
    ev.preventDefault();
    alvo.setPointerCapture(ev.pointerId);
    const p = local(ev);
    cursor = p;
    clearTimeout(temporizador);
    if (ev.pointerType === 'mouse' && guiar) {
      mouseNaTela = p;
      // D-115: o botão do meio ou o direito arrastam a câmera; o esquerdo anda na hora.
      pontos.set(ev.pointerId, { x: p.x, y: p.y, inicioX: p.x, inicioY: p.y, tipo: 'mouse' });
      if (ev.button !== 0) {
        opcoes.cancelarClique?.();
        gesto = 'arrastando';
        return;
      }
      gesto = 'nenhum';
      ultimaCelula = null;
      const andou = irParaPonto(p);
      mouse = { id: ev.pointerId, x: p.x, y: p.y, inicioX: p.x, inicioY: p.y, desdeMs: performance.now(), guiando: false, semGuiar: !andou };
      rumo = PARADO;
      return;
    }
    mouseNaTela = null;
    pontos.set(ev.pointerId, { x: p.x, y: p.y, inicioX: p.x, inicioY: p.y, tipo: ev.pointerType });

    if (pontos.size === 1) {
      gesto = 'pendente';
      ultimaCelula = null;
      temporizador = setTimeout(() => {
        if (gesto !== 'pendente') return;
        gesto = 'seguindo';
        const atual = pontos.get(ev.pointerId);
        if (atual) irParaPonto(atual);
      }, SEGURAR_MS);
    } else if (pontos.size === 2) {
      opcoes.cancelarClique?.();
      const m = medidasPinca();
      if (m) {
        gesto = 'pinca';
        pinca = { ...m, zoom: camera.zoom };
      }
    }
  };

  const aoMover = (ev: PointerEvent) => {
    const p = local(ev);
    if (ev.pointerType === 'mouse') {
      cursor = p;
      mouseNaTela = p;
      // Marco 53 (D-203): a câmera olha para onde o mouse aponta (no computador, com o mouse guiando).
      if (guiar && (opcoes.cameraNoMouse?.() ?? true)) camera.mirar({ x: (p.x / Math.max(1, retangulo.width)) * 2 - 1, y: (p.y / Math.max(1, retangulo.height)) * 2 - 1 });
    }
    if (mouse && ev.pointerId === mouse.id) {
      mouse.x = p.x;
      mouse.y = p.y;
      // Marco 53 (D-203): só arrastar de verdade (o dobro da zona morta) vira "guiar" antes do tempo.
      if (!mouse.semGuiar && !mouse.guiando && Math.hypot(p.x - mouse.inicioX, p.y - mouse.inicioY) > ZONA_MORTA_MOUSE_PX * 2) mouse.guiando = true;
      if (mouse.guiando) guiarAgora();
      return;
    }
    const ponto = pontos.get(ev.pointerId);
    if (!ponto) return;
    const dx = p.x - ponto.x;
    const dy = p.y - ponto.y;
    ponto.x = p.x;
    ponto.y = p.y;

    if (gesto === 'pinca') {
      const m = medidasPinca();
      if (!m) return;
      // Marco 53 (D-203): a sensibilidade amansa (ou acelera) a pinça dos dedos também.
      camera.zoomEm(pinca.zoom * Math.pow(m.distancia / pinca.distancia, opcoes.sensibilidade?.() ?? 1), m.meioX, m.meioY);
      camera.arrastar(m.meioX - pinca.meioX, m.meioY - pinca.meioY);
      pinca.meioX = m.meioX;
      pinca.meioY = m.meioY;
      return;
    }
    if (gesto === 'pendente') {
      const zonaMorta = ponto.tipo === 'mouse' ? ZONA_MORTA_MOUSE_PX : ZONA_MORTA_TOQUE_PX;
      if (Math.hypot(p.x - ponto.inicioX, p.y - ponto.inicioY) > zonaMorta) {
        opcoes.cancelarClique?.();
        gesto = 'arrastando';
        clearTimeout(temporizador);
        camera.arrastar(p.x - ponto.inicioX, p.y - ponto.inicioY);
      }
      return;
    }
    if (gesto === 'arrastando') camera.arrastar(dx, dy);
    else if (gesto === 'seguindo') irParaPonto(p);
  };

  const aoSoltar = (ev: PointerEvent) => {
    if (ev.type === 'pointercancel') opcoes.cancelarClique?.();
    if (mouse && ev.pointerId === mouse.id) {
      // Depois de guiar, soltar para na hora (como soltar o joystick); o clique curto segue até o ponto.
      if (mouse.guiando) {
        emitirRumo(PARADO);
        // Marco 53 (D-203): um clique um pouco mais longo, sem arrastar, continua sendo "ir até lá".
        const curto = performance.now() - mouse.desdeMs <= CLIQUE_ATE_MS && Math.hypot(mouse.x - mouse.inicioX, mouse.y - mouse.inicioY) <= ZONA_MORTA_MOUSE_PX * 2;
        if (curto && ev.type === 'pointerup') {
          ultimaCelula = null;
          irParaPonto({ x: mouse.inicioX, y: mouse.inicioY });
        }
      }
      mouse = null;
      pontos.delete(ev.pointerId);
      return;
    }
    const ponto = pontos.get(ev.pointerId);
    if (!ponto) return;
    pontos.delete(ev.pointerId);
    clearTimeout(temporizador);
    const moveu = Math.hypot(ponto.x - ponto.inicioX, ponto.y - ponto.inicioY);
    if (gesto === 'pendente' && moveu <= SUPRIME_CLIQUE_PX && ev.type === 'pointerup') irParaPonto(ponto);
    // Depois de uma pinça, o dedo que sobrar não vira toque nem arrasto até ser solto.
    if (pontos.size === 0) gesto = 'nenhum';
    else if (gesto === 'pinca') gesto = 'ignorando';
  };

  const aoRolar = (ev: WheelEvent) => {
    ev.preventDefault();
    const p = local(ev);
    camera.zoomEm(zoomDaRoda(camera.zoom, ev, opcoes.sensibilidade?.() ?? 1), p.x, p.y);
  };

  const aoSairDaTela = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    // Marco 53 (D-203): o cursor sobre o HUD ou fora da janela não desliza a câmera.
    mouseNaTela = null;
    if (!mouse) camera.mirar(null);
  };
  alvo.addEventListener('pointerleave', aoSairDaTela);
  alvo.addEventListener('pointerdown', aoBaixar);
  alvo.addEventListener('pointermove', aoMover);
  alvo.addEventListener('pointerup', aoSoltar);
  alvo.addEventListener('pointercancel', aoSoltar);
  alvo.addEventListener('wheel', aoRolar, { passive: false });
  return {
    atualizar: (agoraMs) => {
      const dt = quadroAntes < 0 ? 0 : Math.min(0.1, (agoraMs - quadroAntes) / 1000);
      quadroAntes = agoraMs;
      // Marco 53 (D-203): a borda desliza a câmera (não com o botão segurado, que guia o personagem).
      if (guiar && mouseNaTela && !mouse && dt > 0 && camera.modo === 'janela' && (opcoes.cameraNaBorda?.() ?? true)) {
        const vx = velocidadeDaBorda(mouseNaTela.x, retangulo.width);
        const vy = velocidadeDaBorda(mouseNaTela.y, retangulo.height);
        if (vx !== 0 || vy !== 0) camera.arrastar(-vx * dt, -vy * dt);
      }
      if (!mouse || mouse.semGuiar) return;
      if (!mouse.guiando && agoraMs - mouse.desdeMs >= GUIAR_APOS_MS) mouse.guiando = true;
      if (mouse.guiando) guiarAgora();
    },
    celulaDoCursor: (sobreMapa) => (cursor && (!sobreMapa || mouseNaTela) ? camera.celulaSob(cursor.x, cursor.y) : null),
    rumoDoMouse: (ev) => rumoAte(ev ? local(ev) : mouseNaTela),
    desligar: () => {
      clearTimeout(temporizador);
      alvo.removeEventListener('pointerleave', aoSairDaTela);
      alvo.removeEventListener('pointerdown', aoBaixar);
      alvo.removeEventListener('pointermove', aoMover);
      alvo.removeEventListener('pointerup', aoSoltar);
      alvo.removeEventListener('pointercancel', aoSoltar);
      alvo.removeEventListener('wheel', aoRolar);
    },
  };
}
