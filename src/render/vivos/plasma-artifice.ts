import { GAS } from '../movimento/gas-artifice';
import * as THREE from 'three';

/** Cada fragmento atravessa o gás do bocal até a face oposta do volume.
 * O ruído viaja no eixo do motor, inclusive quando a perna se inclina. */
export function criarPlasma(rei: boolean, fase: number) {
  const tempo = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { tempo, rei: { value: rei } },
    transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `
      varying vec3 inicio, rumo;
      void main() {
        inicio = position;
        // Câmera ortográfica. Desfaz também a escala longitudinal do empuxo.
        rumo = inverse(mat3(modelViewMatrix)) * vec3(0., 0., -1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 inicio, rumo;
      uniform float tempo;
      uniform bool rei;

      ${GAS}
      void main() {
        gl_FragColor = plasma(inicio, rumo, tempo, rei);
      }`,
  });
  return { material, tempo, fase };
}
