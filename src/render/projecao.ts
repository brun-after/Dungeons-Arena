// Projeção da visão (§2.16, §4.5). Marco 13 (14/10/2026), D-058. Pura e testável.
// Tudo é desenhado em "px de plano" (a fase vista de cima: 1 célula = 48 px). A projeção leva o plano
// para o "mundo da tela", onde a câmera trabalha:
//   de cima     -> identidade;
//   isométrica  -> 2:1 clássica: x = (px − py)·k + deslocamento, y = (px + py)·k/2, com k = 1/√2,
//                 deslocada para o mundo projetado começar em 0 (a câmera limita em [0, tamanho]).
// A mesma matriz vai para o container do chão (transform de container, nunca de DOM); o que fica em pé
// (entidades, projéteis, partículas, números) é posicionado por `projetar` e fica alinhado à tela.
// Marco 43 (15/11/2026, D-177): com o relevo (render/relevo-tela.ts), o isométrico sobe cada ponto pela altura do chão
// nele: `projetar` devolve o ponto na tela já elevado e `z`, a profundidade do plano (a ordem de desenho não muda com a
// altura: quem está no alto da encosta continua na sua diagonal). `desprojetar` acha o ponto do chão sob o da tela.

import { CELULA_PX } from './camera-calculo';

export type Visao = 'cima' | 'iso';

/** Matriz afim no formato do PixiJS: x' = a·x + c·y + tx; y' = b·x + d·y + ty. */
export interface Matriz {
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
}

export interface Projecao {
  visao: Visao;
  matriz: Matriz;
  /** Tamanho do mundo projetado, em px. */
  largura: number;
  altura: number;
  /** px de plano -> px do mundo projetado (com a altura do chão) e a profundidade `z` (o y sem a altura). */
  projetar: (x: number, y: number) => { x: number; y: number; z: number };
  /** A altura do chão em px de tela no ponto de plano (0 sem relevo e de cima). */
  alturaDoChao: (x: number, y: number) => number;
  /** px do mundo projetado -> px de plano. */
  desprojetar: (x: number, y: number) => { x: number; y: number };
}

const K = Math.SQRT1_2;

/** Centro de uma célula (ou posição contínua em células) em px de plano. */
export function centroDaCelula(cx: number, cy: number): { x: number; y: number } {
  return { x: (cx + 0.5) * CELULA_PX, y: (cy + 0.5) * CELULA_PX };
}

/** Centro para desenhos na camada do plano, erguido até a mesma altura que os pés da entidade. */
export function centroNoChao(proj: Projecao | undefined, x: number, y: number) {
  const centro = centroDaCelula(x, y);
  const d = (proj?.alturaDoChao(centro.x, centro.y) ?? 0) / K;
  return { x: centro.x - d, y: centro.y - d };
}

export function criarProjecao(visao: Visao, larguraCelulas: number, alturaCelulas: number, relevo: ((x: number, y: number) => number) | null = null): Projecao {
  const lp = larguraCelulas * CELULA_PX;
  const ap = alturaCelulas * CELULA_PX;
  if (visao === 'cima') {
    return {
      visao,
      matriz: { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 },
      largura: lp,
      altura: ap,
      projetar: (x, y) => ({ x, y, z: y }),
      alturaDoChao: () => 0,
      desprojetar: (x, y) => ({ x, y }),
    };
  }
  const tx = ap * K;
  return {
    visao,
    matriz: { a: K, b: K / 2, c: -K, d: K / 2, tx, ty: 0 },
    largura: (lp + ap) * K,
    altura: ((lp + ap) * K) / 2,
    projetar: (x, y) => {
      const z = ((x + y) * K) / 2;
      return { x: (x - y) * K + tx, y: relevo ? z - relevo(x, y) : z, z };
    },
    alturaDoChao: (x, y) => (relevo ? relevo(x, y) : 0),
    desprojetar: (x, y) => {
      const plano = (sy: number) => {
        const u = (x - tx) / K;
        const v = (2 * sy) / K;
        return { x: (u + v) / 2, y: (v - u) / 2 };
      };
      let p = plano(y);
      if (!relevo) return p;
      // O ponto do chão cuja tela cai em (x, y): a altura dele empurra a busca para baixo na tela; poucas voltas bastam.
      for (let i = 0; i < 5; i++) p = plano(y + relevo(p.x, p.y));
      return p;
    },
  };
}

/** Célula sob um ponto do mundo projetado. */
export function celulaSobProjetado(p: Projecao, x: number, y: number): { x: number; y: number } {
  const plano = p.desprojetar(x, y);
  return { x: Math.floor(plano.x / CELULA_PX), y: Math.floor(plano.y / CELULA_PX) };
}

/**
 * Marco 26 (25/10/2026, D-104): o ponto contínuo da fase sob um ponto do mundo projetado, em células (o centro de
 * uma célula é o inteiro), arredondado a centésimos (o comando irPara vai pela rede).
 */
export function pontoSobProjetado(p: Projecao, x: number, y: number): { x: number; y: number } {
  const plano = p.desprojetar(x, y);
  return { x: Math.round((plano.x / CELULA_PX - 0.5) * 100) / 100, y: Math.round((plano.y / CELULA_PX - 0.5) * 100) / 100 };
}

/** Profundidade de desenho de algo em pé: o Y projetado (no isométrico, cresce com x + y). */
export function profundidade(p: Projecao, cx: number, cy: number): number {
  const c = centroDaCelula(cx, cy);
  return p.projetar(c.x, c.y).z;
}

/**
 * 22/11/2026 (D-202): a célula (x, y) está a mais de `folga` células da vista (o retângulo do plano, em px de mundo)?
 * Quem está longe não é desenhado: o atlas da criatura só sobe para a placa quando ela chega perto (a troca de região
 * mandava os de todas as criaturas da região no primeiro quadro, mais de 100 megapixels nas Ruínas do Norte).
 */
export function longeDaVista(vista: readonly number[], x: number, y: number, folga = 10): boolean {
  const [x0, y0, x1, y1] = vista;
  if (x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined) return false;
  const m = folga * CELULA_PX;
  const px = (x + 0.5) * CELULA_PX;
  const py = (y + 0.5) * CELULA_PX;
  return px < x0 - m || px > x1 + m || py < y0 - m || py > y1 + m;
}
