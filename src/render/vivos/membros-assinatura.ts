// A assinatura de cada propósito nos membros (marco 46, 20/11/2026, D-189). As luvas, as perneiras e as botas de
// todos os propósitos saem da mesma função (`membros`, pecas-sombrias.ts) e só mudavam pelo material: no grau 0, e nas
// botas do Batedor e da Espreita, ficavam iguais. A assinatura acrescenta, em todos os graus, a forma do propósito:
// - Baluarte: a munhequeira de ferro e a barra dos nós dos dedos, a tira rebitada na coxa e a biqueira de ferro;
// - Batedor: as tiras de couro cruzadas no antebraço, a bolsa na coxa e as faixas enroladas no cano;
// - Arcano: o punho que abre em sino, a aba de pano na frente da coxa e a ponta da sapatilha virada para cima;
// - Espreita: a braçadeira de arqueiro e a tira dos dedos, a bainha da faca na coxa e o bico macio da bota;
// - Ossuário: os esporões de osso no antebraço, a rótula de osso e as falanges na ponta do pé;
// - Retorta (marco 60, 05/12/2026, D-215): os dois frascos presos no antebraço, a bolsa de frascos na coxa e a polaina
//   de fivelas do Alquimista;
// - Engrenagem (marco 63, 23/12/2026, D-237): o pistão no antebraço, na coxa e no cano da bota do Artífice.
// Cresce um pouco com o nível visual (0 a 2), para a peça subir de grau sem perder a forma.

import * as THREE from 'three';
import { pistao } from './traje-engrenagem';
import { anel, aoLongo, caixa, chifre, Corpo, esfera, liso, nivelDe, torno, V } from './sombrio-base';

type Mat = THREE.Material;

/** A correia clara do Batedor e o couro pardo-esverdeado da Espreita: leem no sprite pequeno contra o couro escuro. */
const correia = (): Mat => liso(0x8a6a42, 0.85);
const camufla = (): Mat => liso(0x4e5a3c, 0.9);
/** O vidro esverdeado dos frascos do Alquimista (claro, para ler no sprite pequeno). */
const vidro = (): Mat => liso(0x9ccc65, 0.25, 0.1);
type Saida = THREE.Object3D[];
type Membro = 'maos' | 'pernas' | 'pes';

/** Os materiais que a assinatura usa (os mesmos da liga dos membros). */
export interface MateriaisDaAssinatura {
  leve: Mat;
  placa: Mat;
  junta: Mat;
  borda: Mat;
}

/** O grupo em metros do esqueleto ao longo do trecho de dois ossos (y do primeiro para o segundo). */
function trecho(c: Corpo, de: string, ate: string, frente: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(c.u);
  return aoLongo(g, c.p(de), c.p(ate), 0, frente) as THREE.Group;
}

/** O trecho principal de cada membro (o antebraço, a coxa, a canela). */
const TRECHO: Readonly<Record<Membro, readonly [string, string]>> = { maos: ['lowerarm', 'hand'], pernas: ['thigh', 'calf'], pes: ['calf', 'foot'] };

/** O desenho: `g` no trecho principal, `pe` do tornozelo à bola (a frente para cima); o y é a fração do trecho. */
type Desenho = (g: THREE.Group, pe: THREE.Group, membro: Membro, k: number, sx: number, m: MateriaisDaAssinatura) => void;

/** Um anel inclinado em volta do trecho (a tira, a faixa, o punho). */
function aro(g: THREE.Group, r: number, tubo: number, m: Mat, y: number, inclina = 0): void {
  const a = anel(r, tubo, m);
  a.rotation.set(Math.PI / 2 + inclina, 0, 0);
  a.position.y = y;
  g.add(a);
}

/**
 * 14/12/2026: a placa curva que abraça o membro (meia casca), no lugar das caixas finas que pareciam tábuas soltas.
 * `centro` é o ângulo do meio da placa (0 = a frente, +z; ±π/2 = os lados), `abertura` o quanto ela abraça.
 */
function casca(g: THREE.Group, m: Mat, r0: number, r1: number, altura: number, y: number, centro: number, abertura: number): void {
  // só o grupo fica na fração do trecho (assinaturaDosMembros a converte); a placa e as bordas ficam em metros nele
  const nivel = new THREE.Group();
  nivel.position.y = y;
  const placa = torno([[r0, -0.5], [(r0 + r1) / 2 * 1.04, 0], [r1, 0.5]], m, 20, abertura, centro - abertura / 2);
  placa.scale.set(1, altura, 1);
  nivel.add(placa);
  // a borda grossa nas duas pontas da placa dá a espessura
  for (const fim of [-0.5, 0.5]) {
    const borda = anel(fim < 0 ? r0 : r1, 0.005, m, abertura), giro = new THREE.Group();
    // o anel começa em +x e gira para +z; o torno mede a partir de +z para +x
    borda.rotation.x = Math.PI / 2;
    giro.rotation.y = centro + abertura / 2 - Math.PI / 2;
    giro.position.y = fim * altura;
    giro.add(borda);
    nivel.add(giro);
  }
  g.add(nivel);
}

const DESENHOS: Readonly<Record<string, Desenho>> = {
  baluarte: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') {
      aro(g, 0.06 * k, 0.012, m.junta, 0.42);
      aro(g, 0.062 * k, 0.012, m.junta, 0.3);
    } else if (membro === 'pernas') {
      casca(g, m.junta, 0.088, 0.092, 0.34 * k, 0.1, 0, 0.5);
      for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(esfera(0.009, 8, 6), m.borda).translateY(-0.02 + i * 0.12).translateZ(0.097));
    } else {
      const biqueira = new THREE.Mesh(esfera(0.06 * k, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.junta);
      biqueira.scale.set(1, 0.8, 1.2);
      biqueira.position.set(0, 0.85, 0.01);
      pe.add(biqueira);
    }
  },
  batedor: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') for (let i = 0; i < 3; i++) {
      aro(g, 0.058 * k, 0.011, correia(), 0.12 + i * 0.14, (i % 2 ? 1 : -1) * 0.45);
      g.add(caixa(0.022, 0.022, 0.012, m.borda, 0, 0.12 + i * 0.14, 0.06 * k));
    }
    else if (membro === 'pernas') {
      g.add(caixa(0.07, 0.11 * k, 0.06, correia(), sx * 0.11, 0.38, 0.01));
      g.add(caixa(0.074, 0.022, 0.064, m.borda, sx * 0.11, 0.3, 0.01));
      aro(g, 0.097, 0.01, correia(), 0.3);
    } else for (let i = 0; i < 3; i++) aro(g, 0.068 * k, 0.011, correia(), 0.5 + i * 0.13, (i % 2 ? 1 : -1) * 0.4);
  },
  arcano: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') {
      const sino = torno([[0.05, -0.5], [0.07 * k, 0.2], [0.095 * k, 0.5]], m.leve, 24);
      sino.scale.set(1, 0.16, 1);
      sino.position.y = 0.85;
      g.add(sino);
      aro(g, 0.094 * k, 0.005, m.borda, 0.93);
    } else if (membro === 'pernas') {
      casca(g, m.leve, 0.092, 0.098, 0.42 * k, 0.5, 0, 1.1);
      for (const y of [0.3, 0.72]) casca(g, m.borda, 0.1, 0.1, 0.018, y, 0, 1.15);
    } else {
      const ponta = chifre(0.11 * k, 0.03, 1.6, m.leve, 8);
      ponta.position.set(0, 0.7, 0);
      pe.add(ponta);
    }
  },
  espreita: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') {
      casca(g, camufla(), 0.05 * k, 0.058 * k, 0.46, 0.45, -sx * Math.PI / 2, Math.PI * 1.1);
      for (let i = 0; i < 2; i++) aro(g, 0.055, 0.005, m.borda, 0.3 + i * 0.3);
    } else if (membro === 'pernas') {
      const bainha = caixa(0.035, 0.34 * k, 0.05, camufla(), sx * 0.1, 0.5, -0.02);
      bainha.rotation.z = sx * 0.12;
      g.add(bainha, caixa(0.022, 0.07, 0.03, m.borda, sx * 0.095, 0.3, -0.02));
    } else {
      const bico = new THREE.Mesh(new THREE.ConeGeometry(0.05 * k, 0.14, 12), camufla());
      bico.position.set(0, 0.95, -0.01);
      pe.add(bico);
      aro(g, 0.07, 0.007, m.borda, 0.88);
    }
  },
  ossuario: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') for (let i = 0; i < 2; i++) {
      const esporao = chifre(0.08 * k, 0.012, 0.8, m.junta, 6);
      esporao.rotation.set(-Math.PI / 2 - 0.3, 0, -sx * (0.6 + i * 0.2));
      esporao.position.set(sx * 0.05, 0.2 + i * 0.2, -0.02);
      g.add(esporao);
    }
    else if (membro === 'pernas') {
      const rotula = new THREE.Mesh(esfera(0.05 * k, 14, 8), m.junta);
      rotula.scale.set(1, 1.1, 0.5);
      rotula.position.set(0, 0.97, 0.075);
      g.add(rotula, caixa(0.02, 0.4 * k, 0.02, m.junta, -sx * 0.085, 0.45, 0.02));
    } else for (let i = 0; i < 3; i++) {
      const falange = chifre(0.06 * k, 0.01, 0.9, m.junta, 6);
      falange.position.set((i - 1) * 0.025, 0.95, 0.005);
      falange.rotation.x = 0.2;
      pe.add(falange);
    }
  },
  engrenagem: (g, pe, membro, k, sx, m) => {
    if (membro === 'pes') {
      for (const s of [-1, 1]) {
        const p = pistao(0.2 * k, 0.017, m.borda, m.junta);
        p.position.set(s * 0.066, 0.5, -0.03);
        g.add(p);
      }
      aro(g, 0.07 * k, 0.012, m.borda, 0.84);
      aro(g, 0.075 * k, 0.012, m.borda, 0.16);
      pe.add(caixa(0.075 * k, 0.05, 0.05, m.borda, 0, 0.9, 0.005));
      return;
    }
    const mao = membro === 'maos', p = pistao((mao ? 0.15 : 0.22) * k, mao ? 0.016 : 0.02, m.borda, m.junta);
    p.position.set(sx * (mao ? 0.06 : 0.1), 0.48, 0.01);
    g.add(p);
    for (const y of [0.18, 0.78]) aro(g, (mao ? 0.056 : 0.094) * k, 0.01, m.borda, y);
  },
  retorta: (g, pe, membro, k, sx, m) => {
    if (membro === 'maos') {
      for (let i = 0; i < 2; i++) {
        const frasco = torno([[0, 0], [0.018 * k, 0.01], [0.02 * k, 0.05], [0.008, 0.075], [0.009, 0.09], [0, 0.09]], vidro(), 12);
        frasco.position.set(sx * 0.02, 0.22 + i * 0.22, 0.05 * k);
        g.add(frasco);
        aro(g, 0.058 * k, 0.009, correia(), 0.26 + i * 0.22);
      }
      aro(g, 0.07 * k, 0.014, m.borda, 0.86);
    } else if (membro === 'pernas') {
      g.add(caixa(0.075, 0.12 * k, 0.05, correia(), sx * 0.105, 0.36, 0.02));
      for (let i = 0; i < 3; i++) g.add(caixa(0.014, 0.05, 0.014, vidro(), sx * 0.105 + (i - 1) * 0.022, 0.45, 0.03));
      aro(g, 0.098, 0.01, correia(), 0.36);
    } else {
      for (let i = 0; i < 2; i++) {
        aro(g, 0.07 * k, 0.01, correia(), 0.45 + i * 0.2);
        g.add(caixa(0.02, 0.02, 0.012, m.borda, sx * 0.06, 0.45 + i * 0.2, 0.02));
      }
    }
  },
};

/** A assinatura do propósito no membro (nada se o propósito não tiver desenho). */
export function assinaturaDosMembros(c: Corpo, membro: Membro, grau: number, proposito: string | undefined, m: MateriaisDaAssinatura): Saida {
  const desenho = proposito ? DESENHOS[proposito] : undefined;
  if (!desenho) return [];
  const saida: Saida = [];
  const k = 1 + nivelDe(grau) * 0.08;
  const [de, ate] = TRECHO[membro];
  for (const lado of ['l', 'r'] as const) {
    const g = trecho(c, `${de}_${lado}`, `${ate}_${lado}`, V(0, 0, 1));
    const pe = trecho(c, `foot_${lado}`, `ball_${lado}`, V(0, 1, 0));
    desenho(g, pe, membro, k, lado === 'l' ? 1 : -1, m);
    // a fração do trecho vira metros (a forma não estica: só a posição segue o comprimento)
    for (const [grupo, a, b] of [[g, `${de}_${lado}`, `${ate}_${lado}`], [pe, `foot_${lado}`, `ball_${lado}`]] as const) {
      const comprimento = c.p(a).distanceTo(c.p(b)) / c.u;
      for (const filho of grupo.children) filho.position.y *= comprimento;
      if (grupo.children.length > 0) c.prender(a, grupo, saida);
    }
  }
  return saida;
}
