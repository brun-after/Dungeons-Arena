// Marco 63 (23/12/2026, D-236): as miniaturas dos Núcleos do Artífice. Como as garras do Druida, eles não têm ilustração
// 2D: o inventário fotografa o mesmo modelo que flutua ao lado dele (render/vivos/nucleos-do-artifice.ts), nas quatro
// formas (o grau da forma muda o acento) e nos três estilos. Quem chama é tools/sprites/gerar-miniaturas-nucleos.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Kit } from '../../src/render/vivos/armas3d';
import { ARMAS_NUCLEOS } from '../../src/render/vivos/nucleos-do-artifice';

const GRAU_DA_FORMA: Readonly<Record<string, number>> = { comum: 0, epica: 3, lendaria: 4, ultima: 5 };
const ACENTOS = [0x888888, 0x2ecc71, 0x3498db, 0x9b59b6, 0xf39c12, 0xff4d6d] as const;

function noEstilo(g: THREE.Object3D, estilo: string): void {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    const m = o.material.clone();
    if (estilo === 'colorida') m.color.offsetHSL(0.02, 0.22, 0.02);
    if (estilo === 'arcana' && m.emissiveIntensity < 0.5) { m.emissive.setHex(0x6a3fb0); m.emissiveIntensity = 0.3; }
    o.material = m;
  });
}

export const NOMES = Object.keys(ARMAS_NUCLEOS);
export const FORMAS = Object.keys(GRAU_DA_FORMA);
export const ESTILOS = ['colorida', 'medieval', 'arcana'];

export function fotografoDeNucleos() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(320, 320, false);
  renderer.setClearColor(0, 0);
  const cena = new THREE.Scene();
  const sala = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(sala, 0.04).texture;
  sala.dispose();
  pmrem.dispose();
  cena.add(new THREE.HemisphereLight(0xfff3db, 0x797386, 2));
  for (const [x, y, z, intensidade] of [[-3, 5, 6, 2.3], [4, 3, -3, 2.1], [4, 0, 4, 0.9]] as const) {
    const luz = new THREE.DirectionalLight(0xffefda, intensidade);
    luz.position.set(x, y, z);
    cena.add(luz);
  }
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 1000);
  return (nome: string, forma: string, estilo: string): string => {
    const grau = GRAU_DA_FORMA[forma] ?? 0, k = new Kit(grau, ACENTOS[grau] ?? 0x888888);
    ARMAS_NUCLEOS[nome]?.(k);
    noEstilo(k.g, estilo);
    const grupo = new THREE.Group();
    grupo.add(k.g);
    grupo.rotation.set(0.42, 0.55, 0.12);
    cena.add(grupo);
    const caixa = new THREE.Box3().setFromObject(grupo);
    const centro = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3());
    const raio = Math.max(tam.x, tam.y) * 0.55;
    camera.left = camera.bottom = -raio; camera.right = camera.top = raio;
    camera.position.copy(centro); camera.position.z += Math.max(2, tam.z * 2);
    camera.updateProjectionMatrix();
    renderer.render(cena, camera);
    grupo.removeFromParent();
    return renderer.domElement.toDataURL('image/webp', 0.88);
  };
}
