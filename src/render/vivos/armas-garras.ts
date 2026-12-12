// O apetrecho de garras do Druida em 3D (marco 61, 12/12/2026, D-222): a manopla presa ao punho, a barra que a mão
// fecha e três lâminas curvas passando dos nós dos dedos. Cada desenho da família muda a matéria e o feitio das lâminas
// (o ferro, a serra, o osso, o espinheiro, as gêmeas, a raiz, a presa, a pedra e o vento). Na mão, o cabo fica em y = 0
// e as lâminas sobem por +y (como as outras armas do kit).

import * as THREE from 'three';
import type { Kit } from './armas3d';

type Construtor = (k: Kit) => void;
type P = [number, number];

const COURO = 0x4a3424;

interface Feitio {
  /** A cor e a matéria das lâminas (o aço do kit quando `aco`). */
  lamina: number;
  aco?: boolean;
  /** O comprimento e a curva (quanto a ponta vai para a frente). */
  compr: number;
  curva: number;
  /** Os dentes no fio (a serra, o espinheiro). */
  dentes?: number;
  /** A largura da lâmina na base. */
  largura?: number;
  /** A manopla: a cor e se leva o enfeite do grau. */
  manopla: number;
  /** O que acende do grau 2 em diante (a seiva, o vento). */
  aceso?: number;
  /** Onde nasce cada lâmina (x); três por padrão. */
  posicoes?: readonly number[];
}

/** Uma lâmina curva no plano da face (a base em `x`, sobe por +y e a ponta vai para +x pela `curva`). */
function laminaCurva(k: Kit, m: THREE.Material, x: number, f: Feitio, escala = 1): void {
  const c = f.compr * escala, l = (f.largura ?? 0.022) * escala, cv = f.curva * escala;
  const pts: P[] = [[x - l / 2, 0.05], [x + l / 2, 0.05], [x + l * 0.4 + cv * 0.5, 0.05 + c * 0.55], [x + cv, 0.05 + c]];
  if (f.dentes) for (let i = f.dentes; i >= 1; i--) {
    const t = i / (f.dentes + 1);
    pts.push([x - l * 0.6 + cv * t * t - 0.008, 0.05 + c * t], [x - l * 0.45 + cv * t * t, 0.05 + c * t - 0.012]);
  }
  pts.push([x - l * 0.4 + cv * 0.45, 0.05 + c * 0.5]);
  k.perfil(pts, 0.008, m, 0.02);
}

/** A garra de um feitio: a manopla, a barra da mão, as tiras de couro e as três lâminas. */
function garra(f: Feitio, extra?: (k: Kit, lamina: THREE.Material) => void): Construtor {
  return (k) => {
    const lamina = f.aco ? k.aco(f.lamina) : k.mat(f.lamina, { roughness: 0.55 });
    const manopla = k.mat(f.manopla, { roughness: 0.65 });
    // A barra que a mão fecha e a manopla nas costas da mão.
    k.cil(0.012, -0.05, 0.05, k.mat(COURO), 0, 0);
    k.caixa(0.1, 0.05, 0.022, manopla, 0, 0.03, 0.02);
    k.caixa(0.08, 0.1, 0.012, manopla, 0, -0.04, 0.026);
    for (const y of [-0.06, -0.02]) k.caixa(0.11, 0.008, 0.03, k.mat(COURO), 0, y, 0.02);
    for (const x of f.posicoes ?? [-0.035, 0, 0.035]) laminaCurva(k, lamina, x, f, x === 0 ? 1.08 : 1);
    if (k.n >= 1) k.bola(0.012, k.enfeite(), 0, 0.03, 0.035);
    if (k.n >= 2) k.bola(0.014, k.brilho(f.aceso ?? k.acento), 0, -0.04, 0.034);
    extra?.(k, lamina);
  };
}

export const ARMAS_GARRAS: Readonly<Record<string, Construtor>> = {
  // As garras de ferro: o apetrecho simples do aprendiz.
  garras: garra({ lamina: 0x8a8d94, aco: true, compr: 0.22, curva: 0.06, manopla: 0x3a3836 }),
  // A serra: dentes no fio.
  serrilha: garra({ lamina: 0x63847c, aco: true, compr: 0.24, curva: 0.07, dentes: 4, manopla: 0x3a3836 }),
  // As de osso: amarradas com couro na manopla de osso.
  ossada: garra({ lamina: 0xd8cfb4, compr: 0.24, curva: 0.08, largura: 0.026, manopla: 0xb8ad92 }, (k) => {
    for (const x of [-0.035, 0.035]) k.bola(0.01, k.mat(0x8a7a5a), x, 0.06, 0.03);
  }),
  // O espinheiro: madeira escura cheia de espinhos e a seiva verde acesa.
  espinheiro: garra({ lamina: 0x4a3a24, compr: 0.23, curva: 0.05, dentes: 5, largura: 0.024, manopla: 0x3e2e22, aceso: 0x7fd04a }, (k) => {
    for (let i = 0; i < 4; i++) k.add(new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.03, 4), k.mat(0x6f7d3a)), -0.06 + i * 0.04, 0.0, 0.03).rotation.z = 0.9;
  }),
  // As gêmeas: duas lâminas longas em vez de três.
  gemeas: garra({ lamina: 0x9aa3aa, aco: true, compr: 0.3, curva: 0.09, largura: 0.03, manopla: 0x2e2c2a, posicoes: [-0.025, 0.025] }),
  // O raizame: as raízes torcidas com o musgo aceso.
  raizame: garra({ lamina: 0x5e4630, compr: 0.24, curva: 0.1, largura: 0.03, manopla: 0x3e2e22, aceso: 0x9fe07a }, (k) => {
    for (const x of [-0.04, 0, 0.04]) k.bola(0.012, k.mat(0x4f7d35), x, 0.1, 0.028);
  }),
  // A presa: três presas de marfim grandes e curvas.
  presa: garra({ lamina: 0xeee4cc, compr: 0.27, curva: 0.12, largura: 0.034, manopla: 0x5a4632 }),
  // O rochedo: lascas de pedra grossas.
  rochedo: garra({ lamina: 0x7c7a74, compr: 0.2, curva: 0.04, largura: 0.04, manopla: 0x4e4a44 }, (k) => {
    k.bola(0.03, k.mat(0x6a665e), 0, 0.03, 0.03, 0);
  }),
  // O vendaval: o aço claro com as penas e o vento aceso.
  vendaval: garra({ lamina: 0xc8d6e0, aco: true, compr: 0.25, curva: 0.08, manopla: 0x5a6670, aceso: 0xbfe6ff }, (k) => {
    for (const s of [-1, 1]) k.caixa(0.012, 0.08, 0.004, k.mat(0xe6dcc4), s * 0.06, -0.02, 0.03, s * 0.4);
  }),
};
