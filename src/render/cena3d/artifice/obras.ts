// Que corpo cada par de construtos vira na ultimate (marco 63, 23/12/2026, D-237).

import type { Peca } from '../../../combat/artifice/dados';
import type { ModeloDeMaquina } from './maquina';
import { coracaoDeCaldeira, denteDeColosso, maosDeTrovao, miragemDeFerro, muralhaViva, punhoDeCerco } from './obras-braco';
import { cercoDentado, cofreSelado, florDeFerro, fornalhaMae, fortalezaAndante, grandeSilencio, milReflexos, pulmaoDeFerro, riscoDoCeu } from './obras-canhao';
import { desmanche, grandeOrgao, lanternaMagica, meiaNoite, rosacea, vidroSoprado } from './obras-bobina';

const OBRAS: Readonly<Record<string, () => ModeloDeMaquina>> = {
  ult_ob_canhao_barreira: fortalezaAndante, ult_ob_canhao_bobina: grandeSilencio, ult_ob_canhao_fole: fornalhaMae, ult_ob_canhao_braco: punhoDeCerco, ult_ob_canhao_serra: cercoDentado, ult_ob_canhao_lente: riscoDoCeu,
  ult_ob_barreira_bobina: cofreSelado, ult_ob_barreira_fole: pulmaoDeFerro, ult_ob_barreira_braco: muralhaViva, ult_ob_barreira_serra: florDeFerro, ult_ob_barreira_lente: milReflexos,
  ult_ob_bobina_fole: grandeOrgao, ult_ob_bobina_braco: maosDeTrovao, ult_ob_bobina_serra: meiaNoite, ult_ob_bobina_lente: lanternaMagica,
  ult_ob_fole_braco: coracaoDeCaldeira, ult_ob_fole_serra: desmanche, ult_ob_fole_lente: vidroSoprado,
  ult_ob_braco_serra: denteDeColosso, ult_ob_braco_lente: miragemDeFerro, ult_ob_serra_lente: rosacea,
};
export const obrasComModelo = (): readonly string[] => Object.keys(OBRAS);
export const fazerObra = (id: string): ModeloDeMaquina | null => OBRAS[id]?.() ?? null;
/** As duas runas da máquina, na ordem do par. */
export function parDaObra(id: string): readonly [Peca, Peca] {
  const [a, b] = id.replace('ult_ob_', '').split('_') as [Peca, Peca];
  return [a, b];
}
