// O cabelo das skins em folhas contínuas e pintadas (26/12/2026, D-250). Cada mecha era um tubo próprio de 384 triângulos,
// e as centenas delas levavam 73% da Sombra Rubra e 70% da Muse Elf. No jogo, o cabelo inteiro são poucas folhas, como o
// pelo do Orango (D-248): os fios saem da pintura, e a ponta desfiada, do recorte.
//
// - `fiosPintados`: a cor e o recorte, desenhados juntos (cada fio pintado acaba onde o recorte dele acaba);
// - `folhaDeCabelo`: a malha de uma folha, da raiz à ponta, com o osso e o `solto` que o vento de skin-pano.ts lê.
//
// O retrato dos menus, no detalhe cheio, segue com as mechas uma a uma.

import * as THREE from 'three';
import { sorteio, V } from './sombrio-base';

const LADO = 512;

/** Uma cor em cada altura do fio (0 = a raiz, 1 = a ponta). */
export type Tons = readonly (readonly [number, string])[];

export interface OpcoesDosFios {
  semente: number;
  /** A cor da raiz à ponta. */
  tons: Tons;
  /** Os fios de outra cor, e quantos são (0 a 1). */
  outros?: { tons: Tons; parte: number };
  /** A sombra entre os fios e o fio que pega a luz (r,g,b). */
  sombra: string;
  luz: string;
  /** Quantos fios há em uma volta da textura. */
  fios?: number;
  /** Até onde a folha é inteira, e onde acaba o fio mais curto (0 a 1). */
  inteira: number;
  curto: number;
}

function tela(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  return g;
}

function comoTextura(g: CanvasRenderingContext2D, cor: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(g.canvas);
  // De lado a pintura dá a volta; no comprimento não: a ponta puxaria a cor da raiz.
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Os fios de uma folha: a cor (`map`) e o recorte (`alphaMap`). A raiz fica no alto da pintura. */
export function fiosPintados(o: OpcoesDosFios): { map: THREE.CanvasTexture; alphaMap: THREE.CanvasTexture } {
  const r = sorteio(o.semente);
  const cor = tela(), corte = tela();
  /** A cor da raiz à ponta. O fio curto a percorre um pouco mais depressa, e a ponta dele também muda de cor. */
  const degrade = (tons: Tons, ate = 1) => {
    const d = cor.createLinearGradient(0, 0, 0, LADO * ate);
    for (const [onde, c] of tons) d.addColorStop(onde, c);
    return d;
  };
  /** O brilho enfraquece até a ponta, que fica com a cor dela. */
  const claro = (forca: number) => {
    const d = cor.createLinearGradient(0, 0, 0, LADO);
    d.addColorStop(0.25, `rgba(${o.luz},${String(forca)})`);
    d.addColorStop(0.8, `rgba(${o.luz},${String(forca * 0.2)})`);
    return d;
  };
  cor.fillStyle = degrade(o.tons);
  cor.fillRect(0, 0, LADO, LADO);
  corte.fillStyle = '#000';
  corte.fillRect(0, 0, LADO, LADO);
  corte.fillStyle = '#fff';
  corte.fillRect(0, 0, LADO, LADO * o.inteira);

  /** Um fio de cima a baixo, que afina na ponta; repetido nas beiras, para a pintura dar a volta. */
  const fio = (g: CanvasRenderingContext2D, x: number, largura: number, ate: number, desvio: number) => {
    const fim = ate * LADO, meio = fim * 0.62;
    for (const dx of [-LADO, 0, LADO]) {
      if (x + dx < -60 || x + dx > LADO + 60) continue;
      const a = x + dx, b = a + desvio * 0.35, c = a + desvio;
      g.beginPath();
      g.moveTo(a - largura / 2, 0);
      g.quadraticCurveTo(b - largura / 2, meio, c, fim);
      g.quadraticCurveTo(b + largura / 2, meio, a + largura / 2, 0);
      g.fill();
    }
  };
  const n = o.fios ?? 40, passo = LADO / n;
  // As mechas pintadas: os compridos por baixo e os curtos por cima, cada um no recorte dele e com um tom próprio.
  const mechas = Array.from({ length: n * 2 }, (_, i) => ({
    x: (i / 2 + (r() - 0.5) * 0.9) * passo, largura: passo * (1.1 + r() * 1.1), ate: o.curto + (1 - o.curto) * (i % 2 ? r() * 0.7 : 0.45 + r() * 0.55), desvio: (r() - 0.5) * passo * 3.2, outra: r() < (o.outros?.parte ?? 0), tom: r(),
  })).sort((a, b) => b.ate - a.ate);
  for (const m of mechas) {
    fio(corte, m.x, m.largura, m.ate, m.desvio);
    // A sombra sai um pouco dos dois lados, e separa a mecha das vizinhas.
    cor.fillStyle = `rgba(${o.sombra},0.62)`;
    fio(cor, m.x, m.largura * 1.35, m.ate, m.desvio);
    cor.fillStyle = degrade(m.outra && o.outros ? o.outros.tons : o.tons, 0.3 + 0.7 * m.ate);
    fio(cor, m.x, m.largura * 0.92, m.ate, m.desvio);
    cor.fillStyle = m.tom < 0.45 ? `rgba(${o.sombra},${String(0.12 + m.tom * 0.5)})` : claro((m.tom - 0.45) * 0.34);
    fio(cor, m.x, m.largura * 0.92, m.ate, m.desvio);
    // O fio que pega a luz, de um lado da mecha.
    cor.fillStyle = claro(0.1 + r() * 0.22);
    fio(cor, m.x - m.largura * 0.16, m.largura * 0.24, m.ate * 0.96, m.desvio);
  }
  // Os fios soltos da pintura, finos, da raiz para baixo.
  for (let i = 0; i < 260; i++) {
    cor.fillStyle = r() < 0.5 ? `rgba(${o.sombra},${String(0.15 + r() * 0.3)})` : claro(0.06 + r() * 0.16);
    fio(cor, r() * LADO, 1 + r() * 2.4, 0.4 + r() * 0.6, (r() - 0.5) * 30);
  }
  return { map: comoTextura(cor, true), alphaMap: comoTextura(corte, false) };
}

export interface Folha {
  colunas: number;
  linhas: number;
  /** O lugar de cada nó: `s` de lado a lado e `t` da raiz (0) à ponta (1). */
  ponto: (s: number, t: number) => THREE.Vector3;
  /** O quanto a ponta voa (o `ponta` das mechas) e em que potência cresce da raiz até ela. */
  ponta: number;
  /** Quantas voltas da pintura cabem de lado a lado, e onde a primeira começa. */
  voltas: number;
  comeco?: number;
}

/** Uma folha de cabelo presa ao osso `osso`, no formato que o palco funde (`sa`, `sb`, `sw` e `solto`, skin-pano.ts). */
export function folhaDeCabelo(o: Folha, osso: string, m: THREE.Material): THREE.Mesh {
  const cols = o.colunas + 1, n = cols * (o.linhas + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), solto = new Float32Array(n), indices: number[] = [];
  for (let i = 0; i <= o.linhas; i++) for (let j = 0; j < cols; j++) {
    const s = j / o.colunas, t = i / o.linhas, q = i * cols + j;
    o.ponto(s, t).toArray(pos, q * 3);
    uv.set([(o.comeco ?? 0) + s * o.voltas, 1 - t], q * 2);
    solto[q] = Math.pow(t, 1.15) * o.ponta;
    if (i < o.linhas && j < o.colunas) indices.push(q, q + cols, q + 1, q + 1, q + cols, q + cols + 1);
  }
  const g = new THREE.BufferGeometry();
  for (const [nome, lista, tamanho] of [['position', pos, 3], ['uv', uv, 2], ['sa', new Float32Array(n), 1], ['sb', new Float32Array(n), 1], ['sw', new Float32Array(n).fill(1), 1], ['solto', solto, 1]] as const) {
    g.setAttribute(nome, new THREE.BufferAttribute(lista, tamanho));
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  const malha = new THREE.Mesh(g, m);
  malha.userData.tabela = [osso];
  return malha;
}

/** Uma ondulação suave de lado a lado, entre -1 e 1: o que tira a folha do plano sem partir a malha. */
export const onda = (s: number, fase: number): number => 0.55 * Math.sin(s * 11 + fase) + 0.3 * Math.sin(s * 23 + fase * 2.3) + 0.15 * Math.sin(s * 41 + fase * 0.7);

/** Da raiz à ponta em linha reta, com a queda do fio e o balanço que cresce até a ponta. */
export function caindo(raiz: THREE.Vector3, ponta: THREE.Vector3, t: number, queda: number, balanco: THREE.Vector3): THREE.Vector3 {
  return raiz.clone().lerp(ponta, t).addScaledVector(balanco, t * Math.sin(t * Math.PI * 1.1 + 0.4)).add(V(0, -queda * t * t * t, 0));
}
