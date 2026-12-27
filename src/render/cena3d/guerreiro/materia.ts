// A matéria das posturas do Guerreiro (26/12/2026, D-254): do que são feitos o rastro, a lâmina tomada, os escudos e as
// ondas, uma para cada elemento. Uma função só no shader (o tecido e a tinta), com o jeito de cada elemento em números: o
// fogo sobe em línguas, o gelo quebra em facetas, o raio salta de um desenho para outro, as trevas fecham a luz. Nada de
// contorno nem de linha fina: tudo sai do ruído, como a fumaça da ira (fumaca-ira.ts).

import * as THREE from 'three';
import type { PontaElemental } from '../../../progression/vinculo';
import { RUIDO } from '../chao-elemental3d-shaders';

export type MateriaMarcial = PontaElemental | 'ira';

interface Jeito {
  escura: number;
  cor: number;
  luz: number;
  /** 0: fumaça que cobre; 1: luz que soma. */
  brilho: number;
  /** 0: nuvem; 1: fios. */
  fios: number;
  /** Quanto corre por segundo e o tamanho do desenho. */
  fluxo: number;
  grao: number;
  /** Quanto quebra em facetas, quanto salta no tempo e quanto se retorce. */
  faceta: number;
  salto: number;
  torce: number;
  /** A subida do que se solta (células por segundo; negativa: cai). */
  sobe: number;
}

export const JEITOS: Readonly<Record<MateriaMarcial, Jeito>> = {
  fisico: { escura: 0x2c241f, cor: 0xb39a7c, luz: 0xfff0cf, brilho: 0.4, fios: 0.55, fluxo: 1.4, grao: 1.15, faceta: 0.1, salto: 0, torce: 0.7, sobe: 0.1 },
  fogo: { escura: 0x3c0a04, cor: 0xf4520f, luz: 0xffdf7e, brilho: 0.95, fios: 0.35, fluxo: 2.6, grao: 1.35, faceta: 0, salto: 0, torce: 1.1, sobe: 0.62 },
  gelo: { escura: 0x1d4a78, cor: 0x6cc3f4, luz: 0xf4fdff, brilho: 0.6, fios: 0.3, fluxo: 0.35, grao: 1.5, faceta: 0.85, salto: 0, torce: 0.35, sobe: -0.12 },
  raio: { escura: 0x33287c, cor: 0xf0c23a, luz: 0xfffde4, brilho: 1, fios: 1, fluxo: 0.8, grao: 1.25, faceta: 0, salto: 1, torce: 1.3, sobe: 0.05 },
  veneno: { escura: 0x0e2c12, cor: 0x4cc23c, luz: 0xe2ff82, brilho: 0.35, fios: 0.1, fluxo: 0.7, grao: 1.1, faceta: 0.15, salto: 0, torce: 1.2, sobe: 0.16 },
  psiquico: { escura: 0x3a0f5c, cor: 0xd45cf2, luz: 0xffe2ff, brilho: 0.8, fios: 0.45, fluxo: 0.9, grao: 0.85, faceta: 0, salto: 0, torce: 1.6, sobe: 0.2 },
  terra: { escura: 0x33210f, cor: 0x9a6a37, luz: 0xf1cf94, brilho: 0.08, fios: 0.05, fluxo: 0.5, grao: 1.5, faceta: 0.6, salto: 0, torce: 0.6, sobe: -0.25 },
  trevas: { escura: 0x09040f, cor: 0x4d1c86, luz: 0xbd8cff, brilho: 0.2, fios: 0.45, fluxo: 0.8, grao: 1.05, faceta: 0, salto: 0, torce: 1.7, sobe: 0.3 },
  sagrado: { escura: 0x7a4c10, cor: 0xf6bf4c, luz: 0xfffbe2, brilho: 0.95, fios: 0.4, fluxo: 0.9, grao: 0.95, faceta: 0.1, salto: 0, torce: 0.5, sobe: 0.4 },
  vento: { escura: 0x2b6660, cor: 0x9adfd0, luz: 0xf6fffc, brilho: 0.45, fios: 0.6, fluxo: 2.4, grao: 0.9, faceta: 0, salto: 0, torce: 0.9, sobe: 0.18 },
  ira: { escura: 0x210003, cor: 0xc8100a, luz: 0xff8a52, brilho: 0.55, fios: 0.3, fluxo: 2, grao: 1.2, faceta: 0, salto: 0, torce: 1.2, sobe: 0.5 },
};
const NOMES = Object.keys(JEITOS) as MateriaMarcial[];
export const indiceDaMateria = (m: MateriaMarcial): number => Math.max(0, NOMES.indexOf(m));

const N = NOMES.length;
/** A cor já como ela sai na tela: o desenho mistura no espaço da saída, sem converter de novo. */
const naTela = (hex: number) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
const jeitos = Object.values(JEITOS);

/** O relógio do shader (segundos) e a luz do lugar (1 de dia; a noite escurece o que não brilha), um só para a cena. */
export interface Relogio { uT: { value: number }; uDia: { value: number } }

const PALETA = {
  uEscura: { value: jeitos.map((j) => naTela(j.escura)) },
  uCor: { value: jeitos.map((j) => naTela(j.cor)) },
  uClara: { value: jeitos.map((j) => naTela(j.luz)) },
  uJeito: { value: jeitos.map((j) => new THREE.Vector4(j.brilho, j.fios, j.fluxo, j.grao)) },
  uQuebra: { value: jeitos.map((j) => new THREE.Vector4(j.faceta, j.salto, j.torce, j.sobe)) },
};

export const DECLARA = `
  uniform float uT, uDia;
  uniform vec3 uEscura[${N}], uCor[${N}], uClara[${N}];
  uniform vec4 uJeito[${N}], uQuebra[${N}];
`;

export const MATERIA = `
  ${DECLARA}
  ${RUIDO}
  // x: quanto há de matéria no ponto; y: quão quente ela está (da tinta escura à luz).
  vec2 tecido(vec2 p, int m, float s) {
    vec4 j = uJeito[m], k = uQuebra[m];
    float t = mix(uT, floor(uT * 14.0) * 1.73, k.y);
    vec2 q = p * j.w + vec2(s * 17.3, s * 7.9 - t * j.z);
    float a = fbm(q);
    float b = fbm(q * 1.55 + (a - .5) * k.z * 2.6 + vec2(3.1, t * j.z * .35));
    float crista = 1.0 - abs(2.0 * b - 1.0);
    float nuvem = smoothstep(.27, .74, b);
    float fio = pow(crista, 3.0 + 10.0 * j.y);
    float faceta = floor(b * 7.0) / 7.0 + .28 * step(.86, crista);
    float d = mix(mix(nuvem, fio, j.y), smoothstep(.3, .8, faceta), k.x);
    return vec2(d, mix(mix(a, b, .6), crista, .35 + .4 * j.y));
  }
  // A cor já com o peso dela (premultiplicada): a fumaça cobre o que está atrás e a luz soma.
  vec4 tinta(int m, float quanto, float quente) {
    float brilho = uJeito[m].x;
    vec3 cor = mix(uEscura[m], uCor[m], smoothstep(.12, .58, quente));
    cor = mix(cor, uClara[m], smoothstep(.62, 1.02, quente));
    float aceso = brilho * smoothstep(.3, .95, quente);
    quanto = clamp(quanto, 0.0, 1.0);
    return vec4(cor * quanto * mix(uDia, 1.18, aceso), quanto * mix(.96, .34, aceso));
  }
`;

/** Os materiais deste desenho: a mesma mistura premultiplicada, sem escrever profundidade. */
export function materialMarcial(relogio: Relogio, vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...PALETA, uT: relogio.uT, uDia: relogio.uDia, ...uniforms }, vertexShader, fragmentShader,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}
