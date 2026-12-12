// Criaturas sem modelo CC0 nos pacotes baixados (marco 32, 31/10/2026, D-131): montadas de geometria simples e
// animadas por deformação (sem esqueleto). `animar(estado, f)` põe a pose da fração `f` (0 a 1) do estado.

import { loboDruida, ursoDruida } from '../../src/render/vivos/feras-vivas';
import { cervoDruida, falcaoDruida, revoadaDruida, sapoDruida, tatuDruida } from '../../src/render/vivos/druida/animais';
import { CRIATURAS_FILO } from '../../src/render/vivos/filo';
import * as THREE from 'three';
import type { EstadoBase as Estado } from './receitas';
import { falcao, lobo } from './feras3d';
import { cartola, cartolaMagica, pombo } from './magico3d';

export interface Criatura {
  grupo: THREE.Group;
  animar(estado: Estado, f: number): void;
}

// Marco 40 (13/11/2026, D-165): as feras saem das mesmas peças do 3D em tempo real. Marco 61 (D-222): as sete formas
// do Druida (`forma_<animal>`), reserva do 3D em tempo real.
// Marco 45 (16/11/2026, D-182): as criaturas de Filo de geometria (src/render/vivos/filo); o slime e a aranha antigos saíram.
const CRIATURAS: Readonly<Record<string, () => Criatura>> = { lobo, falcao, cartola, cartola_magica: cartolaMagica, pombo, forma_lobo: loboDruida, forma_urso: ursoDruida, forma_falcao: falcaoDruida, forma_sapo: sapoDruida, forma_tatu: tatuDruida, forma_revoada: revoadaDruida, forma_cervo: cervoDruida, ...CRIATURAS_FILO };

export function criatura(tipo: string): Criatura | null {
  return CRIATURAS[tipo]?.() ?? null;
}
