// O Orango em humano (26/12/2026, D-248): as mesmas peças do corpo das formas (corpo.ts), presas aos ossos do Druida, que
// segue com todos os gestos dele (andar, golpear, lançar, montar, saltar). O corpo do rig fica escondido. A postura
// (ossos.ts) dá as proporções do orangotango: as pernas curtas, os ombros largos, os braços compridos e a corcunda.

import * as THREE from 'three';
import { Corpo, V, type Ossos, type PecaSombria } from '../../sombrio-base';
import { superficie, ventoso, type Anel } from '../../skin-pano';
import type { Postura } from '../ossos';
import { grupoNaFrente } from '../frente';
import { ancaDoOrango, antebracoDoOrango, bracoDoOrango, cabecaDoOrango, canelaDoOrango, coxaDoOrango, maoDoOrango, panoDaArvore, peDoOrango, troncoDoOrango } from './corpo';
import { MEDIDAS } from './medidas';
import { vestirPele } from './pelagem';
import { mantoDoOrango, tabardoDoOrango } from './roupas';

const PERNA = 0.56, OMBROS = 1.2, ABRE = 0.16;
export const POSTURA_DO_ORANGO: Postura = {
  ossos: {
    spine_01: { giro: [0.12, 0, 0] }, spine_02: { giro: [0.06, 0, 0] }, spine_03: { escala: OMBROS }, neck_01: { giro: [-0.3, 0, 0], escala: 1 / OMBROS },
    upperarm_l: { giro: [0, 0, 0], escala: 1.02 }, upperarm_r: { giro: [0, 0, 0], escala: 1.02 },
    // As pernas abertas, com os joelhos para fora: o vão entre elas aparece mesmo com o pelo.
    thigh_l: { giro: [0, 0, -ABRE], escala: PERNA }, thigh_r: { giro: [0, 0, ABRE], escala: PERNA },
    foot_l: { giro: [0, 0, ABRE * 0.6] }, foot_r: { giro: [0, 0, -ABRE * 0.6] },
  },
  desce: 0.4,
};

/** Um grupo em `de` cujo -y vai até `ate` e cujo +z fica o mais perto possível de `frente` (mundo). */
function aoLongoDoOsso(c: Corpo, de: THREE.Vector3, ate: THREE.Vector3, frente: THREE.Vector3): THREE.Group {
  const g = grupoNaFrente(c, de);
  const y = de.clone().sub(ate).normalize();
  const z = frente.clone().addScaledVector(y, -frente.dot(y)).normalize();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  return g;
}

export function vesteDoOrango(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), extras: THREE.Object3D[] = [];
  const base = grupoNaFrente(c, c.p('pelvis'));
  const frente = V(0, 0, 1).applyQuaternion(base.quaternion), lateral = V(1, 0, 0).applyQuaternion(base.quaternion);
  const preso = (osso: string, g: THREE.Group, montar: (g: THREE.Group) => void) => {
    montar(g);
    vestirPele(g, null);
    c.prender(osso, g, extras);
  };
  // A bacia, com a saia de tiras; o tronco vai da bacia ao pescoço e segue o peito.
  preso('pelvis', base, (g) => { ancaDoOrango(g); const saia = new THREE.Group(); saia.position.set(0, 0.02, 0.17); tabardoDoOrango(saia); g.add(saia); });
  const pescoco = c.p('neck_01');
  const tronco = aoLongoDoOsso(c, pescoco, c.p('pelvis'), frente);
  const alto = pescoco.distanceTo(c.p('pelvis')) / c.u;
  preso('spine_02', tronco, (g) => {
    // As peças do tronco nascem na bacia e sobem: o grupo está no pescoço.
    const corpo = new THREE.Group();
    corpo.position.y = -alto;
    corpo.scale.y = alto / (MEDIDAS.tronco + 0.02);
    troncoDoOrango(corpo);
    g.add(corpo);
    const manto = new THREE.Group();
    manto.position.y = -MEDIDAS.tronco - 0.01;
    mantoDoOrango(manto);
    g.add(manto);
  });
  preso('Head', grupoNaFrente(c, pescoco.clone().addScaledVector(frente, 0.05 * c.u)), (g) => { cabecaDoOrango(g); });
  for (const s of ['l', 'r'] as const) {
    const osso = (n: string) => c.p(`${n}_${s}`);
    const lado = osso('upperarm').sub(c.p('pelvis')).dot(lateral) > 0 ? 1 : -1;
    const trecho = (de: string, ate: string) => osso(de).distanceTo(osso(ate)) / c.u;
    preso(`upperarm_${s}`, aoLongoDoOsso(c, osso('upperarm'), osso('lowerarm'), frente), (g) => { bracoDoOrango(g, lado, trecho('upperarm', 'lowerarm')); });
    preso(`lowerarm_${s}`, aoLongoDoOsso(c, osso('lowerarm'), osso('hand'), frente), (g) => { antebracoDoOrango(g, trecho('lowerarm', 'hand')); });
    // A mão: os dedos seguem o osso do meio e a palma, o lado do polegar (do mínimo ao indicador).
    const y = osso('hand').sub(osso('middle_01')).normalize();
    const polegar = osso('index_01').sub(osso('pinky_01'));
    const x = polegar.multiplyScalar(-lado).addScaledVector(y, polegar.dot(y) * lado).normalize();
    preso(`hand_${s}`, aoLongoDoOsso(c, osso('hand'), osso('middle_01'), x.clone().cross(y)), (g) => { maoDoOrango(g, lado, 0.75); });
    preso(`thigh_${s}`, aoLongoDoOsso(c, osso('thigh'), osso('calf'), frente), (g) => { coxaDoOrango(g, lado, trecho('thigh', 'calf')); });
    preso(`calf_${s}`, aoLongoDoOsso(c, osso('calf'), osso('foot'), frente), (g) => { canelaDoOrango(g, lado, trecho('calf', 'foot')); });
    preso(`foot_${s}`, grupoNaFrente(c, osso('foot')), (g) => { peDoOrango(g, lado); });
  }
  extras.push(capa(c, frente));
  return { extras, esconder: '.' };
}

let tecido: THREE.MeshStandardMaterial | undefined;

/** A capa de musgo com a árvore nas costas: dos ombros às canelas, presa em cima e solta na barra, onde o vento a leva. */
function capa(c: Corpo, frente: THREE.Vector3): THREE.Mesh {
  tecido ??= ventoso(panoDaArvore());
  const topo = c.p('neck_01'), fundo = c.p('pelvis'), chao = c.p('foot_l').lerp(c.p('foot_r'), 0.5);
  const N = 7, aneis: Anel[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = t < 0.55 ? topo.clone().lerp(fundo, t / 0.55) : fundo.clone().lerp(chao, (t - 0.55) / 0.45 * 0.72);
    if (i === 0) p.addScaledVector(V(0, 1, 0), 0.05 * c.u);
    aneis.push({ c: p, rx: (0.25 + 0.12 * t) * c.u, rz: (0.25 + 0.06 * t) * c.u });
  }
  return superficie({
    aneis, colunas: 14, frente,
    // Só as costas: do lado direito ao esquerdo, por trás.
    arco: [Math.PI * 1.04, Math.PI * 0.92],
    ruga: (i, j) => 1 + 0.05 * Math.sin(j * 1.7) * (i / N),
    solto: (i) => Math.max(0, (i - 2) / (N - 2)) ** 1.3 * 0.9,
    // Em cima ela segue o osso do tronco, como o pelo das costas: nenhum fura o outro quando ele se dobra.
    pesos: (i) => ['spine_02', 'pelvis', i < 4 ? 1 : Math.max(0, 1 - (i - 3) / 4)],
  }, tecido);
}
