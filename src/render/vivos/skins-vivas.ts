// As skins com modelo em tempo real (06/11/2026; 22/11/2026: saíram de palco-vivo.ts, que chegou às 800 linhas). O
// catálogo e o código de cada uma ficam em entities/skins.ts. Cada skin vira uma "classe" do palco com a chave
// `skin:<id>`: o rig da classe dela, a veste fixa e a arma própria, sem o equipamento.

import { KINGMACHINA, vesteKingMachina } from './kingmachina';
import { MANEJO_KINGMACHINA } from './manejo/kingmachina';
import type { Veste } from './sombrio-base';
import { vesteDoCeifador } from './skin-ceifador';
import { corpoDoVazio } from './vazio/corpo';
import { ALTURA_DO_CEIFADOR } from './skin-ceifador-medidas';
import { vesteDaSombraRubra } from './skin-mago';
import { vesteDoMagico } from './skin-magico';
import { vesteDaMuseElf } from './skin-muse-elf';
import { SKIN_ORANGO } from './druida/orango/skin';
import { POSTURA_DO_ORANGO, vesteDoOrango } from './druida/orango/veste';
import type { Postura } from './druida/ossos';
import type { EstiloDeManejo } from './manejo/manejo';
import { MANEJO_DO_CEIFADOR } from './manejo/do-ceifador';
import { MANEJO_DA_SOMBRA_RUBRA } from './manejo/da-sombra-rubra';
import { MANEJO_DO_MAGICO } from './manejo/do-magico';
import { MANEJO_DA_MUSE_ELF } from './manejo/da-muse-elf';
import { MANEJO_DO_ORANGO } from './manejo/do-orango';

interface CorpoDaSkin {
  /** A classe dona (o rig e os clipes dela). */
  classe: string;
  /** A altura (células) e a largura (fator nos lados). */
  altura: number;
  largura?: number;
  /** O corpo acima do chão (anda no ar) e o ciclo do andar mais longo (cada passo cobre `passada` vezes o chão). */
  elevacao?: number;
  passada?: number;
  /**
   * 22/11/2026: voa em vez de andar. No andar e na corrida as pernas ficam na pose parada (sem passo), e o corpo se
   * inclina para a frente conforme ganha velocidade (palco-vivo.ts).
   */
  voo?: boolean;
  /** 26/12/2026 (D-248): a postura e as proporções próprias, aplicadas aos clipes do rig (druida/ossos.ts). */
  postura?: Postura;
}

/** Uma skin com arma própria define o manejo. O Guia usa o equipamento e os gestos da classe. */
export type SkinViva = CorpoDaSkin & (
  | { glb: string; veste: null }
  | { glb?: never; veste: Veste }
) & (
  | { arma: { modelo: string; grau: number }; manejo: EstiloDeManejo }
  | { arma: null; manejo?: never }
);

export const SKINS_VIVAS: Readonly<Record<string, SkinViva>> = {
  [KINGMACHINA]: { classe: 'tecnoartifice', altura: 1.16, veste: vesteKingMachina, arma: { modelo: 'pulso_kingmachina', grau: 3 }, manejo: MANEJO_KINGMACHINA },
  // No repouso curvado o crânio fica a 1,306 célula e o capuz do Ceifador a 1,468 na mesma escala.
  'necromante-vazio': { classe: 'necromante', altura: ALTURA_DO_CEIFADOR * 1.124, largura: .9, veste: corpoDoVazio, arma: null },
  // A altura já escala os três eixos. Compensamos em X e Z para crescerem 14% sobre a Guia de 1,15.
  'mago-guia': { classe: 'mago', altura: 1.38, largura: 0.935 * 1.14 / 1.2, glb: 'mago-guia', veste: null, arma: null },
  'necromante-ceifador': { classe: 'necromante', altura: ALTURA_DO_CEIFADOR, largura: 0.9, veste: vesteDoCeifador, arma: { modelo: 'gadanha_ceifador', grau: 4 }, manejo: MANEJO_DO_CEIFADOR }, // alto e esguio (06/11/2026)
  // o mago adolescente: 20% mais baixo e 15% mais magro, flutuando com a cabeça na altura de antes; o passo divino cobre 3x o chão
  'mago-sombra-rubra': { classe: 'mago', altura: 1.12 * 0.8, largura: 0.85, elevacao: 1.12 * 0.2, passada: 3, veste: vesteDaSombraRubra, arma: { modelo: 'cajado_retorcido', grau: 4 }, manejo: MANEJO_DA_SOMBRA_RUBRA },
  'aventureiro-magico': { classe: 'aventureiro', altura: 1.12, veste: vesteDoMagico, arma: { modelo: 'palco_do_magico', grau: 4 }, manejo: MANEJO_DO_MAGICO }, // de mãos livres: o acessório só aparece no golpe
  // 22/11/2026: a elfa miúda (15% mais baixa que o arqueiro e mais estreita) que voa nas asas de gelo
  'arqueiro-muse-elf': { classe: 'arqueiro', altura: 1.08 * 0.85, largura: 0.86, elevacao: 0.2, voo: true, veste: vesteDaMuseElf, arma: { modelo: 'arco_glacial', grau: 4 }, manejo: MANEJO_DA_MUSE_ELF },
  // 26/12/2026 (D-248): o orangotango xamã do Druida; as formas dele são feitas de aura (druida/orango/)
  [SKIN_ORANGO]: { classe: 'aventureiro', altura: 1.2, passada: 0.8, veste: vesteDoOrango, postura: POSTURA_DO_ORANGO, arma: { modelo: 'cajado_orango', grau: 4 }, manejo: MANEJO_DO_ORANGO },
};
