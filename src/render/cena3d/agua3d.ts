// A água na cena 3D (12/12/2026). O chão assado já tem a cor da água; aqui vai por cima, colada nos cantos do relevo,
// o brilho que corre devagar (na cena 2D, os riscos claros que balançam, render/terreno.ts): duas ondas cruzadas pela
// posição no mundo e pelo tempo, mais fortes onde se somam, em mistura aditiva. Uma malha por região, um material para
// todas, sem escrever profundidade.

import * as THREE from 'three';
import { parar } from './parados';
import type { Fase } from '../../world/fase';
import { tipoEm } from '../../world/fase';
import { relevoDaFase } from '../relevo-tela';
import { cantosDe } from './chao3d';
import { unidadesPorNivel } from './escala';

/** Quanto a película fica acima do chão (unidades): sem brigar com ele na profundidade. */
const ACIMA = 0.015;

const tempo = { value: 0 };
let material: THREE.ShaderMaterial | null = null;

export function materialDaAgua(): THREE.ShaderMaterial {
  material ??= new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vMundo;
      void main() {
        vec4 m = modelMatrix * vec4(position, 1.0);
        vMundo = m.xyz;
        gl_Position = projectionMatrix * viewMatrix * m;
      }`,
    fragmentShader: `
      uniform float uTempo;
      varying vec3 vMundo;
      void main() {
        vec2 p = vMundo.xz;
        // Riscos curtos e finos, como os da cena 2D: uma onda estreita ao longo de um eixo, cortada por outra larga.
        float risco = smoothstep(0.93, 1.0, sin(p.x * 6.5 + p.y * 2.2 + uTempo * 1.7));
        float trecho = smoothstep(0.35, 0.95, sin(p.x * 1.1 - p.y * 4.3 + uTempo * 0.9) * 0.5 + 0.5);
        float fundo = sin((p.x + p.y) * 0.8 - uTempo * 0.6) * 0.5 + 0.5;
        float brilho = risco * trecho * (0.55 + 0.45 * fundo);
        gl_FragColor = vec4(vec3(0.78, 0.9, 1.0) * (brilho * 0.6 + 0.025 * fundo), 1.0);
      }`,
  });
  return material;
}

export interface Agua3d {
  destruir: () => void;
}

/** A película da água da fase (null: sem água). */
export function criarAgua3d(pai: THREE.Object3D, fase: Fase, pxPorNivel: number): Agua3d | null {
  const relevo = relevoDaFase(fase);
  const u = unidadesPorNivel(pxPorNivel);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let y = 0; y < fase.altura; y++) {
    for (let x = 0; x < fase.largura; x++) {
      if (tipoEm(fase, x, y) !== 'agua') continue;
      const [no, ne, se, so] = cantosDe(relevo, x, y);
      const base = pos.length / 3;
      pos.push(x, no * u + ACIMA, y, x + 1, ne * u + ACIMA, y, x + 1, se * u + ACIMA, y + 1, x, so * u + ACIMA, y + 1);
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  if (pos.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const malha = new THREE.Mesh(g, materialDaAgua());
  malha.name = 'agua-3d';
  malha.renderOrder = 1;
  // O relógio da onda, uma vez por quadro (o mesmo uniforme em todas as regiões).
  malha.onBeforeRender = () => {
    tempo.value = (performance.now() / 1000) % 10000;
  };
  pai.add(parar(malha));
  return {
    destruir: () => {
      pai.remove(malha);
      g.dispose();
    },
  };
}
