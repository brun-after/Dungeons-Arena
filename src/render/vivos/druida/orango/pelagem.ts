// O pelo do Orango (26/12/2026, D-248): uma pele de fibras como a das outras formas, com um reflexo leve na beira das
// mechas, na cor do pelo misturada com a da aura da forma (prata azulado no lobo, vermelho no falcão, verde no cervo). O
// reflexo acompanha a luz do lugar: no escuro ele quase some, porque é reflexo, não brilho próprio.
// O que é pelo se sabe pela coordenada da textura: a mecha é pintada uma volta adiante (u de 1 a 2; a textura se repete,
// então as fibras não mudam) e o shader só reflete ali. Assim o corpo segue sendo uma malha só por osso.

import * as THREE from 'three';
import type { Animal } from '../../../../combat/druida/dados';
import { Escultura, superficie } from '../escultura';
import { CORES_DA_AURA } from './aura';

/** Os tons do pelo, laranja queimado. */
// Mais claro e mais amarelo do que parece certo aqui: a luz do Mundo é fraca, e o laranja escuro nela vira vermelho.
export const PELO = [0xb65824, 0x8a3d15, 0xd4743a] as const;
/** O pelo na sombra, entre as pernas. */
export const PELO_FUNDO = 0x4a2110;
export const pelo = (i: number): number => PELO[i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
const EH_PELO: ReadonlySet<number> = new Set<number>(PELO);

/** O quanto a cor da aura entra na mistura com a do pelo, e a força do reflexo. */
const MISTURA = 0.5, FORCA = 0.42;

/** A escultura do Orango: marca as mechas de pelo para o reflexo. */
export class Pelagem extends Escultura {
  override arco(...a: Parameters<Escultura['arco']>): void {
    this.marcando(a[0], () => { super.arco(...a); });
  }

  override perfil(...a: Parameters<Escultura['perfil']>): void {
    this.marcando(a[0], () => { super.perfil(...a); });
  }

  private marcando(cor: number, fazer: () => void): void {
    const de = this.uv.length;
    fazer();
    if (EH_PELO.has(cor)) for (let i = de; i < this.uv.length; i += 2) this.uv[i] = (this.uv[i] ?? 0) + 1;
  }
}

const peles = new Map<string, THREE.MeshStandardMaterial>();

/** A pele do Orango na aura do animal (null: em humano, o pelo só reflete a cor dele). Um programa para todas. */
export function peleDoOrango(animal: Animal | null): THREE.MeshStandardMaterial {
  const chave = animal ?? 'humano', feita = peles.get(chave);
  if (feita) return feita;
  const claro = new THREE.Color(0xe8742c), tom = claro.clone();
  if (animal) {
    const c = CORES_DA_AURA[animal];
    tom.lerp(new THREE.Color(c.cor).lerp(new THREE.Color(c.luz), 0.3), MISTURA);
  }
  const m = superficie.clone();
  m.name = `orango:${chave}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.reflexoDoPelo = { value: tom };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 reflexoDoPelo;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (vMapUv.x > .999) {
          float beira = pow(1. - saturate(dot(normal, geometryViewDir)), 1.8);
          vec3 chega = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          float claridade = dot(chega, vec3(.333)) / max(.02, dot(diffuseColor.rgb, vec3(.333)));
          outgoingLight += reflexoDoPelo * beira * min(1.4, claridade) * ${FORCA.toFixed(2)};
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'pele-do-orango';
  peles.set(chave, m);
  return m;
}

/** Veste o corpo inteiro com a pele da forma (o que não é a pele de fibras, como o pano e a aura, fica como está). */
export function vestirPele(raiz: THREE.Object3D, animal: Animal | null): void {
  const pele = peleDoOrango(animal);
  raiz.traverse((o) => { if (o instanceof THREE.Mesh && o.material === superficie) o.material = pele; });
}
