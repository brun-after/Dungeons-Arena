import * as THREE from 'three';
import { crista } from './apoios';
import { arco, bola, brilho, ciclo, em, mat, metalico, olhos, pivo, raizDe, SOTAQUE, type Dimensao, type Fera } from './kit';

// O manto e o chapéu deixam o papel legível de longe. A cor e a insígnia do cajado vêm da dimensão.
function bruxo(d: Dimensao): Fera {
  const { grupo, raiz } = raizDe();
  const cor = SOTAQUE[d];
  const pano = mat(0x21182e), sombra = mat(0x0b0813), ouro = metalico(0xe1ae60);
  const borda = mat(cor), forro = mat(cor), luz = brilho(cor, 0.82);
  forro.color.multiplyScalar(0.24);
  const anel = (r: number, tubo: number, m: THREE.Material) => new THREE.Mesh(new THREE.TorusGeometry(r, tubo, 6, 22), m);
  const tecido = (a: number, b: number, h: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 12), m);
  const peito = pivo('tronco', raiz, 0, 0.67);
  const capa = pivo('manto', peito, 0, 0.05, -0.06);
  capa.add(em(tecido(0.17, 0.32, 0.63, pano), 0, -0.31, 0), em(tecido(0.32, 0.33, 0.045, borda), 0, -0.61, 0));
  peito.add(em(tecido(0.18, 0.34, 0.19, forro), 0, 0.08, 0), em(anel(0.245, 0.023, ouro), 0, 0.055, 0, Math.PI / 2));
  peito.add(em(bola(0.066, luz, 0.8, 1.2, 0.6), 0, 0.048, 0.28));
  const rosto = pivo('cabeca', peito, 0, 0.27, 0.015);
  rosto.add(bola(0.216, forro, 1.08, 1.03, 1), em(bola(0.175, sombra, 1, 0.86, 0.6), 0, 0, 0.133));
  olhos(rosto, { x: 0.071, y: 0.014, z: 0.226, r: 0.032, cor, forca: 1.4 });
  const chapeu = pivo('chapeu', rosto, 0, 0.105, 0);
  chapeu.add(tecido(0.405, 0.45, 0.055, pano), em(anel(0.436, 0.013, borda), 0, -0.014, 0, Math.PI / 2),
    em(tecido(0.1, 0.255, 0.32, forro), -0.04, 0.165, 0, -0.1, 0, 0.26),
    em(tecido(0.006, 0.113, 0.24, pano), -0.163, 0.362, -0.022, 0, 0, 1.03),
    em(tecido(0.23, 0.253, 0.055, ouro), -0.008, 0.06, 0), em(bola(0.04, luz), -0.27, 0.422, -0.02));
  const mao = pivo('mao', peito, -0.245, 0.03, 0);
  const braco = pivo('braco', peito, 0.24, 0.02, 0);
  for (const [i, p] of [mao, braco].entries()) {
    p.add(em(tecido(0.085, 0.126, 0.3, forro), i ? 0.07 : -0.07, -0.09, 0.09, -0.83, 0, i ? 0.6 : -0.6),
      em(bola(0.078, sombra), i ? 0.14 : -0.14, -0.155, 0.228));
  }
  const cajado = pivo('cajado', braco, 0.155, -0.15, 0.23);
  cajado.add(tecido(0.029, 0.021, 1.11, ouro), em(anel(0.125, 0.018, ouro), 0, 0.65, 0),
    em(new THREE.Mesh(new THREE.OctahedronGeometry(0.08), luz), 0, 0.65, 0));
  crista(pivo('runa', cajado, 0, 0.76, 0), d, luz);
  if (d === 'putrevia') for (const k of [-1, 0, 1]) {
    const x = 0.28 + k * 0.068, y = k ? 0.11 : 0.2;
    chapeu.add(em(tecido(0.015, 0.03, y, ouro), x, y / 2, 0.09),
      em(bola(0.066, borda, 1, 0.64, 1), x, y, 0.09));
  }
  if (d === 'halonia') chapeu.add(em(anel(0.27, 0.019, luz), -0.15, 0.45, 0, Math.PI / 2 - 0.37));
  if (d === 'oniria') chapeu.add(em(bola(0.063, luz, 1.65, 0.76, 0.64), 0, 0.135, 0.221),
    em(bola(0.032, sombra, 0.58, 1.12, 0.55), 0, 0.135, 0.26));
  if (d === 'litia' || d === 'hiemalia') for (const s of [-1, 1]) for (const k of [0, 1, 2]) {
    const cristal = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), borda);
    cristal.scale.set(0.87, 2.6, 1);
    chapeu.add(em(cristal, s * (0.225 + k * 0.065), 0.1 + 0.055 * (2 - k), 0, 0, 0, s * -0.4));
  }
  if (d === 'zefiria') for (let i = -3; i <= 3; i++) {
    chapeu.add(em(bola(0.054, borda, 0.55, 2.25, 0.3), 0.24 + i * 0.028, 0.11, 0, 0, 0, -0.55 - i * 0.25));
  }
  return { grupo, animar(estado, f) {
    const anda = estado === 'andar' || estado === 'correr';
    const cai = estado === 'morte' ? f : 0;
    const gesto = estado === 'conjurar' ? arco(f, 0.68) : estado.startsWith('golpe') ? arco(f) : 0;
    const pulso = ciclo(f);
    raiz.rotation.x = -cai * 1.5;
    peito.position.y = 0.67 + pulso * (anda ? 0.055 : 0.018) + gesto * 0.052;
    peito.rotation.y = (anda ? 0.16 * pulso : 0) - gesto * 0.22;
    capa.rotation.x = (anda ? 0.24 : 0.06) + 0.05 * ciclo(f, 0.22);
    chapeu.rotation.z = 0.09 + 0.04 * pulso;
    mao.rotation.x = -1.45 * gesto + (anda ? 0.29 * pulso : 0);
    braco.rotation.z = gesto * 0.68;
    cajado.rotation.z = 0.08 - gesto * 0.83;
    luz.emissiveIntensity = 0.82 + 1.65 * gesto + 0.13 * pulso;
  } };
}

export const BRUXOS_FILO = Object.fromEntries((Object.keys(SOTAQUE) as Dimensao[]).map(d =>
  ['bruxo_' + d, { criar: () => bruxo(d), altura: 1.55, quadro: { largura: 2.45, altura: 2.65, baixo: 0.72 } }]));
