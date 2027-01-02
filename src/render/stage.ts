import { LenteDoPalco } from './vfx/grimorio/lente';
// Palco PixiJS (§2.16, §4.9, §4.10): WebGL, DPR com teto 2, sem ticker próprio (o laço do jogo
// chama `renderizar`), redimensionamento por ResizeObserver com debounce de 150 ms.
// Marco 13 (14/10/2026), D-058: o que é plano (terreno, chão, luz) fica num container `plano`, que recebe a
// matriz da projeção; o que fica em pé (entidades, paredes em prisma, projéteis, efeitos) é posicionado
// já projetado e alinhado à tela. As entidades se ordenam por `zIndex` (profundidade).
// Marco 31 (31/10/2026, D-130): depois das entidades, o escuro (render/escuridao.ts); acima dele, o que precisa ser
// lido no escuro: as marcas no chão (a telegrafia, com a matriz do plano), os rótulos (barras, anéis, indicador), os
// projéteis e os efeitos.

import { Application, Container, Matrix } from 'pixi.js';
import { resolucaoDoPalco } from './desempenho';
import type { Matriz } from './projecao';

export const TETO_DPR = 2;
const DEBOUNCE_RESIZE_MS = 150;
/**
 * 22/11/2026 (D-202): os Application guardados quando a cena sai, para a próxima. Cada um novo é outro contexto WebGL,
 * e a primeira imagem dele compila de novo todos os shaders (no Windows, pelo compilador do Direct3D): na troca de
 * região, segundos com a tela parada. Até dois, porque na troca a cena de antes e a nova ficam na página juntas. O que
 * uma cena criou e não soltou sai da placa pelo coletor do Pixi (um minuto sem uso).
 */
const GUARDADOS_MAX = 2;
const guardados: { app: Application; transparente: boolean }[] = [];

export function contextoPerdido(app: Application): boolean {
  return 'gl' in app.renderer && app.renderer.gl.isContextLost();
}

/**
 * `transparente` (10/12/2026, D-221): o contexto WebGL nasce com alfa (o fundo do Pixi deixa ver a cena 3D embaixo);
 * o alfa do contexto só se escolhe ao criar, então a guarda separa os dois tipos.
 */
async function obterApp(host: HTMLElement, resolucao: number, transparente: boolean): Promise<Application> {
  const largura = Math.max(1, host.clientWidth);
  const altura = Math.max(1, host.clientHeight);
  // Ao trocar entre o mundo 3D e a reserva 2D, o contexto de alfa diferente
  // não serve. Liberá-lo antes de pedir outro, especialmente após uma perda.
  for (let j = guardados.length - 1; j >= 0; j--) {
    const g = guardados[j];
    if (g && (g.transparente !== transparente || contextoPerdido(g.app))) {
      guardados.splice(j, 1);
      g.app.destroy({ removeView: true }, { children: true });
    }
  }
  const guardado = guardados.pop()?.app;
  if (guardado) {
    guardado.renderer.resize(largura, altura, resolucao);
    return guardado;
  }
  const app = new Application();
  await app.init({
    width: largura,
    height: altura,
    background: '#14121a',
    backgroundAlpha: transparente ? 0 : 1,
    resolution: resolucao,
    autoDensity: true,
    antialias: false,
    preference: 'webgl',
    autoStart: false,
    sharedTicker: false,
  });
  return app;
}

/** Devolve o Application à guarda (sem nada no palco e fora da página), ou o destrói se a guarda está cheia. */
function devolverApp(app: Application, transparente: boolean): void {
  for (const filho of app.stage.removeChildren()) filho.destroy({ children: true });
  app.canvas.remove();
  if (guardados.length < GUARDADOS_MAX && !contextoPerdido(app)) guardados.push({ app, transparente });
  else app.destroy({ removeView: true }, { children: true });
}

export interface Palco {
  app: Application;
  /** Recebe o transform da câmera; tudo do mundo fica aqui dentro. */
  mundo: Container;
  /** Marco 13: o chão inteiro (terreno, chão e luz), com a matriz da projeção. */
  plano: Container;
  terreno: Container;
  /** Telegrafia no chão (áreas e linhas de mira), abaixo das entidades. */
  chao: Container;
  /** Marco 12: poços de luz (aditivos), entre o chão e as entidades. */
  luz: Container;
  /** Em pé: entidades e, no isométrico, as paredes em prisma; ordenadas por `zIndex`. */
  entidades: Container;
  /** Marco 31 (D-130): o escuro e o mapa de luz, acima das entidades. */
  escuro: Container;
  /** Marco 31 (D-130): marcas no chão acima do escuro (a telegrafia), com a matriz da projeção. */
  marcas: Container;
  /** Marco 31 (D-130): barras, anéis e indicadores das entidades, acima do escuro. */
  rotulos: Container;
  /** Projéteis em voo. */
  voo: Container;
  /** Números de dano e efeitos de habilidade, acima de tudo no mundo. */
  efeitos: Container;
  /** Marco 12: camada de tela (fora do mundo), para o flash dos presets de impacto. */
  tela: Container;
  canvas: HTMLCanvasElement;
  largura: () => number;
  altura: () => number;
  /** O tamanho (px CSS) do elemento em que o palco está, sem perguntar ao navegador a cada quadro. */
  doHost: Readonly<{ largura: number; altura: number }>;
  aoRedimensionar: (fn: (largura: number, altura: number) => void) => void;
  renderizar: () => void;
  /** Marco 20: escala da resolução sobre o DPR (1 = nítido; 0,5 = metade dos pixels por lado). */
  definirEscala: (escala: number) => void;
  /** Marco 13: aplica a matriz da projeção ao chão. */
  definirMatrizPlano: (m: Matriz) => void;
  destruir: () => void;
}

export async function criarPalco(host: HTMLElement, transparente = false): Promise<Palco> {
  const app = await obterApp(host, Math.min(window.devicePixelRatio || 1, TETO_DPR), transparente);
  app.ticker.stop();
  host.append(app.canvas);

  const mundo = new Container({ label: 'mundo' });
  // Ordem de camadas (§2.16): terreno -> chão (rastros, armadilhas, portas, objetos, telegrafia) -> luz ->
  // entidades -> projéteis -> efeitos (partículas e números). A tela (flash) fica fora do mundo.
  const terreno = new Container({ label: 'terreno' });
  const chao = new Container({ label: 'chao' });
  const luz = new Container({ label: 'luz' });
  const plano = new Container({ label: 'plano' });
  plano.addChild(terreno, chao, luz);
  const entidades = new Container({ label: 'entidades', sortableChildren: true });
  const escuro = new Container({ label: 'escuro' });
  const marcas = new Container({ label: 'marcas' });
  const rotulos = new Container({ label: 'rotulos' });
  const voo = new Container({ label: 'voo' });
  const efeitos = new Container({ label: 'efeitos' });
  // Só o cenário passa pela lente. As barras de vida e as miras continuam legíveis.
  const cenario = new Container({ label: 'cenario' });
  cenario.addChild(plano, entidades, escuro);
  const lente = new LenteDoPalco(mundo, cenario);
  mundo.addChild(cenario, marcas, rotulos, voo, efeitos);
  const tela = new Container({ label: 'tela' });
  app.stage.addChild(mundo, tela);

  let escala = 1;
  const resolucao = () => resolucaoDoPalco(window.devicePixelRatio, TETO_DPR, escala);
  const ouvintes: ((l: number, a: number) => void)[] = [];
  let espera: ReturnType<typeof setTimeout> | undefined;
  const redimensionar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const l = Math.max(1, host.clientWidth);
      const a = Math.max(1, host.clientHeight);
      // Marco 16 (15/10/2026): zoom do navegador e troca de monitor mudam o DPR; a resolução acompanha (teto 2).
      app.renderer.resize(l, a, resolucao());
      for (const fn of ouvintes) fn(l, a);
    }, DEBOUNCE_RESIZE_MS);
  };
  // 27/12/2026 (D-257): lido no meio do quadro, o tamanho do host obriga o navegador a refazer o layout da página.
  const doHost = { largura: host.clientWidth, altura: host.clientHeight };
  const observador = new ResizeObserver(() => {
    doHost.largura = host.clientWidth;
    doHost.altura = host.clientHeight;
    redimensionar();
  });
  observador.observe(host);
  window.addEventListener('resize', redimensionar);
  window.addEventListener('orientationchange', redimensionar);

  return {
    app,
    mundo,
    plano,
    terreno,
    chao,
    luz,
    entidades,
    escuro,
    marcas,
    rotulos,
    voo,
    efeitos,
    tela,
    canvas: app.canvas,
    // Em px CSS, independentes do DPR.
    largura: () => app.screen.width,
    altura: () => app.screen.height,
    doHost,
    aoRedimensionar: (fn) => ouvintes.push(fn),
    renderizar: () => {
      // No palco transparente o cenário vem da câmera Three e a interface fica intacta.
      if (!transparente) lente.quadro();
      app.render();
    },
    definirEscala: (e) => {
      if (e === escala) return;
      escala = e;
      app.renderer.resize(app.screen.width, app.screen.height, resolucao());
    },
    definirMatrizPlano: (m) => {
      plano.setFromMatrix(new Matrix(m.a, m.b, m.c, m.d, m.tx, m.ty));
      marcas.setFromMatrix(new Matrix(m.a, m.b, m.c, m.d, m.tx, m.ty));
    },
    destruir: () => {
      clearTimeout(espera);
      observador.disconnect();
      window.removeEventListener('resize', redimensionar);
      window.removeEventListener('orientationchange', redimensionar);
      lente.destruir();
      devolverApp(app, transparente);
    },
  };
}
