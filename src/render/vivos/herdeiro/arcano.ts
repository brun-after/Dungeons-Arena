// As armas arcanas do Herdeiro Carmesim (28/12/2026, D-260). Ele anda de mãos livres, como na arte; no golpe, a luz do selo da
// mão esquerda vira uma arma, no mesmo azul: a lâmina (de perto), a lança (os golpes pesados e a área), os dardos (projéteis) ou o
// selo aberto no ar (magia). Medidas em células, a mão na origem e a peça para +y, como as outras (armas3d.ts, `arcano_do_herdeiro`).

import * as THREE from 'three';
import type { Kit } from '../armas3d';

const LAMINA = 0.62, LANCA = 0.6;

/** Uma lâmina de seção em losango: a largura e a grossura em cada altura. */
function gume(cortes: readonly (readonly [y: number, larga: number, grossa: number])[], m: THREE.Material): THREE.Mesh {
  const pos: number[] = [], anel = ([y, w, h]: readonly [number, number, number]) => [[w, y, 0], [0, y, h], [-w, y, 0], [0, y, -h]] as const;
  for (let i = 0; i + 1 < cortes.length; i++) {
    const a = anel(cortes[i] ?? [0, 0, 0]), b = anel(cortes[i + 1] ?? [0, 0, 0]);
    for (let k = 0; k < 4; k++) {
      const a0 = a[k] ?? a[0], a1 = a[(k + 1) % 4] ?? a[0], b0 = b[k] ?? b[0], b1 = b[(k + 1) % 4] ?? b[0];
      pos.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

function laminaArcana(luz: THREE.Material, nucleo: THREE.Material, ouro: THREE.Material): THREE.Group {
  const g = new THREE.Group(), cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0095, 0.12, 12), ouro);
  g.add(gume([[0.05, 0.012, 0.004], [0.09, 0.03, 0.007], [0.16, 0.021, 0.006], [0.46, 0.019, 0.005], [LAMINA, 0.0005, 0.0005]], luz), gume([[0.07, 0.004, 0.0085], [0.5, 0.003, 0.0065], [0.56, 0.0004, 0.0004]], nucleo), cabo);
  for (const s of [-1, 1]) {
    const asa = gume([[0, 0.009, 0.007], [0.05, 0.006, 0.005], [0.085, 0.0004, 0.0004]], ouro);
    asa.position.y = 0.052;
    asa.rotation.z = -s * 1.15;
    g.add(asa);
  }
  const pomo = new THREE.Mesh(new THREE.OctahedronGeometry(0.017), nucleo);
  pomo.position.y = -0.07;
  g.add(pomo);
  return g;
}

function lancaArcana(luz: THREE.Material, nucleo: THREE.Material, ouro: THREE.Material): THREE.Group {
  const g = new THREE.Group(), haste = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.74, 10), nucleo);
  haste.position.y = 0.02;
  g.add(haste, gume([[0.36, 0.004, 0.004], [0.41, 0.036, 0.009], [LANCA, 0.0005, 0.0005]], luz));
  for (const y of [-0.2, 0.13, 0.35]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.0115, 0.0042, 6, 16), ouro); a.rotation.x = Math.PI / 2; a.position.y = y; g.add(a); }
  for (const s of [-1, 1]) { const farpa = gume([[0, 0.009, 0.005], [0.1, 0.0005, 0.0005]], luz); farpa.position.y = 0.375; farpa.rotation.z = -s * 0.75; g.add(farpa); }
  return g;
}

/** O selo da mão aberto no ar: os três elos, os riscos e os dois aros, de frente para +y (para onde a magia vai). */
function seloAberto(luz: THREE.Material, nucleo: THREE.Material): THREE.Group {
  const g = new THREE.Group(), aro = (r: number, grosso: number, m: THREE.Material, x = 0, z = 0) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, grosso, 6, 48), m); t.rotation.x = Math.PI / 2; t.position.set(x, 0, z); g.add(t); };
  aro(0.165, 0.0042, luz);
  aro(0.146, 0.0018, nucleo);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3, risco = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0035, 0.1), luz);
    aro(0.05, 0.0036, luz, Math.cos(a) * 0.054, Math.sin(a) * 0.054);
    risco.position.set(-Math.cos(a) * 0.09, 0, -Math.sin(a) * 0.09);
    risco.rotation.y = Math.PI / 2 - a;
    g.add(risco);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, marca = new THREE.Mesh(new THREE.OctahedronGeometry(i % 3 ? 0.0055 : 0.011), nucleo);
    marca.position.set(Math.cos(a) * 0.187, 0, Math.sin(a) * 0.187);
    g.add(marca);
  }
  g.userData.cresce = 0.35;
  return g;
}

function dardos(luz: THREE.Material, nucleo: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  [0, -1, 1].forEach((s) => {
    const d = new THREE.Group();
    d.add(gume([[0.03, 0.0005, 0.0005], [0.07, 0.0125, 0.007], [0.24 - Math.abs(s) * 0.035, 0.0005, 0.0005]], luz), gume([[0.05, 0.0005, 0.0005], [0.08, 0.004, 0.009], [0.19 - Math.abs(s) * 0.03, 0.0004, 0.0004]], nucleo));
    d.rotation.z = -s * 0.24;
    d.position.x = s * 0.018;
    g.add(d);
  });
  return g;
}

export function arcanoDoHerdeiro(k: Kit): void {
  k.g.userData.rastro = [[0, LAMINA * 0.3, 0], [0, LAMINA, 0]]; // o rastro que a lâmina deixa (cena3d/rastro-da-lamina.ts)
  const luz = new THREE.MeshStandardMaterial({ color: 0x10358c, roughness: 0.25, emissive: 0x1a55d8, emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const nucleo = new THREE.MeshStandardMaterial({ color: 0x5a9ae0, roughness: 0.3, emissive: 0x4f9cf5, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  const ouro = new THREE.MeshStandardMaterial({ color: 0xb8965c, roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide });
  luz.userData.acende = 2;
  nucleo.userData.acende = 1.7;
  for (const [nome, peca] of [['lamina', laminaArcana(luz, nucleo, ouro)], ['lanca', lancaArcana(luz, nucleo, ouro)], ['dardos', dardos(luz, nucleo)], ['selo', seloAberto(luz, nucleo)]] as const) {
    peca.name = nome;
    k.add(peca);
  }
}
