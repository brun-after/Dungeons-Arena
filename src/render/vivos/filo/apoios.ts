// Três silhuetas para identificar a função mesmo longe da câmera.
// A crista e o material das asas distinguem as nove linhagens.
import * as THREE from 'three';
import { presets } from '../../../data/inimigos.json';
import { animarInseto, bola, brilho, cone, cristais, em, mat, metalico, olhos, patasDeInseto, pivo, raizDe,
  SOTAQUE, vidro, type Dimensao, type Fera } from './kit';

const cascos: Record<Dimensao, number> = {
  ignarea: 0x822f17, hiemalia: 0x4173a1, fulguria: 0xa85b25, putrevia: 0x44622c,
  umbralia: 0x312343, oniria: 0x79447c, litia: 0x665145, halonia: 0xbc9241, zefiria: 0x3e7885,
};

export function crista(pai: THREE.Group, d: Dimensao, luz: THREE.Material) {
  const aro = (r: number) => new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 6, 20), luz);
  switch (d) {
    case 'hiemalia': cristais(pai, 6, 0.065, 0.22, luz, 73); break;
    case 'litia':
      for (const x of [-1, 0, 1]) pai.add(em(new THREE.Mesh(new THREE.OctahedronGeometry(x ? 0.06 : 0.09), luz), x * 0.11, x ? 0.07 : 0.12, 0));
      break;
    case 'fulguria':
      for (let i = 0; i < 3; i++) pai.add(em(aro(0.12 - i * 0.028), 0, 0.05 + 0.055 * i, 0, Math.PI / 2));
      break;
    case 'halonia': pai.add(em(aro(0.17), 0, 0.14, -0.07, -0.35)); break;
    case 'oniria': pai.add(em(aro(0.095), 0, 0.12, 0), em(bola(0.055, luz), 0, 0.12, 0)); break;
    case 'putrevia':
      for (const s of [-1, 0, 1]) pai.add(em(bola(0.075, luz, 1, 0.45, 1), s * 0.09, s ? 0.055 : 0.12, 0, 0, 0, -s * 0.6));
      break;
    case 'umbralia':
      for (const s of [-1, 1]) pai.add(em(cone(0.065, 0.29, luz), 0.115 * s, 0.105, 0, -0.55, 0, -s * 0.32));
      break;
    case 'zefiria':
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) pai.add(em(bola(0.05, luz, 0.6, 2.2, 0.8), s * (0.09 + k * 0.04), 0.13 - k * 0.04, 0, -0.6, 0, -s * (0.32 + 0.4 * k)));
      break;
    case 'ignarea':
      for (const s of [-1, 0, 1]) pai.add(em(cone(0.065, s ? 0.16 : 0.28, luz), s * 0.085, s ? 0.06 : 0.12, 0, -0.3, 0, -s * 0.48));
  }
}

function criar(d: Dimensao, papel: string): Fera {
  const { grupo, raiz } = raizDe();
  const escudo = papel === 'encantador', cura = papel === 'curandeiro';
  const tronco = pivo('tronco', raiz), cabeca = pivo('cabeca', tronco, 0, 0.04, 0.22);
  const escuro = mat(0x211927), casco = mat(cascos[d], { roughness: 0.45 }), ouro = metalico(0xd5ac63);
  const luz = brilho(SOTAQUE[d], 0.8), sinal = brilho(escudo ? 0x4ddaff : cura ? 0x56ff9a : 0xe466fb);
  const asa = vidro(SOTAQUE[d], 0.83, 0.28);
  tronco.add(em(bola(0.19, escuro, escudo ? 1.35 : 0.84, 0.88, 1.36), 0, 0, -0.04));
  cabeca.add(bola(0.175, casco, 1.12, 1, 0.9));
  olhos(cabeca, { x: 0.085, y: 0.014, z: 0.125, r: 0.044, cor: 0xffe99b });
  crista(pivo('coroa', cabeca, 0, 0.14, 0), d, luz);
  const patas = patasDeInseto(tronco, 3, escudo ? 0.46 : 0.25, escudo ? 0.039 : 0.022, escuro, 0.45, ouro);
  const asas: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    cabeca.add(em(cone(0.035, 0.15, ouro), s * 0.10, -0.09, 0.14, 1.95, 0, s * 0.45));
    if (escudo) {
      tronco.add(em(bola(0.24, casco, 0.75, 0.95, 1.42), s * 0.14, 0.08, -0.11));
      for (let k = 0; k < 3; k++) tronco.add(em(bola(0.08, k === 1 ? sinal : ouro, 0.38, 0.36, 1.14), s * 0.2, 0.27 - k * 0.018, 0.05 - k * 0.13, 0, 0, -s * 0.55));
    } else {
      const a = pivo(s < 0 ? 'asaE' : 'asaD', tronco, s * 0.075, 0.11, 0);
      asas.push(a);
      for (let k = 0; k < 2; k++) {
        const r = cura ? (k ? 0.25 : 0.33) : 0.24;
        const g = pivo('pena' + String(s) + String(k), a, 0, 0, -k * 0.15);
        g.rotation.y = s * (cura ? k * 0.92 - 0.25 : 0.52 + k * 0.44);
        g.add(em(bola(r, asa, 1, 0.09, cura ? 0.56 : 0.28), r * s, 0, 0));
        g.add(em(bola(0.065, k ? luz : sinal, 1.2, 0.38, 0.78), s * r * 1.43, 0.023, 0));
        g.add(em(bola(r * 0.87, ouro, 1, 0.048, 0.055), s * r * 0.88, 0.02, -0.028));
      }
    }
  }
  if (escudo) tronco.add(em(bola(0.085, sinal, 0.68, 0.7, 1.8), 0, 0.275, -0.09));
  else if (cura) {
    tronco.add(em(bola(0.132, sinal, 0.9, 1, 1.25), 0, -0.06, -0.27));
    for (const s of [-1, 1]) tronco.add(em(bola(0.105, casco, 0.58, 1, 1.65), s * 0.096, 0.018, -0.22, -0.23));
  } else {
    for (let k = 0; k < 4; k++) tronco.add(em(bola(0.128 - k * 0.014, k % 2 ? casco : sinal, 1, 1, 0.74), 0, -0.03 * k, -0.2 - k * 0.09));
    tronco.add(em(cone(0.058, 0.29, ouro), 0, -0.19, -0.56, -2.36));
  }
  const partes = { raiz, tronco, cabeca, patas, asas, voa: !escudo, altura: escudo ? 0.245 : 0.47 };
  return { grupo, animar: (estado, f) => { animarInseto(partes, estado, f); } };
}

export const APOIOS_FILO = Object.fromEntries(presets.flatMap(p => {
  const { dimensao, apoio } = p;
  if (!dimensao || !apoio || !Object.hasOwn(SOTAQUE, dimensao)) return [];
  return [[p.modelo, { criar: () => criar(dimensao as Dimensao, apoio), altura: apoio === 'encantador' ? 0.9 : 1.13,
    quadro: { largura: 2.6, altura: 2.3, baixo: 0.66 } }]] as const;
}));
