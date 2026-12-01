import * as THREE from 'three';

export function cameraDoRetrato(alto: number, aspecto: number, ataque: boolean): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(22, aspecto, 0.1, 60);
  const distancia = alto * (ataque ? 1.95 : 1.5) / (2*Math.tan(THREE.MathUtils.degToRad(11)));
  camera.position.set(0, alto*0.78, distancia);
  camera.lookAt(0, alto*(ataque ? 0.68 : 0.56), 0);
  return camera;
}
