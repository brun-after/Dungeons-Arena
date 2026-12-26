// As animações próprias do Orango em cada forma (26/12/2026, D-248): um orangotango que imita o bicho. O urso anda de
// quatro com o peso todo nas mãos e bate com elas; o lobo trota e morde; o falcão paira nas asas de aura; o cervo galopa
// e investe com a galhada; o sapo salta agachado; o tatu se fecha em bola; o corvo
// fica de pé e golpeia com cabeças e asas de aura negra.
// Cada golpe é um roteiro de poses: a carga acaba em 0,3 e o acerto cai em 0,45 (o perfil das feras,
// quadros-personagem.ts), quando a aura da garra ou da mordida está no tamanho maior. O conjurar é um ciclo: a entrada
// nele quem faz é a mistura com a pose parada (elenco-vivo.ts, `conjuraEmCiclo`).

import type { Animal } from '../../../../combat/druida/dados';
import { ciclo, suave, type EstadoFera } from '../../feras-vivas';
import type { Pose, V3 } from './esqueleto';
import { andar, CHAO, com, DE_QUATRO, dois, EM_PE, ERGUIDA, marchar, misturar, NADA, patada, PI, respirar, roteiro, RUGIDO, SOLA, somar, type Jeito, type Mudanca } from './poses-base';

// ---------- o urso: a mão é a pata ----------
const URSO = com(DE_QUATRO, { aura: { halo: 1 } });
const urso: Jeito = {
  parado: (f) => respirar(URSO, f),
  // O passo pesado do urso: o lado inteiro vai junto, e o corpo rola para cima da mão que apoia.
  andar: (f) => com(URSO, { ...andar(f, URSO, [0, 0.5, 0.12, 0.62], 0.13, 0.12, 0.64), giro: [0, 0, 0.09 * ciclo(f, 0.4)], tronco: [0.98, 0.07 * ciclo(f, 0.4), 0], cabeca: [-0.72, 0.08 * ciclo(f), 0.05 * ciclo(f)], bacia: [0, 0.41 + 0.014 * Math.abs(ciclo(f)), -0.24], capa: 0.12 + 0.06 * ciclo(f * 2) }),
  correr: (f) => {
    const s = ciclo(f), v = ciclo(f, PI / 2);
    return com(URSO, { ...andar(f, URSO, [0, 0.08, 0.5, 0.58], 0.25, 0.2, 0.42), giro: [0.13 * v, 0, 0], tronco: [0.98 - 0.12 * v, 0, 0], cabeca: [-0.8 - 0.08 * v, 0, 0], bacia: [0, 0.43 + 0.06 * Math.max(0, s), -0.24], capa: 0.5 + 0.15 * s });
  },
  // Ergue-se nas pernas e desce as duas mãos com o corpo todo: as patas de aura afundam no chão.
  golpe: (f) => roteiro(f, URSO, [
    [0.3, { bacia: [0, 0.46, -0.12], tronco: [-0.05, 0, 0], cabeca: [-0.2, 0, 0], boca: 0.5, maos: dois(0.3, 1.16, 0.16), punhos: [ERGUIDA, ERGUIDA], capa: -0.05, aura: { garraE: 0.8, garraD: 0.8 } }],
    [0.45, { bacia: [0, 0.39, -0.1], tronco: [1.08, 0, 0], cabeca: [-0.75, 0, 0], boca: 0.45, maos: dois(0.2, 0.075, 0.44), punhos: [[-1.35, 0.15, 0], [-1.35, -0.15, 0]], capa: 0.7, aura: { garraE: 1.45, garraD: 1.45 } }],
    [0.68, { bacia: [0, 0.38, -0.12], tronco: [1.08, 0, 0], cabeca: [-0.7, 0, 0], boca: 0.15, maos: dois(0.21, 0.06, 0.42), capa: 0.3, aura: { garraE: 1.15, garraD: 1.15 } }],
  ]),
  golpe2: (f) => roteiro(f, URSO, patada(0, URSO, 'garraE', { alto: 0.66, tronco: 0.72, aura: 1.4 })),
  // De pé, uma mão e depois a outra.
  golpe3: (f) => {
    const alto: Mudanca = { bacia: [0, 0.45, -0.1], tronco: [0.25, 0, 0], cabeca: [-0.2, 0, 0], maos: [[-0.44, 0.92, 0.12], [0.44, 0.92, 0.12]], punhos: [ERGUIDA, ERGUIDA], boca: 0.3 };
    return roteiro(f, URSO, [
      [0.26, { ...alto, tronco: [0.15, 0.45, 0], aura: { garraE: 0.8, garraD: 0.5 } }],
      [0.42, { ...alto, tronco: [0.45, -0.5, 0], maos: [[0.02, 0.62, 0.62], [0.5, 1.0, 0.0]], punhos: [[-1.5, -1.3, 0], ERGUIDA], boca: 0.5, aura: { garraE: 1.35, garraD: 0.8 } }],
      [0.6, { ...alto, tronco: [0.5, 0.55, 0], maos: [[-0.42, 0.5, 0.2], [-0.02, 0.58, 0.64]], punhos: [[-0.8, -1, 0], [-1.5, 1.3, 0]], boca: 0.55, aura: { garraE: 0.4, garraD: 1.4 } }],
      [0.76, { ...alto, tronco: [0.5, 0.6, 0], maos: [[-0.4, 0.42, 0.2], [-0.12, 0.45, 0.52]], punhos: [[-0.6, -1, 0], [-1.3, 1.4, 0]], aura: { garraD: 1.1 } }],
    ]);
  },
  conjurar: (f) => com(URSO, { ...RUGIDO, aura: { espirito: 1.05 + 0.04 * ciclo(f * 3), garraE: 0.9, garraD: 0.9 }, giros: { espiritoQueixo: [0.62 + 0.1 * ciclo(f * 4), 0, 0] } }),
};

// ---------- o lobo: a boca é a arma ----------
const LOBO = com(DE_QUATRO, { bacia: [0, 0.4, -0.27], tronco: [1.12, 0, 0], cabeca: [-0.95, 0, 0], maos: dois(0.2, 0.045, 0.2), pes: dois(0.14, SOLA, -0.27), aura: { halo: 1, orelhas: 1, cauda: 1 }, giros: { cauda: [0.35, 0, 0] } });
/** A mordida: a cabeça do lobo se forma em volta da dele, abre na carga e fecha no acerto. */
export const boteDoLobo = (longe: number): (readonly [number, Mudanca])[] => [
  [0.3, { bacia: [0, 0.33, -0.36], tronco: [1.2, 0, 0], cabeca: [-1.2, 0, 0], boca: 0.55, aura: { presas: 0.95, orelhas: 0 }, giros: { presasQueixo: [0.75, 0, 0], cauda: [0.9, 0, 0] } }],
  [0.42, { bacia: [0, 0.47, -0.2 + longe], tronco: [1.02, 0, 0], cabeca: [-0.85, 0, 0], boca: 0.6, maos: dois(0.26, 0.3, 0.34 + longe), punhos: [[-1.9, 0, 0], [-1.9, 0, 0]], pes: dois(0.14, 0.12, -0.44 + longe), solas: [[1, 0, 0], [1, 0, 0]], capa: 0.8, aura: { presas: 1.35, orelhas: 0 }, giros: { presasQueixo: [0.9, 0, 0], cauda: [0.1, 0, 0] } }],
  [0.5, { bacia: [0, 0.42, -0.2 + longe], tronco: [1.12, 0, 0], cabeca: [-0.7, 0, 0], boca: 0.05, maos: dois(0.24, 0.08, 0.3 + longe), pes: dois(0.14, SOLA, -0.34 + longe), capa: 0.5, aura: { presas: 1.4, orelhas: 0 }, giros: { presasQueixo: [0.02, 0, 0], cauda: [0.2, 0, 0] } }],
  [0.72, { bacia: [0, 0.4, -0.24 + longe * 0.5], cabeca: [-0.8, 0, 0], maos: dois(0.22, 0.05, 0.24 + longe * 0.5), pes: dois(0.14, SOLA, -0.3 + longe * 0.5), aura: { presas: 1.05, orelhas: 0 }, giros: { presasQueixo: [0.05, 0, 0] } }],
];
const lobo: Jeito = {
  parado: (f) => com(respirar(LOBO, f), { giros: { cauda: [0.35, 0.35 * ciclo(f * 2), 0] } }),
  andar: (f) => com(LOBO, { ...andar(f, LOBO, [0, 0.5, 0.5, 0], 0.14, 0.1, 0.56), bacia: [0, 0.4 + 0.018 * Math.abs(ciclo(f)), -0.27], cabeca: [-0.95 + 0.05 * ciclo(f * 2), 0, 0], capa: 0.15, giros: { cauda: [0.5, 0.25 * ciclo(f), 0] } }),
  correr: (f) => {
    const s = ciclo(f), v = ciclo(f, PI / 2);
    return com(LOBO, { ...andar(f, LOBO, [0, 0.1, 0.5, 0.6], 0.32, 0.2, 0.38), giro: [0.17 * v, 0, 0], tronco: [1.12 - 0.16 * v, 0, 0], cabeca: [-0.98 - 0.05 * v, 0, 0], bacia: [0, 0.42 + 0.08 * Math.max(0, s), -0.27], capa: 0.7 + 0.12 * s, giros: { cauda: [0.15 + 0.2 * v, 0, 0] } });
  },
  golpe: (f) => roteiro(f, LOBO, boteDoLobo(0.3)),
  golpe2: (f) => roteiro(f, LOBO, patada(1, LOBO, 'garraD', { alto: 0.5, tronco: 0.95, aura: 1.2 })),
  // Prende e sacode: a cabeça vai de um lado ao outro com os dentes fechados.
  golpe3: (f) => {
    const p = roteiro(f, LOBO, boteDoLobo(0.16));
    const k = f > 0.48 && f < 0.92 ? Math.sin((f - 0.48) / 0.44 * PI) * Math.sin((f - 0.48) / 0.44 * PI * 5) : 0;
    return com(p, { cabeca: somar(p.cabeca, [0, 0.6 * k, 0.35 * k]), tronco: somar(p.tronco, [0, 0.15 * k, 0]) });
  },
  // O uivo: senta e joga a cabeça para trás.
  conjurar: (f) => com(LOBO, { bacia: [0, 0.25, -0.16], tronco: [0.42, 0, 0], cabeca: [-1.05, 0, 0], boca: 0.45, maos: dois(0.2, 0.05, 0.2), pes: dois(0.22, SOLA, 0.02), aura: { espirito: 1 + 0.04 * ciclo(f * 3), orelhas: 0.6 }, giros: { espiritoQueixo: [0.5 + 0.08 * ciclo(f * 4), 0, 0], cauda: [0.7, 0, 0] } }),
};

// ---------- o falcão: as asas vermelhas ----------
const FALCAO = com(EM_PE, { bacia: [0, 0.66, 0], tronco: [0.24, 0, 0], cabeca: [-0.15, 0, 0], maos: dois(0.4, 0.6, 0.18), punhos: [[-0.5, -1.1, 0], [-0.5, 1.1, 0]], pes: dois(0.13, 0.33, -0.09), solas: [[0.6, -0.2, 0], [0.6, 0.2, 0]], aura: { halo: 1, asaE: 1, asaD: 1, pontaE: 1, pontaD: 1 } });
/** As asas: `abre` as ergue, `frente` as traz para a frente, `dobra` a ponta. */
export const asas = (abre: number, frente = 0, dobra = 0): Record<string, V3> => ({ asaE: [0, frente, -abre], asaD: [0, -frente, abre], pontaE: [0, frente * 0.5, -dobra], pontaD: [0, -frente * 0.5, dobra] });
const bater = (f: number, amplo: number, base = 0.1): Record<string, V3> => asas(base + amplo * ciclo(f), 0, amplo * 0.7 * ciclo(f, -0.8));
const falcao: Jeito = {
  parado: (f) => com(FALCAO, { bacia: [0, 0.66 + 0.035 * ciclo(f, PI / 2 + 2.4), 0], cabeca: [-0.15, 0.25 * ciclo(f), 0], capa: 0.1 + 0.1 * ciclo(f, 1), giros: bater(f * 2, 0.42) }),
  andar: (f) => com(FALCAO, { bacia: [0, 0.68 + 0.04 * ciclo(f, 2.8), 0], tronco: [0.55, 0, 0], cabeca: [-0.45, 0, 0], maos: dois(0.36, 0.52, -0.02), pes: dois(0.13, 0.4, -0.3), solas: [[1.1, 0, 0], [1.1, 0, 0]], capa: 0.5 + 0.1 * ciclo(f), giros: bater(f, 0.55) }),
  correr: (f) => com(FALCAO, { bacia: [0, 0.74 + 0.05 * ciclo(f, 2.8), -0.1], tronco: [1.05, 0, 0], cabeca: [-0.9, 0, 0], maos: dois(0.3, 0.6, -0.12), punhos: [[0.4, -1.1, 0], [0.4, 1.1, 0]], pes: dois(0.12, 0.6, -0.46), solas: [[1.5, 0, 0], [1.5, 0, 0]], capa: 1 + 0.12 * ciclo(f), giros: bater(f, 0.75, 0.2) }),
  // O mergulho: sobe, fecha as asas e cai com as garras dos pés na frente.
  golpe: (f) => roteiro(f, FALCAO, [
    [0.3, { bacia: [0, 0.98, -0.12], tronco: [0.05, 0, 0], pes: dois(0.14, 0.74, 0.1), capa: -0.05, giros: asas(0.85, 0, 0.4) }],
    [0.45, { bacia: [0, 0.6, 0.18], tronco: [-0.35, 0, 0], cabeca: [0.2, 0, 0], maos: dois(0.5, 0.9, -0.05), pes: dois(0.12, 0.42, 0.56), solas: [[-0.7, 0, 0], [-0.7, 0, 0]], capa: 0.3, aura: { garraPeE: 1.3, garraPeD: 1.3 }, giros: asas(0.6, -0.55, -0.3) }],
    [0.68, { bacia: [0, 0.62, 0.12], tronco: [-0.1, 0, 0], pes: dois(0.13, 0.32, 0.4), solas: [[-0.3, 0, 0], [-0.3, 0, 0]], aura: { garraPeE: 1, garraPeD: 1 }, giros: asas(0.3, -0.2, 0) }],
  ]),
  // As asas que varrem: abrem atrás e se fecham juntas na frente.
  golpe2: (f) => roteiro(f, FALCAO, [
    [0.3, { bacia: [0, 0.72, -0.1], tronco: [0.05, 0, 0], maos: dois(0.52, 0.8, -0.1), giros: asas(0.35, -0.75, 0.2) }],
    [0.45, { bacia: [0, 0.66, 0.1], tronco: [0.5, 0, 0], cabeca: [-0.4, 0, 0], maos: dois(0.2, 0.66, 0.5), capa: 0.5, aura: { asaE: 1.25, asaD: 1.25 }, giros: asas(0.05, 1.35, -0.1) }],
    [0.68, { tronco: [0.42, 0, 0], maos: dois(0.26, 0.6, 0.4), giros: asas(0.05, 1, 0) }],
  ]),
  // A bicada: a cabeça do falcão se forma e golpeia de cima para baixo.
  golpe3: (f) => roteiro(f, FALCAO, [
    [0.3, { bacia: [0, 0.76, -0.1], tronco: [-0.05, 0, 0], cabeca: [-0.55, 0, 0], aura: { bico: 1 }, giros: asas(0.7, -0.3, 0.3) }],
    [0.45, { bacia: [0, 0.64, 0.16], tronco: [0.75, 0, 0], cabeca: [0.1, 0, 0], maos: dois(0.42, 0.62, -0.1), capa: 0.7, aura: { bico: 1.5 }, giros: asas(0.25, -0.45, -0.1) }],
    [0.68, { bacia: [0, 0.66, 0.1], tronco: [0.6, 0, 0], cabeca: [-0.1, 0, 0], aura: { bico: 1.2 }, giros: asas(0.2, -0.2, 0) }],
  ]),
  conjurar: (f) => com(FALCAO, { bacia: [0, 0.78, 0], tronco: [-0.05, 0, 0], cabeca: [-0.5, 0, 0], boca: 0.5, maos: dois(0.55, 0.95, 0.1), punhos: [[-2.4, -0.4, 0], [-2.4, 0.4, 0]], aura: { asaE: 1.3, asaD: 1.3, espirito: 1 }, giros: asas(0.75 + 0.1 * ciclo(f * 3), 0, 0.35) }),
};

// ---------- o cervo: a galhada verde ----------
const CERVO = com(DE_QUATRO, { bacia: [0, 0.45, -0.24], tronco: [0.86, 0, 0], cabeca: [-0.8, 0, 0], maos: dois(0.22, 0.05, 0.17), pes: dois(0.14, SOLA, -0.22), aura: { halo: 1, galhada: 1 } });
const cervo: Jeito = {
  parado: (f) => respirar(CERVO, f),
  andar: (f) => com(CERVO, { ...andar(f, CERVO, [0, 0.5, 0.5, 0], 0.13, 0.13, 0.6), bacia: [0, 0.45 + 0.012 * Math.abs(ciclo(f)), -0.24], cabeca: [-0.8 + 0.06 * ciclo(f * 2), 0, 0], capa: 0.12 }),
  // Os saltos: as quatro pontas se esticam juntas no ar.
  correr: (f) => {
    const ar = Math.max(0, ciclo(f)), chao = Math.max(0, -ciclo(f));
    return com(CERVO, { bacia: [0, 0.45 + 0.24 * ar - 0.05 * chao, -0.24], giro: [0.16 * ciclo(f, PI / 2), 0, 0], tronco: [0.95, 0, 0], cabeca: [-0.9, 0, 0], maos: dois(0.2, 0.05 + 0.42 * ar, 0.2 + 0.28 * ar - 0.16 * chao), punhos: [[-PI / 2 + 1.1 * ar, 0, 0], [-PI / 2 + 1.1 * ar, 0, 0]], pes: dois(0.13, SOLA + 0.3 * ar, -0.24 - 0.28 * ar + 0.24 * chao), solas: [[1.2 * ar, 0, 0], [1.2 * ar, 0, 0]], capa: 0.6 });
  },
  // A investida com a galhada baixa, que cresce no choque.
  golpe: (f) => roteiro(f, CERVO, [
    [0.3, { bacia: [0, 0.4, -0.34], tronco: [1.05, 0, 0], cabeca: [-0.1, 0, 0], maos: dois(0.24, 0.05, 0.12), aura: { galhada: 1.15 } }],
    [0.45, { bacia: [0, 0.44, 0.02], tronco: [1.2, 0, 0], cabeca: [-0.3, 0, 0], boca: 0.3, maos: dois(0.26, 0.12, 0.3), pes: dois(0.15, SOLA, -0.24), solas: [[0.5, 0, 0], [0.5, 0, 0]], capa: 0.7, aura: { galhada: 1.6 } }],
    [0.68, { bacia: [0, 0.45, -0.04], tronco: [0.9, 0, 0], cabeca: [-0.85, 0, 0], maos: dois(0.25, 0.06, 0.28), capa: 0.3, aura: { galhada: 1.35 } }],
  ]),
  // Empina e desce os punhos, que são cascos.
  golpe2: (f) => roteiro(f, CERVO, [
    [0.3, { bacia: [0, 0.47, -0.14], tronco: [-0.05, 0, 0], cabeca: [-0.3, 0, 0], maos: dois(0.2, 1.02, 0.3), punhos: [[-0.9, 0, 0], [-0.9, 0, 0]], aura: { cascoE: 0.9, cascoD: 0.9 } }],
    [0.45, { bacia: [0, 0.42, -0.1], tronco: [1.02, 0, 0], maos: dois(0.15, 0.2, 0.42), punhos: [NADA, NADA], capa: 0.7, aura: { cascoE: 1.35, cascoD: 1.35 } }],
    [0.68, { bacia: [0, 0.42, -0.14], tronco: [1, 0, 0], maos: dois(0.16, 0.17, 0.38), punhos: [NADA, NADA], aura: { cascoE: 1.1, cascoD: 1.1 } }],
  ]),
  // A galhada que varre de um lado ao outro.
  golpe3: (f) => roteiro(f, CERVO, [
    [0.3, { tronco: [0.95, 0.3, 0], cabeca: [-0.35, 0.75, -0.3], aura: { galhada: 1.2 } }],
    [0.45, { bacia: [0, 0.44, -0.12], tronco: [1, -0.25, 0], cabeca: [-0.35, -0.6, 0.35], maos: dois(0.24, 0.05, 0.26), capa: 0.4, aura: { galhada: 1.6 } }],
    [0.7, { bacia: [0, 0.44, -0.16], tronco: [0.95, 0.2, 0], cabeca: [-0.5, 0.5, -0.2], aura: { galhada: 1.35 } }],
  ]),
  conjurar: (f) => com(CERVO, { bacia: [0, 0.46, -0.16], tronco: [0.45, 0, 0], cabeca: [-0.95, 0, 0], boca: 0.5, maos: dois(0.3, 0.36, 0.34), punhos: [[-1.2, 0, 0], [-1.2, 0, 0]], aura: { galhada: 1.5 + 0.05 * ciclo(f * 3), espirito: 0.9 }, capa: 0.3 }),
};

// ---------- o sapo: agachado, a língua ----------
const SAPO = com(EM_PE, { bacia: [0, 0.23, -0.1], giro: [0.2, 0, 0], tronco: [0.55, 0, 0], cabeca: [-0.65, 0, 0], maos: dois(0.17, 0.045, 0.24), punhos: [[-PI / 2, 0.3, 0], [-PI / 2, -0.3, 0]], pes: dois(0.28, SOLA, 0.0), solas: [[0, -0.85, 0], [0, 0.85, 0]], aura: { halo: 1, olhos: 1, papo: 0.85 } });
const salto = (alto: number, k: number, avanco = 0): Mudanca => ({
  bacia: [0, 0.23 + alto * k, -0.1 + avanco], giro: [0.2 - 0.3 * k, 0, 0], maos: dois(0.17 + 0.1 * k, 0.045 + (alto + 0.12) * k, 0.24 + 0.14 * k + avanco), punhos: [[-PI / 2 + 0.6 * k, 0.3, 0], [-PI / 2 + 0.6 * k, -0.3, 0]],
  pes: dois(0.28 - 0.1 * k, SOLA + Math.max(0, alto - 0.12) * k, -0.22 * k + avanco), solas: [[0.9 * k, -0.85, 0], [0.9 * k, 0.85, 0]], capa: 0.5 * k,
});
const sapo: Jeito = {
  parado: (f) => com(respirar(SAPO, f), { aura: { papo: 0.85 + 0.45 * Math.max(0, ciclo(f * 2)) } }),
  andar: (f) => com(SAPO, salto(0.16, Math.max(0, Math.sin(f * PI * 2)))),
  correr: (f) => com(SAPO, salto(0.36, Math.max(0, Math.sin(f * PI * 2)))),
  golpe: (f) => roteiro(f, SAPO, [
    [0.3, { bacia: [0, 0.24, -0.18], cabeca: [-0.95, 0, 0], boca: 0.4, aura: { papo: 1.35, lingua: 0.12 } }],
    [0.45, { bacia: [0, 0.25, -0.04], tronco: [0.72, 0, 0], cabeca: [-0.78, 0, 0], boca: 0.65, aura: { papo: 0.4, lingua: 1.25 } }],
    [0.6, { bacia: [0, 0.25, -0.05], cabeca: [-0.7, 0, 0], boca: 0.55, aura: { papo: 0.6, lingua: 0.75 } }],
    [0.74, { boca: 0.1, aura: { lingua: 0.05 } }],
  ]),
  golpe2: (f) => {
    if (f < 0.42) return com(SAPO, salto(0.75, Math.sin(suave(f / 0.42) * PI * 0.98), 0.05));
    const k = Math.sin((f - 0.42) / 0.58 * PI);
    return com(SAPO, { bacia: [0, 0.23 - 0.05 * k, -0.06], maos: dois(0.17 + 0.12 * k, 0.045, 0.26), pes: dois(0.28 + 0.06 * k, SOLA, 0), aura: { espirito: 1.25 * Math.max(0, 1 - (f - 0.42) / 0.45), papo: 1.2 } });
  },
  // O coice: firma as mãos e estica as pernas para a frente.
  golpe3: (f) => roteiro(f, SAPO, [
    [0.3, { bacia: [0, 0.2, -0.16], tronco: [0.3, 0, 0], maos: dois(0.3, 0.05, -0.2), pes: dois(0.2, 0.16, 0.12) }],
    [0.45, { bacia: [0, 0.34, 0.0], giro: [-0.55, 0, 0], tronco: [0.1, 0, 0], cabeca: [0.1, 0, 0], maos: dois(0.3, 0.05, -0.22), punhos: [[-PI / 2, 1.2, 0], [-PI / 2, -1.2, 0]], pes: dois(0.16, 0.42, 0.42), solas: [[-1.2, 0, 0], [-1.2, 0, 0]], capa: 0.2, aura: { espirito: 0.9 } }],
    [0.68, { bacia: [0, 0.27, -0.06], giro: [-0.1, 0, 0], maos: dois(0.3, 0.05, -0.15), pes: dois(0.2, 0.2, 0.25) }],
  ]),
  conjurar: (f) => com(SAPO, { bacia: [0, 0.26, -0.12], tronco: [0.35, 0, 0], cabeca: [-0.7, 0, 0], boca: 0.55, aura: { papo: 1.9 + 0.2 * ciclo(f * 4), espirito: 1 } }),
};

// ---------- o tatu: a carapaça dourada ----------
const TATU = com(DE_QUATRO, { bacia: [0, 0.32, -0.2], tronco: [1.12, 0, 0], cabeca: [-0.85, 0, 0], maos: dois(0.25, 0.045, 0.2), pes: dois(0.19, SOLA, -0.18), aura: { halo: 1, cintas: 1, cauda: 1 }, giros: { cauda: [-0.2, 0, 0] } });
/** Fechado em bola: os joelhos no peito, os braços abraçando as canelas; `volta` é o giro da bola. */
const bola = (volta: number): Mudanca => {
  const c = Math.cos(volta), s = Math.sin(volta), centro: V3 = [0, 0.36, 0];
  // O ponto da bola parada, girado em torno do centro dela.
  const p = (x: number, y: number, z: number): V3 => [x, centro[1] + y * c - z * s, centro[2] + y * s + z * c];
  return { bacia: p(0, -0.2, -0.08), giro: [volta, 0, 0], tronco: [0.85, 0, 0], cabeca: [0.75, 0, 0], maos: [p(-0.14, -0.13, 0.24), p(0.14, -0.13, 0.24)], punhos: [[volta - 0.6, 1.2, 0], [volta - 0.6, -1.2, 0]], pes: [p(-0.1, -0.26, 0.14), p(0.1, -0.26, 0.14)], solas: [[volta + 0.4, 0, 0], [volta + 0.4, 0, 0]], capa: 0.9, aura: { cintas: 1.3, cauda: 0.0 } };
};
const tatu: Jeito = {
  parado: (f) => com(respirar(TATU, f), { giros: { cauda: [-0.2, 0.2 * ciclo(f), 0] } }),
  andar: (f) => com(TATU, { ...andar(f, TATU, [0, 0.5, 0.5, 0], 0.1, 0.07, 0.58), bacia: [0, 0.32 + 0.012 * Math.abs(ciclo(f)), -0.2], giro: [0, 0, 0.05 * ciclo(f)], capa: 0.1 }),
  correr: (f) => com(TATU, bola(f * PI * 2)),
  // Cava para a frente com as duas mãos, uma puxada só.
  golpe: (f) => roteiro(f, TATU, [
    [0.3, { bacia: [0, 0.34, -0.24], tronco: [0.75, 0, 0], maos: dois(0.24, 0.66, 0.3), punhos: [[-2.1, 0, 0], [-2.1, 0, 0]], aura: { garraE: 0.8, garraD: 0.8 } }],
    [0.45, { bacia: [0, 0.31, -0.06], tronco: [1.15, 0, 0], cabeca: [-0.6, 0, 0], maos: dois(0.13, 0.1, 0.52), punhos: [[-1.1, 0, 0], [-1.1, 0, 0]], capa: 0.4, aura: { garraE: 1.3, garraD: 1.3 } }],
    [0.68, { bacia: [0, 0.31, -0.12], maos: dois(0.24, 0.06, 0.2), punhos: [[-0.7, 0, 0], [-0.7, 0, 0]], aura: { garraE: 1, garraD: 1 } }],
  ]),
  // A cauda chicoteia: o corpo dá a volta.
  golpe2: (f) => {
    const g = f < 0.28 ? -0.5 * suave(f / 0.28) : -0.5 + (PI * 2 + 0.5) * suave(Math.min(1, (f - 0.28) / 0.44));
    const k = Math.sin(Math.min(1, f / 0.8) * PI);
    return com(TATU, { ...girado(TATU, g), aura: { cauda: 1 + 1.1 * k }, giros: { cauda: [-0.1, -0.7 * k, 0] }, capa: 0.4 * k });
  },
  // A bola curta: fecha, dá uma volta e abre.
  golpe3: (f) => misturar(TATU, com(TATU, bola(f * PI * 2)), Math.min(1, Math.sin(f * PI) * 2.2)),
  conjurar: (f) => com(TATU, { ...bola(0), aura: { cintas: 1.45 + 0.05 * ciclo(f * 3), cauda: 0 } }),
};

/** A pose inteira girada em volta do eixo do corpo (as mãos e os pés vão junto). */
function girado(p: Pose, g: number): Mudanca {
  const c = Math.cos(g), s = Math.sin(g);
  const gira = ([x, y, z]: V3): V3 => [x * c + z * s, y, -x * s + z * c];
  const mao = (r: V3): V3 => [r[0], r[1], r[2] - g];
  return { bacia: gira(p.bacia), giro: [p.giro[0], p.giro[1] + g, p.giro[2]], maos: [gira(p.maos[0]), gira(p.maos[1])], punhos: [mao(p.punhos[0]), mao(p.punhos[1])], pes: [gira(p.pes[0]), gira(p.pes[1])], solas: [somar(p.solas[0], [0, g, 0]), somar(p.solas[1], [0, g, 0])] };
}

// ---------- o corvo (o Homem-corvo): de pé, na aura negra; andando ele é fumaça (fumaca.ts) ----------
const CORVO = com(EM_PE, { maos: dois(0.42, 0.33, 0.14), punhos: [[-0.35, -1.2, 0], [-0.35, 1.2, 0]], aura: { halo: 1 } });
const corre = (f: number, k: number): Pose => com(CORVO, { ...marchar(f, CORVO, 0.13 * k, 0.09), tronco: [0.4 * k, 0, 0], cabeca: [-0.35 * k, 0, 0], capa: 0.5 * k });
const corvo: Jeito = {
  parado: (f) => respirar(CORVO, f),
  andar: (f) => corre(f, 0.9),
  correr: (f) => corre(f, 1.3),
  // O punho solta a cabeça do corvo, que bica o que alcança.
  golpe: (f) => roteiro(f, CORVO, [
    [0.3, { bacia: [0, 0.43, -0.06], tronco: [0.05, -0.5, 0], maos: [[-0.34, 0.4, 0.1], [0.5, 0.95, -0.1]], punhos: [[-0.35, -1.2, 0], [-2.4, 1, 0]], aura: { bicoD: 0.7 } }],
    [0.45, { bacia: [0, 0.42, 0.06], tronco: [0.35, 0.55, 0], cabeca: [-0.25, -0.4, 0], boca: 0.4, maos: [[-0.42, 0.36, -0.02], [0.12, 0.78, 0.66]], punhos: [[-0.2, -1.2, 0], [-1.6, 0, 0]], capa: 0.5, aura: { bicoD: 1.5 } }],
    [0.68, { tronco: [0.3, 0.4, 0], cabeca: [-0.2, -0.3, 0], maos: [[-0.42, 0.34, 0], [0.18, 0.7, 0.58]], punhos: [[-0.2, -1.2, 0], [-1.4, 0, 0]], capa: 0.3, aura: { bicoD: 1.15 } }],
  ]),
  // As asas negras se abrem das costas e batem para a frente.
  golpe2: (f) => roteiro(f, CORVO, [
    [0.3, { tronco: [0.4, 0, 0], maos: dois(0.12, 0.6, 0.36), punhos: [[-1.2, -1.3, 0], [-1.2, 1.3, 0]], aura: { asaE: 0.9, asaD: 0.9, pontaE: 1, pontaD: 1 }, giros: asas(0.5, -0.7, 0.3) }],
    [0.45, { tronco: [-0.05, 0, 0], cabeca: [-0.3, 0, 0], boca: 0.5, maos: dois(0.68, 0.82, 0.12), punhos: [[-1.6, 0.6, 0], [-1.6, -0.6, 0]], capa: 0.6, aura: { asaE: 1.35, asaD: 1.35, pontaE: 1, pontaD: 1 }, giros: asas(0.1, 1.2, -0.1) }],
    [0.7, { maos: dois(0.64, 0.7, 0.14), punhos: [[-1.4, 0.4, 0], [-1.4, -0.4, 0]], capa: 0.4, aura: { asaE: 1.1, asaD: 1.1, pontaE: 1, pontaD: 1 }, giros: asas(0.1, 0.8, 0) }],
  ]),
  // Os dois punhos juntos, de cima para baixo.
  golpe3: (f) => roteiro(f, CORVO, [
    [0.3, { tronco: [-0.1, 0, 0], cabeca: [-0.3, 0, 0], maos: dois(0.3, 1.3, 0.1), punhos: [ERGUIDA, ERGUIDA], aura: { bicoE: 0.7, bicoD: 0.7 } }],
    [0.45, { bacia: [0, 0.36, 0.04], tronco: [0.7, 0, 0], cabeca: [-0.5, 0, 0], boca: 0.45, maos: dois(0.26, 0.4, 0.62), punhos: [[-1.2, 0, 0], [-1.2, 0, 0]], capa: 0.7, aura: { bicoE: 1.35, bicoD: 1.35 } }],
    [0.68, { bacia: [0, 0.38, 0.02], tronco: [0.6, 0, 0], maos: dois(0.3, 0.36, 0.5), punhos: [[-1, 0, 0], [-1, 0, 0]], capa: 0.4, aura: { bicoE: 1, bicoD: 1 } }],
  ]),
  conjurar: (f) => com(CORVO, { bacia: [0, 0.5 + 0.03 * ciclo(f), 0], tronco: [-0.08, 0, 0], cabeca: [-0.45, 0, 0], boca: 0.4, maos: dois(0.56, 1.12, 0.12), punhos: [[-2.5, 0.4, 0], [-2.5, -0.4, 0]], pes: dois(0.12, 0.12, -0.04), capa: 0.4, aura: { asaE: 1.2, asaD: 1.2, pontaE: 1, pontaD: 1, espirito: 1 }, giros: asas(0.7 + 0.12 * ciclo(f), 0, 0.3) }),
};

export interface JeitoDaForma { base: Pose; jeito: Jeito }
/** `revoada` é o corvo de corpo inteiro (o Homem-corvo); a revoada pura é só o bando (bando.ts). */
export const JEITOS: Readonly<Record<Animal, JeitoDaForma>> = {
  urso: { base: URSO, jeito: urso }, lobo: { base: LOBO, jeito: lobo }, falcao: { base: FALCAO, jeito: falcao }, cervo: { base: CERVO, jeito: cervo },
  sapo: { base: SAPO, jeito: sapo }, tatu: { base: TATU, jeito: tatu }, revoada: { base: CORVO, jeito: corvo },
};

/** A pose da forma no estado, na fração `f` do clipe. A queda é a mesma para todas: a aura apaga e ele tomba de lado. */
export function poseDoOrango({ base, jeito }: JeitoDaForma, estado: EstadoFera, f: number): Pose {
  if (estado !== 'morte') return jeito[estado](f);
  const t = suave(Math.min(1, f * 1.15));
  const apagada = Object.fromEntries(Object.keys(base.aura).map((n) => [n, 0]));
  return misturar(base, com(base, { bacia: [-0.12, 0.2, -0.1], giro: [0, 0, 1.35], tronco: [0.4, 0, 0], cabeca: [0.1, 0, 0.2], boca: 0.15, maos: [[-0.42, 0.06, 0.34], [-0.36, 0.14, 0.42]], punhos: [CHAO, CHAO], pes: [[-0.16, 0.08, 0.3], [-0.14, 0.22, 0.26]], solas: [[0, 0, 1.3], [0, 0, 1.3]], capa: 0.2, aura: apagada }), t);
}
