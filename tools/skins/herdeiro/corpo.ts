// O corpo vestido do Herdeiro Carmesim (28/12/2026, D-260): a túnica com as mangas curtas, as mangas compridas de baixo, a
// calça, as botas e as mãos. Cada uma é uma escultura só (escultor.ts), no repouso do esqueleto do Mago (repouso.json), em
// metros: x para a esquerda dele, z para a frente. As alturas saem da arte, em que ele tem 355 px dos pés ao cabelo.

import * as THREE from 'three';
import repouso from './repouso.json' with { type: 'json' };
import { Barro, bloco, capsula, elipsoide, em01, entre, ler, passo, pregas, tubo, V, type Campo, type P3, type PesosEm, type Prega, type Tabela, type Volume } from './escultor';

const OSSOS = repouso as unknown as Readonly<Record<string, P3>>;
export const osso = (nome: string): P3 => { const p = OSSOS[nome]; if (!p) throw new Error(`sem o osso ${nome}`); return p; };
export const vo = (nome: string): THREE.Vector3 => V(...osso(nome));
export const p3 = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];
export const LADOS = ['l', 'r'] as const;
export type Lado = (typeof LADOS)[number];
export const caminho = (a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 => a.clone().lerp(b, t);

// ---------- o tronco ----------
/** O meio do tronco em cada altura (x, z) e quanto ele se vira para a direita (rad): o quadril menos, os ombros mais. */
const MEIO: Tabela = [[0.78, -0.006, -0.045, 0.2], [0.9, -0.004, -0.048, 0.22], [1.07, 0, -0.045, 0.26], [1.28, 0, -0.04, 0.3], [1.4, 0.01, -0.052, 0.32], [1.46, -0.008, -0.028, 0.26], [1.54, -0.014, -0.01, 0.2]];
/** A meia largura, a frente e as costas da túnica. */
const TRONCO: Tabela = [
  [0.96, 0.186, 0.148, 0.146], [1.02, 0.178, 0.14, 0.138], [1.09, 0.166, 0.128, 0.122], [1.15, 0.164, 0.128, 0.114], [1.22, 0.177, 0.142, 0.12], [1.29, 0.193, 0.15, 0.13], [1.35, 0.198, 0.138, 0.132], [1.4, 0.182, 0.105, 0.118], [1.435, 0.14, 0.08, 0.1], [1.465, 0.1, 0.07, 0.085], [1.5, 0.08, 0.066, 0.074],
];
export interface NoTronco { a: number; f: number; angulo: number }
/** O lugar no tronco: `a` para a esquerda dele, `f` para a frente, e o ângulo (0 = a frente, + = a esquerda dele). */
export function noTronco(x: number, y: number, z: number): NoTronco {
  const px = x - ler(MEIO, y, 1), pz = z - ler(MEIO, y, 2), g = ler(MEIO, y, 3), c = Math.cos(g), s = Math.sin(g);
  const a = px * c + pz * s, f = -px * s + pz * c;
  return { a, f, angulo: Math.atan2(a, f) };
}
/** O contrário: o ponto a `raio` do eixo, no ângulo e na altura dados. */
export function doTronco(angulo: number, y: number, raio: number): THREE.Vector3 {
  const g = ler(MEIO, y, 3), a = Math.sin(angulo) * raio, f = Math.cos(angulo) * raio;
  return V(ler(MEIO, y, 1) + a * Math.cos(g) - f * Math.sin(g), y, ler(MEIO, y, 2) + a * Math.sin(g) + f * Math.cos(g));
}
/** A barra da túnica: mais comprida na frente da esquerda, com o bico na ponta do galão. */
export const barraDaTunica = (angulo: number): number => 0.995 - 0.022 * Math.exp(-(((angulo - 0.95) / 0.35) ** 2)) + 0.012 * Math.cos(angulo * 2);

function peito(folga: number, tabela: Tabela, barra: ((angulo: number) => number) | null): Volume {
  return {
    k: 0.05, c: [0, 1.22, -0.045], r: 0.42,
    d: (x, y, z) => {
      const alto = Math.max(0.96, Math.min(1.472, y)), { a, f, angulo } = noTronco(x, alto, z), w = ler(tabela, alto, 1) + folga, l = ler(tabela, alto, f > 0 ? 2 : 3) + folga;
      const n = 2.35, q = Math.pow(Math.pow(Math.abs(a) / w, n) + Math.pow(Math.abs(f) / l, n), 1 / n), lateral = (q - 1) * Math.min(w, l) * 0.9;
      const embaixo = (barra?.(angulo) ?? 0.7) - y, emCima = y - 1.472, v = Math.max(embaixo, emCima);
      return v > 0 && lateral > 0 ? Math.hypot(lateral, v) : Math.max(lateral, v);
    },
  };
}

/** As pregas de um braço ou perna: anéis tortos em volta do eixo, mais fundos perto da junta `em` (0 a 1). */
function pregasDoMembro(a: THREE.Vector3, b: THREE.Vector3, raio: number, em: readonly number[], alto: number, semente: number): Prega[] {
  const eixo = b.clone().sub(a).normalize(), u = V(0, 0, 1).addScaledVector(eixo, -eixo.z).normalize(), v = eixo.clone().cross(u), l: Prega[] = [];
  em.forEach((t, i) => {
    const fase = semente + i * 2.1, abre = 0.9 + 0.5 * Math.sin(fase * 3), c = caminho(a, b, t);
    const em2 = (g: number, sobe: number): P3 => p3(c.clone().addScaledVector(u, Math.cos(g) * raio).addScaledVector(v, Math.sin(g) * raio).addScaledVector(eixo, sobe));
    const torto = 0.022 * Math.sin(fase * 1.7);
    l.push({ a: em2(fase, -torto), b: em2(fase + abre, 0), alto, larga: 0.0085 }, { a: em2(fase + abre, 0), b: em2(fase + abre * 2, torto * 1.4), alto: alto * 0.8, larga: 0.0085 });
    l.push({ a: em2(fase + 0.1, 0.014 - torto), b: em2(fase + abre * 1.5, 0.016), alto: -alto * 0.7, larga: 0.0075 });
  });
  return l;
}

const doPeito = (angulo: number, y: number): P3 => p3(doTronco(angulo, y, 0.14));
/** As pregas da túnica: a cintura apertada, o puxado da axila e o repuxo do peito. */
const PREGAS_DA_TUNICA: Prega[] = [
  ...([[-0.5, 1.13, 0.5, 1.105], [0.1, 1.16, 1.1, 1.125], [-0.7, 1.1, 0.25, 1.072], [0.35, 1.085, 1.2, 1.06], [-0.2, 1.19, 0.75, 1.165], [-1.5, 1.14, -0.7, 1.12], [1.3, 1.12, 2.3, 1.14], [2.4, 1.13, 3.5, 1.11], [3.4, 1.16, 4.4, 1.13], [2.0, 1.09, 3.0, 1.075]] as const)
    .flatMap(([g0, y0, g1, y1]): Prega[] => [{ a: doPeito(g0, y0), b: doPeito(g1, y1), alto: 0.0062, larga: 0.0105 }, { a: doPeito(g0, y0 - 0.017), b: doPeito(g1, y1 - 0.014), alto: -0.0045, larga: 0.0085 }]),
  ...([[1.35, 1.32, 0.75, 1.24], [1.3, 1.29, 0.85, 1.2], [-1.35, 1.32, -0.8, 1.23], [-1.3, 1.28, -0.9, 1.19], [1.2, 1.36, 0.55, 1.33], [-1.2, 1.36, -0.6, 1.33], [1.9, 1.3, 2.5, 1.22], [-1.9, 1.3, -2.5, 1.22]] as const)
    .map(([g0, y0, g1, y1]): Prega => ({ a: doPeito(g0, y0), b: doPeito(g1, y1), alto: 0.0052, larga: 0.012 })),
  // as que caem da cintura até a barra
  ...[-1.2, -0.55, 0.1, 0.62, 1.25, 1.9, 2.6, 3.3, 4.0].map((g, i): Prega => ({ a: p3(doTronco(g, 1.075, 0.15)), b: p3(doTronco(g + 0.08 * (i % 2 ? 1 : -1), 0.99, 0.16)), alto: i % 2 ? 0.006 : -0.005, larga: 0.016 })),
];

/** O braço: o ombro, o cotovelo e o pulso. */
export const braco = (l: Lado) => ({ ombro: vo(`upperarm_${l}`), cotovelo: vo(`lowerarm_${l}`), pulso: vo(`hand_${l}`) });
/** Até onde vai a manga curta, na fração do braço, e a grossura dela no ombro e na boca. */
export const MANGA = { ate: 0.8, noOmbro: 0.074, naBoca: 0.076 } as const;

export function tunica(): Barro {
  const v: Volume[] = [peito(0, TRONCO, barraDaTunica)], dobras = [...PREGAS_DA_TUNICA];
  for (const l of LADOS) {
    const { ombro, cotovelo } = braco(l), boca = caminho(ombro, cotovelo, MANGA.ate), fora = l === 'l' ? 1 : -1;
    v.push(elipsoide([ombro.x - fora * 0.012, ombro.y - 0.012, ombro.z], [0.07, 0.064, 0.07], 0.07));
    v.push(tubo(p3(ombro.clone().add(V(0, 0.01, 0))), p3(boca), MANGA.noOmbro - 0.004, MANGA.naBoca, 0.005, 0.045));
    dobras.push(...pregasDoMembro(ombro, boca, 0.076, [0.45, 0.66, 0.85], 0.006, l === 'l' ? 1.2 : 3.9));
  }
  return new Barro(v, pregas(dobras), 0.014);
}

/** As mangas compridas, vermelhas, do ombro ao pulso. */
export function mangas(l: Lado): Barro {
  const { ombro, cotovelo, pulso } = braco(l), a = caminho(ombro, cotovelo, 0.55);
  return new Barro([
    capsula(p3(a), p3(cotovelo), 0.058, 0.052, 0.03), capsula(p3(cotovelo), p3(caminho(cotovelo, pulso, 0.45)), 0.052, 0.049, 0.03), capsula(p3(caminho(cotovelo, pulso, 0.45)), p3(caminho(cotovelo, pulso, 0.93)), 0.049, 0.036, 0.03),
  ], pregas([...pregasDoMembro(ombro, cotovelo, 0.055, [0.84, 0.95, 1.03], 0.0075, l === 'l' ? 0.4 : 2.2), ...pregasDoMembro(cotovelo, pulso, 0.051, [0.1, 0.24, 0.38, 0.52], 0.006, l === 'l' ? 2.9 : 5.1)]), 0.013);
}

// ---------- as pernas ----------
export const perna = (l: Lado) => ({ quadril: vo(`thigh_${l}`), joelho: vo(`calf_${l}`), tornozelo: vo(`foot_${l}`), bola: vo(`ball_${l}`), ponta: vo(`ball_leaf_${l}`) });
/** A frente de cada perna (para onde o joelho olha): a esquerda para a câmera, a direita aberta para o lado. */
export function frenteDaPerna(l: Lado): THREE.Vector3 {
  const { bola, tornozelo } = perna(l), f = bola.clone().sub(tornozelo).setY(0).normalize();
  return l === 'l' ? f : f.lerp(V(-0.2, 0, 1), 0.35).normalize();
}

export function calca(): Barro {
  const quadris: Tabela = [[0.8, 0.13, 0.1, 0.12], [0.86, 0.17, 0.122, 0.145], [0.92, 0.174, 0.126, 0.146], [0.98, 0.164, 0.12, 0.13], [1.06, 0.152, 0.112, 0.11]];
  const v: Volume[] = [{
    k: 0.05, c: [0, 0.94, -0.05], r: 0.26,
    d: (x, y, z) => {
      const alto = Math.max(0.8, Math.min(1.06, y)), { a, f } = noTronco(x, alto, z), w = ler(quadris, alto, 1), l = ler(quadris, alto, f > 0 ? 2 : 3), q = Math.hypot(a / w, f / l), lateral = (q - 1) * Math.min(w, l) * 0.9, v = Math.max(0.86 - y, y - 1.06);
      return v > 0 && lateral > 0 ? Math.hypot(lateral, v) : Math.max(lateral, v);
    },
  }];
  const dobras: Prega[] = [];
  for (const l of LADOS) {
    const { quadril, joelho, tornozelo } = perna(l), fora = l === 'l' ? 1 : -1, meio = caminho(quadril, joelho, 0.5);
    v.push(capsula([quadril.x + fora * 0.008, quadril.y - 0.045, quadril.z - 0.012], p3(meio), 0.106, 0.09, 0.05), capsula(p3(meio), p3(joelho), 0.09, 0.07, 0.04), capsula(p3(joelho), p3(caminho(joelho, tornozelo, 0.35)), 0.068, 0.066, 0.03));
    // o quadril puxa pregas na virilha; o joelho, atrás e em cima
    for (let i = 0; i < 4; i++) dobras.push({ a: [fora * 0.02, 0.86 - i * 0.02, quadril.z + 0.1], b: [quadril.x + fora * (0.05 + i * 0.012), 0.905 - i * 0.045, quadril.z + 0.1], alto: i % 2 ? -0.012 : 0.016, larga: 0.013 });
    dobras.push(...pregasDoMembro(quadril, joelho, 0.088, [0.2, 0.32, 0.43, 0.54, 0.64, 0.73, 0.8, 0.87], 0.016, l === 'l' ? 0.8 : 4.4));
  }
  return new Barro(v, pregas(dobras), 0.02);
}

/** O cano da bota (do joelho ao tornozelo) e o sapato, com a sola: couro de uma peça só. */
export function bota(l: Lado): { cano: Barro; sapato: Barro; sola: Barro } {
  const { joelho, tornozelo, bola } = perna(l), f = bola.clone().sub(tornozelo).setY(0).normalize(), lado = V(f.z, 0, -f.x);
  const topo = caminho(joelho, tornozelo, 0.1), pant = caminho(joelho, tornozelo, 0.36), fino = caminho(joelho, tornozelo, 0.86);
  const cano = new Barro([
    capsula(p3(topo), p3(pant), 0.07, 0.073, 0.03), capsula(p3(pant.clone().addScaledVector(f, -0.006)), p3(fino), 0.071, 0.053, 0.03), capsula(p3(fino), p3(tornozelo.clone().add(V(0, -0.015, 0))), 0.053, 0.054, 0.03),
  ], pregas(pregasDoMembro(joelho, tornozelo, 0.056, [0.8, 0.88, 0.95], 0.005, l === 'l' ? 1 : 3)), 0.01);
  const no = (frente: number, y: number, x = 0): P3 => p3(V(tornozelo.x, y, tornozelo.z).addScaledVector(f, frente).addScaledVector(lado, x)), dentro = l === 'l' ? -1 : 1;
  const eixos = new THREE.Matrix4().makeBasis(lado, V(0, 1, 0), f);
  const sapato = new Barro([
    capsula(no(0, 0.115), no(0.004, 0.06), 0.053, 0.05, 0.03), capsula(no(-0.032, 0.05), no(0.06, 0.05), 0.044, 0.047, 0.04), capsula(no(0.04, 0.066), no(0.12, 0.045), 0.041, 0.034, 0.035),
    bloco(no(0.155, 0.032, dentro * 0.005), [0.043, 0.024, 0.055], 0.018, 0.03, eixos), elipsoide(no(0.15, 0.036, dentro * 0.006), [0.045, 0.027, 0.07], 0.03, [0, Math.atan2(f.x, f.z), 0]), elipsoide(no(0.2, 0.03, dentro * 0.01), [0.036, 0.02, 0.045], 0.03, [0, Math.atan2(f.x, f.z), 0]),
    { ...bloco(no(0.08, -0.02), [0.2, 0.034, 0.3], 0.002, 0.004), tira: true },
  ], pregas([0.075, 0.095, 0.115].map((q, i): Prega => ({ a: no(q, 0.1 - i * 0.012, -0.05), b: no(q + 0.006, 0.1 - i * 0.012, 0.05), alto: -0.0045, larga: 0.0055 })).concat([{ a: no(0.158, 0.075, -0.05), b: no(0.158, 0.075, 0.05), alto: -0.006, larga: 0.005 }])), 0.008);
  const sola = new Barro([
    { ...elipsoide(no(0.125, 0.012, dentro * 0.005), [0.052, 0.017, 0.122], 0.02, [0, Math.atan2(f.x, f.z), 0]) }, bloco(no(-0.02, 0.012), [0.046, 0.016, 0.058], 0.012, 0.03, eixos), bloco(no(0.05, 0.016), [0.043, 0.01, 0.06], 0.008, 0.03, eixos),
    { ...bloco(no(0.08, -0.022), [0.2, 0.022, 0.3], 0.001, 0.003), tira: true },
  ]);
  return { cano, sapato, sola };
}

// ---------- as mãos ----------
const DEDOS = ['index', 'middle', 'ring', 'pinky'] as const;
/** O quanto cada dedo dobra em cada junta: solto, mais fechado para o mindinho. O esqueleto está de punho fechado. */
const DOBRA: Readonly<Record<string, readonly [number, number, number]>> = { index: [0.2, 0.5, 0.72], middle: [0.28, 0.64, 0.9], ring: [0.36, 0.8, 1.1], pinky: [0.42, 0.9, 1.22] };
/** A mão de uma peça só (a esquerda, solta; a direita, fechada): a palma e os dedos, com as juntas. Segue inteira o osso da mão. `gordo` engrossa (a luva). */
export function mao(l: Lado, gordo = 0): Barro {
  const soltas = new Map<string, THREE.Vector3>(), osseo = (nome: string) => vo(`${nome}_${l}`);
  // a direita segue o punho do esqueleto: é ela que segura as armas
  if (l === 'l') for (const d of DEDOS) {
    const j = [`${d}_01`, `${d}_02`, `${d}_03`, `${d}_04_leaf`].map(osseo), raiz = j[0] ?? V(), rumo = raiz.clone().sub(osseo('hand')).normalize(), palma = (j[2] ?? V()).clone().sub(raiz);
    palma.addScaledVector(rumo, -palma.dot(rumo)).normalize();
    const p = raiz.clone();
    soltas.set(`${d}_01`, raiz);
    [`${d}_02`, `${d}_03`, `${d}_04_leaf`].forEach((nome, k) => {
      const a = DOBRA[d]?.[k] ?? 0, longo = Math.max(0.026, (j[k + 1] ?? p).distanceTo(j[k] ?? p));
      p.addScaledVector(rumo, Math.cos(a) * longo).addScaledVector(palma, Math.sin(a) * longo);
      soltas.set(nome, p.clone());
    });
  }
  const t2 = osseo('thumb_02'), t3 = osseo('thumb_03');
  if (l === 'l') soltas.set('thumb_04_leaf', t3.clone().addScaledVector(t3.clone().sub(t2).normalize(), 0.03));
  const n = (nome: string) => soltas.get(nome) ?? osseo(nome), pulso = n('hand'), antes = vo(`lowerarm_${l}`), v: Volume[] = [];
  v.push(capsula(p3(caminho(pulso, antes, 0.2)), p3(pulso), 0.027 + gordo, 0.025 + gordo, 0.02));
  DEDOS.forEach((d, i) => {
    const juntas = [`${d}_01`, `${d}_02`, `${d}_03`, `${d}_04_leaf`].map(n), r = ([0.0105, 0.011, 0.0102, 0.009][i] ?? 0.01) + gordo;
    v.push(capsula(p3(pulso.clone().lerp(juntas[0] ?? pulso, 0.12)), p3(juntas[0] ?? pulso), 0.0175 + gordo, r * 1.28, 0.024));
    for (let k = 0; k < 3; k++) {
      const a = juntas[k] ?? pulso, b = juntas[k + 1] ?? pulso;
      v.push(capsula(p3(a), p3(b), r * (1.06 - k * 0.09), r * (0.98 - k * 0.1), 0.006));
      v.push(elipsoide(p3(a), [r * (1.14 - k * 0.07), r * (1.14 - k * 0.07), r * (1.14 - k * 0.07)], 0.006));
    }
  });
  const dedao = ['thumb_01', 'thumb_02', 'thumb_03', 'thumb_04_leaf'].map(n);
  v.push(capsula(p3(caminho(pulso, dedao[0] ?? pulso, 0.4)), p3(dedao[1] ?? pulso), 0.017 + gordo, 0.0135 + gordo, 0.022));
  for (let k = 1; k < 3; k++) v.push(capsula(p3(dedao[k] ?? pulso), p3(dedao[k + 1] ?? pulso), 0.0128 + gordo - (k - 1) * 0.0015, 0.0112 + gordo - (k - 1) * 0.002, 0.006));
  return new Barro(v);
}

// ---------- quem puxa cada vértice ----------
const COLUNA = ['pelvis', 'spine_01', 'spine_02', 'spine_03'] as const;
/** O tronco: dois ossos vizinhos da coluna, pela altura. */
export const pesosDaColuna: PesosEm = ({ y }) => {
  for (let i = 0; i < COLUNA.length - 1; i++) {
    const a = COLUNA[i] ?? 'pelvis', b = COLUNA[i + 1] ?? 'pelvis', ya = osso(a)[1] + 0.05, yb = osso(b)[1] + 0.05;
    if (y < yb) return [a, b, 1 - passo(ya, yb, y)];
  }
  return ['spine_03', 'spine_03', 1];
};
const noOsso = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number => p.clone().sub(a).dot(b.clone().sub(a)) / b.distanceToSquared(a);
/** O tronco com as mangas: do ombro para fora, o braço. */
export const pesosDaTunica: PesosEm = (p) => {
  for (const l of LADOS) {
    const { ombro, cotovelo } = braco(l), t = noOsso(p, ombro, cotovelo), perto = p.distanceTo(ombro.clone().lerp(cotovelo, em01(t)));
    const fora = (p.x - ombro.x) * (l === 'l' ? 1 : -1), w = Math.min(passo(-0.05, 0.035, fora + Math.max(0, t) * 0.09), 1 - passo(0.1, 0.13, perto));
    if (w > 0.01 && p.y > 1.12) return [`upperarm_${l}`, 'spine_03', w];
  }
  return pesosDaColuna(p);
};
/** Um membro de três juntas: cada metade segue o osso dela, e a dobra se divide. */
export function pesosDoMembro(nomes: readonly [string, string, string], larga = 0.12, ponta?: string): PesosEm {
  const [A, B, C] = nomes, a = vo(A), b = vo(B), c = vo(C);
  return (p) => {
    const t1 = noOsso(p, a, b), t2 = noOsso(p, b, c);
    if (ponta && t2 > 0.9) return [B, ponta, 1 - 0.8 * passo(0.9, 1.06, t2)];
    return [A, B, 1 - passo(1 - larga, 1 + larga, t1 < 1 - larga ? t1 : t2 > larga ? 1 + larga : (t1 + 1 + t2) / 2)];
  };
}
export const pesosDaCalca: PesosEm = (p) => {
  const l = p.x > (osso('thigh_l')[0] + osso('thigh_r')[0]) / 2 ? 'l' : 'r', { quadril, joelho } = perna(l), t = noOsso(p, quadril, joelho);
  if (t > 0.7) return [`thigh_${l}`, `calf_${l}`, 1 - passo(0.88, 1.12, t)];
  const lateral = passo(0, 0.05, Math.abs(p.x - (osso('thigh_l')[0] + osso('thigh_r')[0]) / 2));
  return [`thigh_${l}`, 'pelvis', passo(0.96, 0.76, p.y) * entre(0.5, 1, lateral)];
};
/** A mão vai inteira com o osso dela: os dedos soltos não são os do esqueleto. */
export const pesosDaMao = (l: Lado): PesosEm => () => [`hand_${l}`, `hand_${l}`, 1];

/** Soma de campos (as pregas de uma peça com outro relevo). */
export const somar = (...c: readonly Campo[]): Campo => (x, y, z) => c.reduce((s, f) => s + f(x, y, z), 0);
