// As poses da quimera e da Forma Primordial do Orango (26/12/2026, D-248): o corpo dá a postura e os golpes, e fica em
// pé, como toda quimera (D-223); o doador entra com a aura dele, que fica acesa o tempo todo e cresce no golpe. O falcão e
// o corvo já são de pé nas formas (poses.ts) e valem aqui sem mudança.

import type { Animal } from '../../../../combat/druida/dados';
import { ciclo, suave } from '../../feras-vivas';
import type { Pose } from './esqueleto';
import { asas, JEITOS, type JeitoDaForma } from './poses';
import { com, dois, EM_PE, ERGUIDA, marchar, NADA, patada, PI, respirar, roteiro, RUGIDO, SOLA, somar, type Jeito, type Mudanca } from './poses-base';

const mais = (p: Pose, v: readonly [number, number, number]) => somar(p.bacia, v);

/** O jeito em pé de um corpo: a postura, o passo e os três golpes dele. */
function emPe(base: Pose, o: { golpes: readonly [(f: number) => Pose, (f: number) => Pose, (f: number) => Pose]; espirito: number; rugido?: Mudanca }): JeitoDaForma {
  const correndo = com(base, { tronco: somar(base.tronco, [0.3, 0, 0]), cabeca: somar(base.cabeca, [-0.25, 0, 0]), capa: 0.6 });
  const jeito: Jeito = {
    parado: (f) => respirar(base, f),
    andar: (f) => com(base, { ...marchar(f, base, 0.12, 0.09), capa: 0.18 }),
    correr: (f) => com(correndo, marchar(f, correndo, 0.21, 0.17, 0.45)),
    golpe: o.golpes[0], golpe2: o.golpes[1], golpe3: o.golpes[2],
    conjurar: (f) => com(base, { ...RUGIDO, ...o.rugido, aura: { espirito: o.espirito + 0.04 * ciclo(f * 3), ...o.rugido?.aura }, giros: { espiritoQueixo: [0.6 + 0.1 * ciclo(f * 4), 0, 0] } }),
  };
  return { base, jeito };
}

// O urso: largo, os braços pendendo à frente; bate de cima e de lado com as duas patas de aura.
const URSO = com(EM_PE, { bacia: [0, 0.42, -0.04], tronco: [0.34, 0, 0], cabeca: [-0.3, 0, 0], maos: dois(0.42, 0.2, 0.24), punhos: [[-0.3, -PI / 2, 0], [-0.3, PI / 2, 0]], pes: dois(0.18, SOLA, 0.02), aura: { halo: 1 } });
const urso = emPe(URSO, { espirito: 1.05, rugido: { aura: { garraE: 0.9, garraD: 0.9 } }, golpes: [
  (f) => roteiro(f, URSO, patada(1, URSO, 'garraD', { alto: 0.72, tronco: 0.4, aura: 1.4 })),
  (f) => roteiro(f, URSO, patada(0, URSO, 'garraE', { alto: 0.72, tronco: 0.4, aura: 1.4 })),
  (f) => roteiro(f, URSO, [
    [0.3, { bacia: mais(URSO, [0, 0.03, -0.04]), tronco: [-0.05, 0, 0], cabeca: [-0.2, 0, 0], boca: 0.45, maos: dois(0.32, 1.2, 0.14), punhos: [ERGUIDA, ERGUIDA], aura: { garraE: 0.8, garraD: 0.8 } }],
    [0.45, { bacia: mais(URSO, [0, -0.08, 0.02]), tronco: [0.85, 0, 0], cabeca: [-0.6, 0, 0], boca: 0.4, maos: dois(0.2, 0.3, 0.62), punhos: [[-1.2, 0, 0], [-1.2, 0, 0]], capa: 0.7, aura: { garraE: 1.4, garraD: 1.4 } }],
    [0.68, { bacia: mais(URSO, [0, -0.07, 0]), tronco: [0.8, 0, 0], maos: dois(0.22, 0.26, 0.56), punhos: [[-1.1, 0, 0], [-1.1, 0, 0]], capa: 0.3, aura: { garraE: 1.1, garraD: 1.1 } }],
  ]),
] });

// O lobo: agachado para o bote; morde em pé e rasga com as duas mãos.
const LOBO = com(EM_PE, { bacia: [0, 0.38, -0.08], tronco: [0.5, 0, 0], cabeca: [-0.45, 0, 0], maos: dois(0.36, 0.26, 0.32), punhos: [[-0.8, -1, 0], [-0.8, 1, 0]], pes: [[-0.17, SOLA, 0.1], [0.17, SOLA, -0.1]], aura: { halo: 1, orelhas: 1, cauda: 1 }, giros: { cauda: [0.1, 0, 0] } });
const lobo = emPe(LOBO, { espirito: 1, rugido: { cabeca: [-0.8, 0, 0], aura: { orelhas: 0.6 } }, golpes: [
  (f) => roteiro(f, LOBO, [
    [0.3, { bacia: mais(LOBO, [0, -0.04, -0.08]), tronco: [0.3, 0, 0], cabeca: [-0.55, 0, 0], boca: 0.55, maos: dois(0.5, 0.5, 0.05), aura: { presas: 0.95, orelhas: 0 }, giros: { presasQueixo: [0.75, 0, 0] } }],
    [0.42, { bacia: mais(LOBO, [0, 0.03, 0.14]), tronco: [0.8, 0, 0], cabeca: [-0.6, 0, 0], boca: 0.6, maos: dois(0.4, 0.42, 0.4), capa: 0.7, aura: { presas: 1.35, orelhas: 0 }, giros: { presasQueixo: [0.9, 0, 0] } }],
    [0.5, { bacia: mais(LOBO, [0, 0, 0.14]), tronco: [0.88, 0, 0], cabeca: [-0.45, 0, 0], boca: 0.05, maos: dois(0.36, 0.34, 0.4), capa: 0.5, aura: { presas: 1.4, orelhas: 0 }, giros: { presasQueixo: [0.02, 0, 0] } }],
    [0.72, { bacia: mais(LOBO, [0, 0, 0.06]), tronco: [0.7, 0, 0], aura: { presas: 1.05, orelhas: 0 }, giros: { presasQueixo: [0.05, 0, 0] } }],
  ]),
  (f) => roteiro(f, LOBO, patada(1, LOBO, 'garraD', { alto: 0.66, tronco: 0.5, aura: 1.25 })),
  (f) => roteiro(f, LOBO, patada(0, LOBO, 'garraE', { alto: 0.66, tronco: 0.5, aura: 1.25 })),
] });

// O sapo: meio agachado, com a língua de longe e o salto que cai de barriga.
const SAPO = com(EM_PE, { bacia: [0, 0.31, -0.06], tronco: [0.34, 0, 0], cabeca: [-0.35, 0, 0], maos: dois(0.38, 0.24, 0.22), pes: dois(0.24, SOLA, 0), solas: [[0, -0.7, 0], [0, 0.7, 0]], aura: { halo: 1, olhos: 1, papo: 0.85 } });
const lingua = (f: number): Pose => roteiro(f, SAPO, [
  [0.3, { bacia: mais(SAPO, [0, 0, -0.08]), tronco: [0.15, 0, 0], cabeca: [-0.5, 0, 0], boca: 0.4, aura: { papo: 1.35, lingua: 0.12 } }],
  [0.45, { bacia: mais(SAPO, [0, 0, 0.06]), tronco: [0.5, 0, 0], cabeca: [-0.42, 0, 0], boca: 0.65, aura: { papo: 0.4, lingua: 1.3 } }],
  [0.6, { bacia: mais(SAPO, [0, 0, 0.04]), tronco: [0.45, 0, 0], boca: 0.55, aura: { papo: 0.6, lingua: 0.75 } }],
  [0.74, { boca: 0.1, aura: { lingua: 0.05 } }],
]);
const sapo = emPe(SAPO, { espirito: 1, rugido: { aura: { papo: 1.9 } }, golpes: [
  lingua,
  (f) => {
    if (f < 0.42) {
      const k = Math.sin(suave(f / 0.42) * PI * 0.98);
      return com(SAPO, { bacia: mais(SAPO, [0, 0.6 * k, 0.04]), maos: dois(0.5, 0.3 + 0.8 * k, 0.1), pes: dois(0.2, SOLA + 0.48 * k, -0.12 * k), solas: [[0.8 * k, -0.7, 0], [0.8 * k, 0.7, 0]], capa: 0.5 * k });
    }
    const k = Math.sin((f - 0.42) / 0.58 * PI);
    return com(SAPO, { bacia: mais(SAPO, [0, -0.09 * k, 0]), tronco: [0.34 + 0.4 * k, 0, 0], maos: dois(0.32, 0.24 - 0.16 * k, 0.26 + 0.1 * k), aura: { espirito: 1.25 * Math.max(0, 1 - (f - 0.42) / 0.45), papo: 1.2 } });
  },
  lingua,
] });

// O tatu: corcunda sob as cintas; cava o ar com as garras e bate com o ombro de carapaça.
const TATU = com(EM_PE, { bacia: [0, 0.38, -0.02], tronco: [0.55, 0, 0], cabeca: [-0.5, 0, 0], maos: dois(0.36, 0.28, 0.3), punhos: [[-0.7, -1.1, 0], [-0.7, 1.1, 0]], aura: { halo: 1, cintas: 1, cauda: 1 }, giros: { cauda: [-0.5, 0, 0] } });
const tatu = emPe(TATU, { espirito: 0, rugido: { aura: { cintas: 1.35, garraE: 0.9, garraD: 0.9 } }, golpes: [
  (f) => roteiro(f, TATU, patada(1, TATU, 'garraD', { alto: 0.64, tronco: 0.55, aura: 1.3 })),
  (f) => roteiro(f, TATU, patada(0, TATU, 'garraE', { alto: 0.64, tronco: 0.55, aura: 1.3 })),
  (f) => roteiro(f, TATU, [
    [0.3, { bacia: mais(TATU, [0, -0.05, -0.1]), tronco: [0.45, -0.7, 0], cabeca: [-0.3, 0.5, 0], maos: dois(0.24, 0.4, 0.2), aura: { cintas: 1.1 } }],
    [0.45, { bacia: mais(TATU, [0, 0, 0.2]), tronco: [0.75, 0.75, 0], cabeca: [-0.3, -0.5, 0], maos: dois(0.22, 0.46, 0.3), capa: 0.6, aura: { cintas: 1.4 } }],
    [0.68, { bacia: mais(TATU, [0, 0, 0.12]), tronco: [0.65, 0.5, 0], cabeca: [-0.4, -0.3, 0], capa: 0.3, aura: { cintas: 1.2 } }],
  ]),
] });

// O cervo: alto e aprumado; baixa a galhada, desce os punhos de casco e varre.
const CERVO = com(EM_PE, { bacia: [0, 0.445, 0], tronco: [0.08, 0, 0], cabeca: [-0.05, 0, 0], maos: dois(0.38, 0.3, 0.1), pes: dois(0.14, SOLA, 0.01), aura: { halo: 1, galhada: 1 } });
const cervo = emPe(CERVO, { espirito: 0, rugido: { bacia: [0, 0.42, -0.02], tronco: [-0.05, 0, 0], cabeca: [-0.5, 0, 0], aura: { galhada: 1.5 } }, golpes: [
  (f) => roteiro(f, CERVO, [
    [0.3, { bacia: mais(CERVO, [0, -0.03, -0.1]), tronco: [0.2, 0, 0], cabeca: [0.3, 0, 0], maos: dois(0.46, 0.4, -0.1), aura: { galhada: 1.15 } }],
    [0.45, { bacia: mais(CERVO, [0, -0.04, 0.16]), tronco: [0.75, 0, 0], cabeca: [0.35, 0, 0], maos: dois(0.5, 0.46, -0.05), capa: 0.7, aura: { galhada: 1.6 } }],
    [0.68, { bacia: mais(CERVO, [0, -0.02, 0.1]), tronco: [0.45, 0, 0], cabeca: [-0.3, 0, 0], maos: dois(0.46, 0.4, 0), capa: 0.3, aura: { galhada: 1.35 } }],
  ]),
  (f) => roteiro(f, CERVO, [
    [0.3, { tronco: [-0.1, 0, 0], cabeca: [-0.2, 0, 0], maos: dois(0.24, 1.18, 0.18), punhos: [[-0.9, 0, 0], [-0.9, 0, 0]], aura: { cascoE: 0.9, cascoD: 0.9 } }],
    [0.45, { bacia: mais(CERVO, [0, -0.08, 0.04]), tronco: [0.7, 0, 0], cabeca: [-0.5, 0, 0], maos: dois(0.16, 0.36, 0.56), punhos: [NADA, NADA], capa: 0.7, aura: { cascoE: 1.35, cascoD: 1.35 } }],
    [0.68, { bacia: mais(CERVO, [0, -0.07, 0.02]), tronco: [0.65, 0, 0], cabeca: [-0.45, 0, 0], maos: dois(0.18, 0.32, 0.5), punhos: [NADA, NADA], aura: { cascoE: 1.1, cascoD: 1.1 } }],
  ]),
  (f) => roteiro(f, CERVO, [
    [0.3, { tronco: [0.4, 0.4, 0], cabeca: [0.2, 0.6, -0.3], maos: dois(0.46, 0.4, 0), aura: { galhada: 1.2 } }],
    [0.45, { bacia: mais(CERVO, [0, -0.03, 0.1]), tronco: [0.6, -0.4, 0], cabeca: [0.2, -0.6, 0.35], maos: dois(0.48, 0.42, 0), capa: 0.4, aura: { galhada: 1.6 } }],
    [0.7, { bacia: mais(CERVO, [0, -0.02, 0.06]), tronco: [0.4, 0.2, 0], cabeca: [-0.1, 0.4, -0.2], aura: { galhada: 1.35 } }],
  ]),
] });

export const JEITOS_DE_PE: Readonly<Record<Animal, JeitoDaForma>> = { ...JEITOS, urso, lobo, sapo, tatu, cervo };

/** O que o doador mostra em cada quadro, por cima da pose do corpo: a aura dele sempre acesa, que respira. */
export function auraDoada(doador: Animal, f: number): Pick<Pose, 'aura' | 'giros'> {
  const pulsa = 1 + 0.04 * ciclo(f);
  switch (doador) {
    case 'falcao': return { aura: { doaAsaE: 0.85, doaAsaD: 0.85, doaPontaE: 1, doaPontaD: 1 }, giros: asasDoadas(f) };
    case 'lobo': return { aura: { doaOrelhas: pulsa, doaCauda: 1 }, giros: { doaCauda: [0.2, 0.3 * ciclo(f), 0] } };
    case 'urso': return { aura: { doaGarraE: 0.62 * pulsa, doaGarraD: 0.95 * pulsa }, giros: {} };
    case 'sapo': return { aura: { doaOlhos: 1, doaPapo: 0.8 + 0.15 * ciclo(f) }, giros: {} };
    case 'tatu': return { aura: { doaCintas: pulsa }, giros: {} };
    case 'cervo': return { aura: { doaGalhada: 0.85 * pulsa }, giros: {} };
    // O corvo doa os miniorangos que o rondam (bando.ts).
    case 'revoada': return { aura: {}, giros: {} };
  }
}

function asasDoadas(f: number): Pose['giros'] {
  const g = asas(0.15 + 0.22 * ciclo(f), 0, 0.2 * ciclo(f, -0.8));
  return { doaAsaE: g.asaE ?? NADA, doaAsaD: g.asaD ?? NADA, doaPontaE: g.pontaE ?? NADA, doaPontaD: g.pontaD ?? NADA };
}
