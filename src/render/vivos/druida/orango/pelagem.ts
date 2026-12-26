// O pelo do Orango (26/12/2026, D-248): fios pintados (fios.ts), com um reflexo leve na beira, na cor do pelo misturada com a
// da aura da forma (prata azulado no lobo, vermelho no falcão, verde no cervo). O reflexo acompanha a luz do lugar: no
// escuro ele quase some, porque é reflexo, não brilho próprio.
// A mecha é uma lâmina curva de poucos triângulos: os fios dela e a ponta desfiada saem do shader. O que é pelo se sabe pela
// coordenada da textura (`DO_CORPO`, `DA_MECHA`), e assim o corpo segue sendo uma malha só por osso, com um material só.

import * as THREE from 'three';
import type { Animal } from '../../../../combat/druida/dados';
import { seg } from '../../sombrio-base';
import { Escultura, superficie } from '../escultura';
import { CORES_DA_AURA } from './aura';
import { fiosPintados } from './fios';
import { rostoPintado } from './rosto-pintura';
import { acaso } from './tecido';

/** Os tons do pelo, laranja queimado. */
// Mais claro e mais amarelo do que parece certo aqui: a luz do Mundo é fraca, e o laranja escuro nela vira vermelho.
export const PELO = [0xb35522, 0x98471a, 0xc4652c] as const;
/** O pelo na sombra, entre as pernas. */
export const PELO_FUNDO = 0x4a2110;
export const pelo = (i: number): number => PELO[i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
const EH_PELO: ReadonlySet<number> = new Set<number>([...PELO, PELO_FUNDO]);

/** Onde começa o u de cada parte: o pelo do corpo, a mecha e o rosto (a parte inteira só diz o que é). */
const DO_CORPO = 2, DA_MECHA = 10, DO_ROSTO = 20;
/** Quantos metros de pelo cabem numa volta da textura, e quantas pontas de fio há nela. */
const VOLTA_M = 0.3, PONTAS = 46;
/** Até esta largura, o traço de pelo é uma mecha; acima, é um volume do corpo. */
const MECHA_M = 0.04;

/** O quanto a cor da aura entra na mistura com a do pelo, e a força do reflexo. */
const MISTURA = 0.5, FORCA = 0.42;

type Ponto = Parameters<Escultura['arco']>[1];

/** A escultura do Orango: os volumes de pelo ganham os fios pintados, e as mechas viram lâminas. */
export class Pelagem extends Escultura {
  private mechas = 0;

  override arco(...a: Parameters<Escultura['arco']>): void {
    const [cor, de, meio, ate, largura, , ponta = 0] = a;
    if (!EH_PELO.has(cor)) { super.arco(...a); return; }
    if (largura < MECHA_M && ponta === 0) { this.mecha(cor, de, meio, ate, largura); return; }
    this.pintando(largura, Math.hypot(ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]), () => { super.arco(...a); });
  }

  override perfil(...a: Parameters<Escultura['perfil']>): void {
    if (EH_PELO.has(a[0])) this.pintando(0.14, 0.32, () => { super.perfil(...a); });
    else super.perfil(...a);
  }

  /** Uma folha contínua com a textura do rosto (rosto.ts): `ponto` dá o lugar e a coordenada de cada nó da grade. */
  folha(colunas: number, linhas: number, ponto: (i: number, j: number) => { p: Ponto; u: number; v: number }, paraCima: boolean): void {
    const inicio = this.posicoes.length / 3, passo = colunas + 1;
    for (let j = 0; j <= linhas; j++) for (let i = 0; i <= colunas; i++) {
      const { p, u, v } = ponto(i, j);
      this.posicoes.push(...p);
      this.uv.push(DO_ROSTO + Math.min(0.998, Math.max(0.002, u)), v);
      this.cores.push(1, 1, 1);
      if (i === colunas || j === linhas) continue;
      const q = inicio + j * passo + i, [b, c] = paraCima ? [q + 1, q + passo] : [q + passo, q + 1];
      this.indices.push(q, b, c, b, q + passo + 1, c);
    }
  }

  /** Um volume do corpo: quantas voltas da textura cabem em torno dele e ao longo dele. */
  private pintando(raio: number, compr: number, fazer: () => void): void {
    const de = this.uv.length, voltas = Math.max(1, Math.round(raio * Math.PI * 2 / VOLTA_M));
    fazer();
    for (let i = de; i < this.uv.length; i += 2) {
      this.uv[i] = DO_CORPO + (this.uv[i] ?? 0) * voltas;
      this.uv[i + 1] = (this.uv[i + 1] ?? 0) * compr / VOLTA_M;
    }
  }

  /** A mecha: uma lâmina que segue a curva, abaulada, virada para o lado em que a curva se estufa. */
  private mecha(cor: number, de: Ponto, meio: Ponto, ate: Ponto, largura: number): void {
    const a = new THREE.Vector3(...de), b = new THREE.Vector3(...meio), c = new THREE.Vector3(...ate);
    const eixo = c.clone().sub(a), fora = b.clone().sub(a.clone().add(c).multiplyScalar(0.5));
    const curva = new THREE.QuadraticBezierCurve3(a, b, c), p = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3(), lado = new THREE.Vector3();
    fora.addScaledVector(eixo, -fora.dot(eixo) / Math.max(1e-6, eixo.lengthSq()));
    if (fora.lengthSq() < 1e-8) fora.set(0, 0, 1);
    const n = this.mechas++, tinta = new THREE.Color(cor).multiplyScalar(0.93 + 0.14 * acaso(n * 3 + 1));
    const linhas = seg(4, 2), meia = largura * 1.65, inicio = this.posicoes.length / 3, desliza = acaso(n * 7 + 2);
    for (let i = 0; i <= linhas; i++) {
      const k = i / linhas;
      curva.getPoint(k, p);
      curva.getTangent(k, t);
      o.copy(fora).addScaledVector(t, -fora.dot(t)).normalize();
      lado.crossVectors(o, t);
      const w = meia * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, k * 1.15))) * (1 - 0.3 * k * k), luz = 0.76 + 0.28 * k;
      for (const x of [-1, 0, 1]) {
        const funda = x === 0 ? 0 : -0.32 * w;
        this.posicoes.push(p.x + lado.x * x * w + o.x * funda, p.y + lado.y * x * w + o.y * funda, p.z + lado.z * x * w + o.z * funda);
        this.uv.push(DA_MECHA + desliza + (x * w) / VOLTA_M, k);
        this.cores.push(tinta.r * luz, tinta.g * luz, tinta.b * luz);
        if (i === linhas || x === 1) continue;
        const q = inicio + i * 3 + x + 1;
        this.indices.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
      }
    }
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
    s.uniforms.fiosDoPelo = { value: fiosPintados() };
    s.uniforms.pinturaDoRosto = { value: rostoPintado() };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 reflexoDoPelo;\nuniform sampler2D fiosDoPelo, pinturaDoRosto;')
      .replace('#include <map_fragment>', /* glsl */ `
        bool ehRosto = vMapUv.x > 19., ehPelo = vMapUv.x > 1.5 && !ehRosto, ehMecha = ehPelo && vMapUv.x > 9.;
        vec3 fio = texture2D(fiosDoPelo, vec2(vMapUv.x, vMapUv.y * (ehMecha ? .55 : 1.)), -.8).rgb;
        // A ponta desfiada: cada fio da mecha acaba num comprimento. De longe, os fios se juntam em pontas mais largas, para
        // o pelo continuar desfiado onde um fio não chega a um pixel.
        float deFio = vMapUv.x * ${PONTAS.toFixed(1)};
        deFio /= fwidth(deFio) > .42 ? 3. : 1.;
        float afina = abs(fract(deFio) - .5) * 2.;
        float ate = mix(.5, 1., fract(sin(floor(deFio) * 91.73) * 4375.85)) - .42 * afina * afina;
        if (ehMecha && vMapUv.y > ate) discard;
        vec3 pele = texture2D(pinturaDoRosto, vec2(vMapUv.x - 20., vMapUv.y)).rgb;
        diffuseColor.rgb *= ehRosto ? pele : ehPelo ? fio * 1.06 : texture2D(map, vMapUv).rgb;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // O relevo dos fios e das rugas, pela claridade da pintura.
        vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
        float det = dot(dx, r1) * faceDirection;
        vec2 dh = ehRosto ? vec2(dFdx(pele.g), dFdy(pele.g)) * .0025 : vec2(dFdx(fio.g), dFdy(fio.g)) * .0045;
        if (ehPelo || ehRosto) normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (ehPelo) {
          float beira = pow(1. - saturate(dot(normal, geometryViewDir)), 1.8);
          vec3 chega = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          float claridade = dot(chega, vec3(.333)) / max(.02, dot(diffuseColor.rgb, vec3(.333)));
          outgoingLight += reflexoDoPelo * beira * min(1.4, claridade) * ${FORCA.toFixed(2)};
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'pele-do-orango:rosto';
  peles.set(chave, m);
  return m;
}

/** Veste o corpo inteiro com a pele da forma (o que não é a pele de fibras, como o pano e a aura, fica como está). */
export function vestirPele(raiz: THREE.Object3D, animal: Animal | null): void {
  const pele = peleDoOrango(animal);
  raiz.traverse((o) => { if (o instanceof THREE.Mesh && o.material === superficie) o.material = pele; });
}
