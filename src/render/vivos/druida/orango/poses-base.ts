// As ferramentas das poses do Orango (26/12/2026, D-248): a mistura de poses, o roteiro de um golpe (as poses-chave em
// cada fração do clipe), o passo de quatro e de dois apoios, e as duas posturas de onde tudo sai (de pé e de quatro).

import { ciclo, suave, type EstadoFera } from '../../feras-vivas';
import type { Pose, V3 } from './esqueleto';

export type Mudanca = Partial<Pose>;
export const PI = Math.PI;
export const NADA: V3 = [0, 0, 0];
/** A palma no chão, com os dedos para a frente. */
export const CHAO: V3 = [-PI / 2, 0, 0];
/** A mão erguida, a palma para a frente. */
export const ERGUIDA: V3 = [-2.7, 0, 0];

export const somar = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const entre = (a: number, b: number, t: number): number => a + (b - a) * t;
const entreV = (a: V3, b: V3, t: number): V3 => [entre(a[0], b[0], t), entre(a[1], b[1], t), entre(a[2], b[2], t)];
const par = (a: readonly [V3, V3], b: readonly [V3, V3], t: number): readonly [V3, V3] => [entreV(a[0], b[0], t), entreV(a[1], b[1], t)];
/** Um par espelhado: o mesmo ponto dos dois lados (o x e os giros em y e z trocam de sinal). */
export const dois = (x: number, y: number, z: number): readonly [V3, V3] => [[-x, y, z], [x, y, z]];

export function misturar(a: Pose, b: Pose, t: number): Pose {
  const aura: Record<string, number> = {}, giros: Record<string, V3> = {};
  for (const n of new Set([...Object.keys(a.aura), ...Object.keys(b.aura)])) aura[n] = entre(a.aura[n] ?? 0, b.aura[n] ?? 0, t);
  for (const n of new Set([...Object.keys(a.giros), ...Object.keys(b.giros)])) giros[n] = entreV(a.giros[n] ?? NADA, b.giros[n] ?? NADA, t);
  return {
    bacia: entreV(a.bacia, b.bacia, t), giro: entreV(a.giro, b.giro, t), tronco: entreV(a.tronco, b.tronco, t), cabeca: entreV(a.cabeca, b.cabeca, t),
    boca: entre(a.boca, b.boca, t), maos: par(a.maos, b.maos, t), punhos: par(a.punhos, b.punhos, t), pes: par(a.pes, b.pes, t), solas: par(a.solas, b.solas, t),
    capa: entre(a.capa, b.capa, t), aura, giros,
  };
}

/** A base com o que muda (a aura e os giros se somam aos da base). */
export const com = (base: Pose, m: Mudanca): Pose => ({ ...base, ...m, aura: { ...base.aura, ...m.aura }, giros: { ...base.giros, ...m.giros } });

/** O roteiro: as poses-chave em cada fração, a partir da base; antes da primeira e depois da última, a base. */
export function roteiro(f: number, base: Pose, chaves: readonly (readonly [number, Mudanca])[]): Pose {
  let antes: readonly [number, Pose] = [0, base];
  for (const [t, m] of [...chaves, [1, {}] as const]) {
    const pose = com(base, m);
    if (f <= t) return misturar(antes[1], pose, suave(Math.max(0, (f - antes[0]) / Math.max(1e-3, t - antes[0]))));
    antes = [t, pose];
  }
  return antes[1];
}

/** O passo de um membro no lugar: apoiado, ele recua com o chão; no ar, volta por cima. `f` de 0 a 1. */
function passo(f: number, longo: number, alto: number, apoio = 0.6): { z: number; y: number; ar: number } {
  const t = ((f % 1) + 1) % 1;
  if (t < apoio) return { z: longo * (1 - 2 * t / apoio), y: 0, ar: 0 };
  const v = (t - apoio) / (1 - apoio);
  return { z: longo * (2 * suave(v) - 1), y: alto * Math.sin(v * PI), ar: Math.sin(v * PI) };
}

/** Anda com os quatro apoios: a fase de cada um [mão E, mão D, pé E, pé D]. */
export function andar(f: number, base: Pose, fases: readonly [number, number, number, number], longo: number, alto: number, apoio = 0.6): Pick<Pose, 'maos' | 'pes' | 'punhos' | 'solas'> {
  const p = fases.map((fase) => passo(f + fase, longo, alto, apoio)) as [ReturnType<typeof passo>, ReturnType<typeof passo>, ReturnType<typeof passo>, ReturnType<typeof passo>];
  return {
    maos: [somar(base.maos[0], [0, p[0].y, p[0].z]), somar(base.maos[1], [0, p[1].y, p[1].z])],
    punhos: [somar(base.punhos[0], [p[0].ar * 0.9, 0, 0]), somar(base.punhos[1], [p[1].ar * 0.9, 0, 0])],
    pes: [somar(base.pes[0], [0, p[2].y, p[2].z]), somar(base.pes[1], [0, p[3].y, p[3].z])],
    solas: [somar(base.solas[0], [p[2].ar * 0.7, 0, 0]), somar(base.solas[1], [p[3].ar * 0.7, 0, 0])],
  };
}

export const SOLA = 0.055;
export const EM_PE: Pose = {
  bacia: [0, 0.435, 0], giro: NADA, tronco: [0.12, 0, 0], cabeca: [-0.2, 0, 0], boca: 0,
  maos: dois(0.37, 0.27, 0.12), punhos: [[0, -PI / 2, 0], [0, PI / 2, 0]], pes: dois(0.18, SOLA, 0.02), solas: [[0, -0.35, 0], [0, 0.35, 0]],
  capa: 0, aura: {}, giros: {},
};
export const DE_QUATRO: Pose = {
  ...EM_PE,
  bacia: [0, 0.42, -0.24], tronco: [0.98, 0, 0], cabeca: [-0.8, 0, 0],
  maos: dois(0.27, 0.045, 0.2), punhos: [CHAO, CHAO], pes: dois(0.17, SOLA, -0.22), solas: [[0, -0.4, 0], [0, 0.4, 0]],
};

/** Respira: o peito sobe e a cabeça acompanha. */
export const respirar = (p: Pose, f: number, quanto = 0.012): Pose => com(p, {
  bacia: somar(p.bacia, [0, quanto * ciclo(f), 0]), cabeca: somar(p.cabeca, [0.05 * ciclo(f, 0.8), 0.2 * ciclo(f, 0.4), 0]), capa: p.capa + 0.05 * ciclo(f, 1.5),
});

export type Jeito = Record<Exclude<EstadoFera, 'morte'>, (f: number) => Pose>;

/** O braço que pega impulso e varre de fora para dentro (lado 0: o de x < 0), com a garra no auge do golpe. */
export function patada(lado: 0 | 1, base: Pose, garra: string, o: { alto?: number; tronco?: number; aura?: number } = {}): (readonly [number, Mudanca])[] {
  const s = lado ? 1 : -1, y = o.alto ?? 0.62, t = o.tronco ?? base.tronco[0], forca = o.aura ?? 1.25;
  const maos = (p: V3): readonly [V3, V3] => (lado ? [base.maos[0], p] : [p, base.maos[1]]);
  const punhos = (p: V3): readonly [V3, V3] => (lado ? [base.punhos[0], p] : [p, base.punhos[1]]);
  return [
    [0.3, { bacia: somar(base.bacia, [0, -0.01, -0.06]), tronco: [t - 0.2, s * -0.5, 0], cabeca: [base.cabeca[0] + 0.1, s * 0.35, 0], maos: maos([s * 0.66, y + 0.2, -0.02]), punhos: punhos([-2, s * 0.9, 0]), boca: 0.25, aura: { [garra]: 0.75 } }],
    [0.45, { bacia: somar(base.bacia, [0, -0.02, 0.1]), tronco: [t + 0.05, s * 0.45, 0], cabeca: [base.cabeca[0], s * -0.35, 0], maos: maos([s * 0.12, y - 0.1, 0.66]), punhos: punhos([-1.5, s * PI / 2, 0]), boca: 0.5, capa: 0.5, aura: { [garra]: forca } }],
    [0.66, { bacia: somar(base.bacia, [0, -0.02, 0.06]), tronco: [t + 0.05, s * 0.6, 0], maos: maos([s * -0.16, y - 0.25, 0.5]), punhos: punhos([-1.2, s * PI / 2, 0]), boca: 0.2, capa: 0.3, aura: { [garra]: forca * 0.85 } }],
  ];
}

/** Marcha em pé: os pés alternam e os braços compridos balançam ao contrário; `longo` é a meia passada. */
export function marchar(f: number, base: Pose, longo: number, alto: number, apoio = 0.6): Mudanca {
  const e = passo(f, longo, alto, apoio), d = passo(f + 0.5, longo, alto, apoio), s = ciclo(f, PI / 2);
  return {
    bacia: somar(base.bacia, [0.03 * ciclo(f, -0.6), 0.02 * Math.abs(ciclo(f)), 0]), giro: [base.giro[0], base.giro[1] + 0.12 * s, 0.05 * ciclo(f, -0.6)],
    tronco: somar(base.tronco, [0.05, -0.2 * s, 0]), cabeca: somar(base.cabeca, [0, 0.1 * s, 0]),
    pes: [somar(base.pes[0], [0, e.y, e.z]), somar(base.pes[1], [0, d.y, d.z])], solas: [somar(base.solas[0], [e.ar * 0.6, 0, 0]), somar(base.solas[1], [d.ar * 0.6, 0, 0])],
    maos: [somar(base.maos[0], [0, 0.04 * Math.abs(s), -1.2 * longo * s]), somar(base.maos[1], [0, 0.04 * Math.abs(s), 1.2 * longo * s])],
  };
}

/** Agachado, os dois braços abertos, rugindo, com o espírito do bicho por cima (o quadro da arte da skin). */
export const RUGIDO: Mudanca = { bacia: [0, 0.32, -0.06], tronco: [0.18, 0, 0], cabeca: [-0.25, 0, 0], boca: 0.55, maos: dois(0.62, 0.62, 0.3), punhos: [[-1.7, 0.4, -2.6], [-1.7, -0.4, 2.6]], pes: dois(0.24, SOLA, 0.02), solas: [[0, -0.6, 0], [0, 0.6, 0]], capa: 0.5 };
