// A aura dos animais do Orango (26/12/2026, D-248). Na skin Orango o Druida não vira o bicho: ele é um orangotango que
// luta com a aura dele. Cada animal tem uma cor só, e o mesmo desenho de luz serve para tudo o que é aura:
//   - a `figura` (a garra, a cabeça do lobo, as asas, a galhada): a borda acesa e o miolo translúcido, com fios de luz
//     subindo por dentro;
//   - o `halo` em volta do corpo: só as faces de trás de uma casca maior que ele, que a silhueta tapa no meio.
// As cores ficam aqui (`CORES_DA_AURA`) e valem também para os efeitos dos golpes (vfx/aura-do-orango.ts).

import * as THREE from 'three';
import type { Animal } from '../../../../combat/druida/dados';
import { ehDoOrango, SKIN_ORANGO } from './skin';

export interface CorDaAura {
  /** O miolo, a borda acesa e o quanto a aura cobre o que está atrás (0 só soma luz, 1 tapa). */
  cor: number;
  luz: number;
  cobre: number;
  /** A rampa dos efeitos dos golpes, do escuro ao claro. */
  rampa: readonly number[];
}

/** O urso laranja, o lobo prata azulado, o falcão vermelho, o cervo verde, o corvo negro; o sapo turquesa e o tatu dourado. */
export const CORES_DA_AURA: Readonly<Record<Animal, CorDaAura>> = {
  urso: { cor: 0xff6a08, luz: 0xffb347, cobre: 0.8, rampa: [0x2c0d02, 0xb8430a, 0xff8a1e, 0xffe0a0] },
  lobo: { cor: 0x6f9ad0, luz: 0xdcebff, cobre: 0.8, rampa: [0x0e1626, 0x4a6c9a, 0xa8c8ec, 0xf4faff] },
  falcao: { cor: 0xe81c28, luz: 0xff7a5c, cobre: 0.8, rampa: [0x2a0306, 0xa80e1c, 0xff3a3a, 0xffc0a8] },
  cervo: { cor: 0x28b852, luz: 0xa8ff9a, cobre: 0.8, rampa: [0x052010, 0x1a8040, 0x58d878, 0xe0ffd0] },
  revoada: { cor: 0x0a0810, luz: 0x4c4068, cobre: 1, rampa: [0x050308, 0x15111d, 0x2f2842, 0x8d84a6] },
  sapo: { cor: 0x10b0a0, luz: 0x9affea, cobre: 0.8, rampa: [0x021c1c, 0x0c7470, 0x30d0c0, 0xd0fff6] },
  tatu: { cor: 0xd89a10, luz: 0xffe07a, cobre: 0.8, rampa: [0x241804, 0x8a6008, 0xe8b830, 0xfff4c0] },
};

/** O tom do animal astral (a corrida e o salto) de quem está neste modelo: o do Orango é o da aura dele. */
export function tomAstral(modelo: string, animal: Animal): number | undefined {
  if (modelo !== `skin:${SKIN_ORANGO}` && !ehDoOrango(modelo)) return undefined;
  const c = CORES_DA_AURA[animal];
  return animal === 'revoada' ? c.luz : c.rampa[2];
}

const VERTICE = /* glsl */ `
  uniform float tempo, chama, halo;
  varying vec3 vNormal, vOlho, vLocal;
  varying float vTraco;
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    vec3 objectNormal = normal;
    vec3 transformed = position;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    vLocal = position;
    vTraco = dot(color, vec3(.2126, .7152, .0722));
    // As línguas da aura: a casca incha e escorre para cima, mais onde a superfície já olha para o alto.
    vec3 n = normalize(mat3(modelMatrix) * objectNormal);
    float lado = length(modelMatrix[1].xyz);
    vec3 f = position * mix(1., .42, halo);
    float onda = 0.5 + 0.5 * sin(f.y * 17. - tempo * 5.2 + f.x * 21. + sin(f.z * 19. + tempo * 2.1) * 1.6);
    vec4 mundo = modelMatrix * vec4(transformed, 1.);
    mundo.xyz += (n * .35 + vec3(0., 1., 0.) * smoothstep(-.35, 1., n.y)) * onda * chama * lado;
    vec4 vista = viewMatrix * mundo;
    vNormal = mat3(viewMatrix) * n;
    vOlho = isOrthographic ? vec3(0., 0., 1.) : -vista.xyz;
    gl_Position = projectionMatrix * vista;
  }`;

const FRAGMENTO = /* glsl */ `
  uniform float tempo, opacidade, halo, cobre, tracos;
  uniform vec3 cor, luz;
  varying vec3 vNormal, vOlho, vLocal;
  varying float vTraco;
  void main() {
    float frente = abs(dot(normalize(vNormal), normalize(vOlho)));
    float borda = 1. - frente;
    float fio = smoothstep(.72, 1., sin(vLocal.y * 26. + vLocal.x * 13. - tempo * 6. + sin(vLocal.z * 17. + tempo * 1.7) * 2.2));
    vec3 tom;
    float a;
    if (halo > .5) {
      // A casca some na beira dela: o que se vê é um clarão macio em volta da silhueta.
      float sopro = .5 + .5 * sin(vLocal.y * 5. + vLocal.x * 4. - tempo * 2.6 + sin(vLocal.z * 5. + tempo) * 1.4);
      a = pow(smoothstep(.05, .9, frente), 1.5) * (.6 + .4 * sopro);
      tom = mix(cor, luz, .22 * sopro);
    } else {
      float acesa = pow(smoothstep(.18, 1., borda), 1.5);
      a = .3 + .62 * acesa + .16 * fio;
      tom = mix(cor * (.62 + .38 * frente), luz, min(1., acesa * .9 + .3 * fio));
      if (tracos > .5) {
        // Os traços da cabeça esculpida: os dentes e o focinho claros acendem; o nariz, a boca e o olho escurecem.
        float claro = smoothstep(.1, .85, vTraco), escuro = smoothstep(.02, .004, vTraco);
        tom = mix(mix(tom, luz, claro * .85), cor * .12, escuro);
        a = max(a, .3 + .55 * claro + .5 * escuro);
      }
    }
    gl_FragColor = vec4(tom, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    a = min(1., a) * opacidade;
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * cobre);
  }`;

/**
 * Um material só para todas as auras (um programa de vídeo): a cor, o halo e a chama são uniformes. A mistura é
 * pré-multiplicada, então a mesma conta soma luz (as auras claras) ou tapa o fundo (a negra). O relógio e a opacidade
 * entram na hora do desenho, também nas cópias que a cena 3D faz de quem está meio transparente.
 */
export class MaterialDeAura extends THREE.ShaderMaterial {
  constructor() {
    super({
      vertexColors: true, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        tempo: { value: 0 }, chama: { value: 0.03 }, opacidade: { value: 1 }, halo: { value: 0 }, cobre: { value: 0.5 }, tracos: { value: 0 },
        cor: { value: new THREE.Color() }, luz: { value: new THREE.Color() },
      },
    });
  }

  private uniforme(nome: string): THREE.IUniform {
    return this.uniforms[nome] as THREE.IUniform;
  }

  /** A cor do animal e o papel (a figura ou o halo). */
  pintar(c: CorDaAura, o: { halo?: boolean; chama?: number; opacidade?: number; tracos?: boolean } = {}): this {
    (this.uniforme('cor').value as THREE.Color).setHex(c.cor);
    (this.uniforme('luz').value as THREE.Color).setHex(c.luz);
    // O halo soma mais luz que a figura: ele fica atrás do corpo, sem camadas umas sobre as outras.
    this.uniforme('cobre').value = o.halo ? c.cobre * (c.cobre < 1 ? 0.6 : 1) : c.cobre;
    this.uniforme('halo').value = o.halo ? 1 : 0;
    this.uniforme('chama').value = o.chama ?? 0.03;
    this.uniforme('tracos').value = o.tracos ? 1 : 0;
    this.side = o.halo ? THREE.BackSide : THREE.FrontSide;
    this.opacity = o.opacidade ?? 1;
    this.userData.aura = true;
    return this;
  }

  override onBeforeRender(): void {
    this.uniforme('tempo').value = (performance.now() / 1000) % 600;
    this.uniforme('opacidade').value = this.opacity;
    this.uniformsNeedUpdate = true;
  }
}

const guardados = new Map<string, MaterialDeAura>();

/** O material da aura do animal: a figura (o golpe, as asas), a cabeça com os traços dela, ou o halo em volta do corpo. Um por cor na página. */
export function aura(animal: Animal, papel: 'figura' | 'halo' | 'cabeca' | 'molde' = 'figura'): MaterialDeAura {
  const chave = `${animal}:${papel}`;
  let m = guardados.get(chave);
  if (!m) {
    const halo = papel === 'halo';
    m = new MaterialDeAura().pintar(CORES_DA_AURA[animal], halo ? { halo, chama: 0.26, opacidade: animal === 'revoada' ? 0.92 : 0.62 } : { tracos: papel === 'cabeca', chama: papel === 'figura' ? 0.03 : 0 });
    // O molde só marca a profundidade: por cima dele, da cabeça de luz se vê só a camada da frente. Os dois ficam sem a
    // chama, para os pontos caírem exatamente no mesmo lugar.
    if (papel === 'molde') { m.colorWrite = false; m.depthWrite = true; }
    m.name = `aura:${chave}`;
    guardados.set(chave, m);
  }
  return m;
}

/** As asas de fadinha dos miniorangos: pálidas, com a beira acesa. */
export function vidroDeFada(): MaterialDeAura {
  let m = guardados.get('fada');
  if (!m) {
    m = new MaterialDeAura().pintar({ cor: 0x9a86d8, luz: 0xf4ecff, cobre: 0.45, rampa: [] }, { chama: 0 });
    m.side = THREE.DoubleSide;
    m.name = 'aura:fada';
    guardados.set('fada', m);
  }
  return m;
}

/** É uma malha de aura? As passadas por cima do ator (o contorno, a tinta, o piscar) não a redesenham. */
export const ehAura = (m: THREE.Mesh): boolean => !Array.isArray(m.material) && m.material.userData.aura === true;
