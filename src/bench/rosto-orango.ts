// O rosto do Orango de perto (26/12/2026, D-248): ?bench=druida&orango&so=rosto. A cabeça sozinha, de vários lados e com a
// boca aberta, na mesma luz do palco. Só leitura.

import * as THREE from 'three';
import { cabecaDoOrango } from '../render/vivos/druida/orango/corpo';
import { vestirPele } from '../render/vivos/druida/orango/pelagem';

export function mostrarRosto(raiz: HTMLElement, lado: number): void {
  const palco = new THREE.WebGLRenderer({ antialias: true });
  palco.setSize(lado * 4, lado);
  palco.toneMapping = THREE.ACESFilmicToneMapping;
  palco.toneMappingExposure = 1.2;
  palco.autoClear = false;
  const cena = new THREE.Scene(), camera = new THREE.OrthographicCamera(-0.24, 0.24, 0.34, -0.14, 0.01, 4);
  cena.background = new THREE.Color(0x2a2830);
  cena.add(new THREE.HemisphereLight(0x8a96b0, 0x1a1410, 0.9));
  const sol = new THREE.DirectionalLight(0xffe2bd, 2.6);
  sol.position.set(-1.2, 1.8, 2);
  cena.add(sol);
  camera.position.set(0, 0, 2);
  const cabeca = new THREE.Group(), queixo = new THREE.Group();
  queixo.position.set(0, 0.07, 0.06);
  cabeca.add(queixo);
  cabecaDoOrango(cabeca, queixo);
  vestirPele(cabeca, null);
  cena.add(cabeca);
  palco.setScissorTest(true);
  for (const [i, [giro, inclina, boca]] of ([[0, 0, 0], [0.65, 0, 0], [1.5, 0, 0], [0.4, 0.5, 0.5]] as const).entries()) {
    cabeca.rotation.set(inclina, giro, 0);
    queixo.rotation.x = boca;
    palco.setViewport(i * lado, 0, lado, lado);
    palco.setScissor(i * lado, 0, lado, lado);
    palco.clear();
    palco.render(cena, camera);
  }
  const imagem = new Image();
  imagem.src = palco.domElement.toDataURL();
  raiz.replaceChildren(imagem);
  let triangulos = 0;
  cabeca.traverse((o) => { if (o instanceof THREE.Mesh) triangulos += ((o as THREE.Mesh).geometry.index?.count ?? 0) / 3; });
  console.info(`rosto: ${String(triangulos)} triângulos na cabeça`);
  palco.dispose();
}
