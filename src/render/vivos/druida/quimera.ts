// Marco 61 (12/12/2026, D-223): a quimera humanoide do Druida e a forma gigante da Forma Primordial. O primeiro animal
// é o corpo (a cabeça inteira, a postura e as proporções, a pegada das garras) e o segundo doa uma peça grande. O
// gigante é o corpo sem doador, maior. Tudo sobre o rig do Druida humano (o GLB da UAL): a postura vai nos clipes
// (ossos.ts) e as peças se prendem aos ossos (cabecas.ts, pecas-doadas.ts). A armadura do equipamento continua onde o
// corpo ainda é humano; a cabeça, o capuz, o cabelo e os olhos humanos somem sob a do animal.

import type * as THREE from 'three';
import { ANIMAIS, type Animal } from '../../../combat/druida/dados';
import { Corpo, type Ossos, type PecaSombria } from '../sombrio-base';
import { cabecaDaQuimera } from './cabecas';
import { corpoDoAnimal } from './corpos';
import { juntarPosturas, type Postura } from './ossos';
import { cartola } from './cartola';
import { noOsso, pecaDoada, pegadaDasGarras } from './pecas-doadas';

/** A postura do corpo: o lobo inclinado de joelhos dobrados, o urso corcunda e largo, o sapo agachado, o cervo alto. */
const POSTURA_DO_CORPO: Readonly<Record<Animal, Postura>> = {
  lobo: {
    ossos: {
      spine_01: { giro: [0.29, 0, 0] }, spine_03: { giro: [0.18, 0, 0] }, neck_01: { giro: [-0.27, 0, 0] },
      upperarm_l: { escala: 1.12 }, upperarm_r: { escala: 1.12 },
      thigh_l: { giro: [-0.44, 0, -0.18] }, thigh_r: { giro: [-0.44, 0, 0.18] },
      calf_l: { giro: [0.78, 0, 0.08] }, calf_r: { giro: [0.78, 0, -0.08] },
      foot_l: { giro: [-0.34, 0, 0.1] }, foot_r: { giro: [-0.34, 0, -0.1] },
    },
    desce: 0.064,
  },
  urso: { ossos: { spine_01: { giro: [0.28, 0, 0] }, spine_02: { giro: [0.1, 0, 0] }, spine_03: { escala: 1.22 }, neck_01: { giro: [-0.38, 0, 0], escala: 1 / 1.22 } } },
  falcao: { ossos: { spine_01: { giro: [0.08, 0, 0] }, spine_03: { escala: 0.94 }, neck_01: { giro: [-0.12, 0, 0], escala: 1 / 0.94 } } },
  sapo: { ossos: { spine_01: { giro: [0.35, 0, 0] }, neck_01: { giro: [-0.45, 0, 0] }, thigh_l: { giro: [-0.7, 0, -0.25] }, thigh_r: { giro: [-0.7, 0, 0.25] }, calf_l: { giro: [1.2, 0, 0] }, calf_r: { giro: [1.2, 0, 0] }, foot_l: { giro: [-0.5, 0, 0] }, foot_r: { giro: [-0.5, 0, 0] } }, desce: 0.16 },
  tatu: { ossos: { spine_01: { giro: [0.32, 0, 0] }, spine_02: { giro: [0.25, 0, 0] }, spine_03: { giro: [0.15, 0, 0] }, neck_01: { giro: [-0.55, 0, 0] }, thigh_l: { giro: [-0.2, 0, 0] }, thigh_r: { giro: [-0.2, 0, 0] }, calf_l: { giro: [0.35, 0, 0] }, calf_r: { giro: [0.35, 0, 0] } }, desce: 0.03 },
  revoada: { ossos: { spine_01: { giro: [0.15, 0, 0] }, spine_03: { giro: [0.15, 0, 0], escala: 0.95 }, neck_01: { giro: [-0.15, 0, 0], escala: 1 / 0.95 } } },
  cervo: { ossos: { thigh_l: { escala: 1.12 }, thigh_r: { escala: 1.12 }, neck_01: { escala: 1.15 }, Head: { escala: 1 / 1.15 } }, desce: -0.11 },
};

/** O que a peça doada mexe no corpo: o braço de urso cresce, as pernas de sapo engrossam e dobram um pouco. */
const POSTURA_DO_DOADOR: Readonly<Partial<Record<Animal, Postura>>> = {
  urso: { ossos: { upperarm_r: { escala: 1.3 } } },
  sapo: { ossos: { thigh_l: { giro: [-0.2, 0, 0] }, thigh_r: { giro: [-0.2, 0, 0] }, calf_l: { giro: [0.35, 0, 0] }, calf_r: { giro: [0.35, 0, 0] } }, desce: 0.03 },
};

/** A altura (células) e a largura de cada corpo de quimera. */
const PORTE: Readonly<Record<Animal, { altura: number; largura: number }>> = {
  lobo: { altura: 1.2, largura: 1 }, urso: { altura: 1.28, largura: 1.12 }, falcao: { altura: 1.16, largura: 1 }, sapo: { altura: 1.02, largura: 1.12 },
  tatu: { altura: 1.08, largura: 1.08 }, revoada: { altura: 1.16, largura: 1 }, cervo: { altura: 1.3, largura: 1 },
};

export const posturaDaQuimera = (corpo: Animal, doador: Animal | null): Postura =>
  juntarPosturas(POSTURA_DO_CORPO[corpo], ...(doador ? [POSTURA_DO_DOADOR[doador] ?? { ossos: {} }] : []));

export const porteDaQuimera = (corpo: Animal): { altura: number; largura: number } => PORTE[corpo];

/** A veste da quimera (ou do gigante, sem doador): a cabeça, a peça doada e a pegada das garras. */
export function vesteDaQuimera(ossos: Ossos, corpo: Animal, doador: Animal | null, magico = false): PecaSombria {
  const c = new Corpo(ossos);
  const extras: THREE.Object3D[] = [];
  cabecaDaQuimera(c, corpo, extras);
  corpoDoAnimal(c, corpo, extras, doador);
  if (doador) pecaDoada(c, doador, extras);
  pegadaDasGarras(c, corpo, extras);
  // A skin Mágico: a cartola por cima da cabeça do animal.
  if (magico) noOsso(c, 'Head', extras, (g) => { const k = cartola(1.1); k.position.y = 0.26; k.rotation.x = -0.12; g.add(k); });
  return { extras, esconder: 'Hood|Hair|Eyes|Peasant_Arms|Peasant_Feet|Peasant_Legs|SuperHero_Male' };
}

/** A chave do modelo da quimera (`quimera:<corpo>:<doador>`; o gigante sem doador, `quimera:<corpo>:`). */
export const chaveDaQuimera = (corpo: Animal, doador: Animal | null): string => `quimera:${corpo}:${doador ?? ''}`;

/** Só o urso empunha as garras na mão; nos outros corpos elas vão na pegada do animal (a arma da mão some). */
export const quimeraEmpunha = (corpo: Animal): boolean => corpo === 'urso';

/** Todas as combinações (os 7 gigantes e as 42 quimeras), para o registro dos modelos. */
export const COMBINACOES: readonly { corpo: Animal; doador: Animal | null }[] = ANIMAIS.flatMap((corpo) => [
  { corpo, doador: null },
  ...ANIMAIS.filter((d) => d !== corpo).map((doador) => ({ corpo, doador })),
]);
