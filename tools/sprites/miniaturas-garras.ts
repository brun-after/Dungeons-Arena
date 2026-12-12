// Marco 61 (12/12/2026, D-223): as miniaturas das garras do Druida. As garras não têm ilustração 2D (o modelo é o 3D
// de render/vivos/armas-garras.ts), então o inventário fotografa esse mesmo modelo: a base, as quatro formas (o grau
// da forma muda o acento) e os três estilos (medieval como é, colorida mais viva, arcana com o brilho arcano).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ARMAS_GARRAS } from '../../src/render/vivos/armas-garras';
import { Kit } from '../../src/render/vivos/armas3d';

const GRAU_DA_FORMA: Readonly<Record<string, number>> = { comum: 0, epica: 3, lendaria: 4, ultima: 5 };

function noEstilo(g: THREE.Object3D, estilo: string): void {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    const m = o.material.clone();
    if (estilo === 'colorida') m.color.offsetHSL(0.02, 0.22, -0.04);
    if (estilo === 'arcana') { m.emissive.setHex(0x6a3fb0); m.emissiveIntensity = 0.32; }
    o.material = m;
  });
}

export function fotografoDeGarras() {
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
    const k = new Kit(GRAU_DA_FORMA[forma] ?? 0, 0x888888);
    const construtor = ARMAS_GARRAS[nome];
    if (!construtor) throw Error(nome);
    construtor(k);
    noEstilo(k.g, estilo);
    const grupo = new THREE.Group();
    grupo.add(k.g);
    // De lado e um pouco de cima: a manopla e as lâminas curvas aparecem inteiras.
    grupo.rotation.set(-0.35, 0.9, 0.5);
    cena.add(grupo);
    const caixa = new THREE.Box3().setFromObject(grupo);
    const centro = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3());
    const raio = Math.max(tam.x, tam.y) * 0.55;
    camera.left = camera.bottom = -raio; camera.right = camera.top = raio;
    camera.position.copy(centro); camera.position.z += Math.max(2, tam.z * 2);
    camera.updateProjectionMatrix();
    renderer.render(cena, camera);
    grupo.removeFromParent();
    return renderer.domElement.toDataURL('image/webp', 0.91);
  };
}
