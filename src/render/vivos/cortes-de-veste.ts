import * as THREE from 'three';
import { frenteDaCouraca } from './couraca-ilustrada';
import type { PecaDeArmadura } from '../../progression/graus';
import { Corpo, grupoEm, metal, pano, V, type PecaSombria } from './sombrio-base';

type Perfil = [number, number][];
type Estilo = 'colorida' | 'medieval' | 'arcana';
type Parte = 'corpo' | 'maos' | 'pernas' | 'pes';

// Frente de uma ombreira, munhequeira, joelheira e biqueira, respectivamente.
// As coordenadas são normalizadas para a largura e a altura próprias de cada ponto.
const CORTES: Record<Estilo, Record<Parte, Perfil>> = {
  colorida: {
    corpo: [[-1, -0.35], [-0.74, 0.53], [-0.08, 1], [0.91, 0.68], [1.24, 0.02], [0.49, 0.25], [0.65, -0.35], [0.08, -0.13], [-0.1, -0.66]],
    maos: [[-0.77, -1], [-0.88, 0.36], [-1.08, 0.88], [-0.3, 0.64], [0, 1], [0.34, 0.7], [1, 0.87], [0.69, -0.66], [0, -1.1]],
    pernas: [[-0.77, 0.62], [0, 1], [0.8, 0.6], [0.94, 0.08], [0.32, 0.22], [0.48, -0.39], [0, -1], [-0.44, -0.45], [-0.31, 0.16], [-0.91, -0.03]],
    pes: [[-0.85, -0.65], [-1, 0.27], [-0.28, 0.86], [0.29, 0.94], [0.9, 0.35], [0.69, -0.49], [0, -0.93]],
  },
  medieval: {
    corpo: [[-1, -0.12], [-0.82, 0.37], [-0.12, 1.25], [0.36, 0.53], [0.99, 0.19], [0.88, -0.56], [0.42, -0.29], [0.16, -0.96], [-0.27, -0.36], [-0.73, -0.62]],
    maos: [[-0.74, -0.81], [-0.88, 0.31], [-0.57, 1.14], [-0.12, 0.59], [0.28, 1.26], [0.85, 0.26], [0.71, -0.88], [0, -0.65]],
    pernas: [[-0.76, 0.28], [-0.36, 0.58], [0, 1.22], [0.57, 0.54], [0.96, 0.3], [0.55, -0.43], [0, -1.11], [-0.55, -0.28]],
    pes: [[-0.8, -0.42], [-0.73, 0.55], [0, 1.2], [0.8, 0.45], [0.72, -0.39], [0.23, -0.57], [0, -1.11], [-0.31, -0.57]],
  },
  arcana: {
    corpo: [[-1, -0.33], [-0.87, 0.46], [-0.24, 0.34], [0.12, 1.22], [0.54, 0.7], [0.98, 0.81], [1.13, -0.18], [0.36, -0.41], [-0.24, -0.76]],
    maos: [[-0.8, -0.79], [-0.98, 0.25], [-0.65, 1.13], [-0.17, 0.47], [0.47, 0.94], [0.9, 0.22], [0.41, -0.29], [0.53, -0.87]],
    pernas: [[-0.69, -0.45], [-0.98, 0.41], [-0.28, 1], [0.12, 0.54], [0.7, 0.85], [0.93, -0.12], [0.23, -0.45], [-0.12, -1.2]],
    pes: [[-1, 0.22], [-0.31, 0.63], [0.02, 1.09], [0.69, 0.68], [0.87, -0.24], [0.19, -0.91], [-0.67, -0.56]],
  },
};

function cortarBarra(base: PecaSombria, estilo: Estilo): void {
  // A bainha horizontal tem apenas a altura do tubo. Usar sua própria caixa
  // deixava um arco solto abaixo da barra recortada. Toda a peça usa a altura do pano.
  const partes: THREE.BufferGeometry[] = [];
  const caixa = new THREE.Box3();
  for (const extra of base.extras) extra.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    const geo = obj.geometry as THREE.BufferGeometry;
    if (!geo.hasAttribute('solto')) return;
    geo.computeBoundingBox();
    if (geo.boundingBox) caixa.union(geo.boundingBox);
    partes.push(geo);
  });
  const altura = caixa.max.y - caixa.min.y;
  if (altura <= 0) return;
  for (const geo of partes) {
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = (caixa.max.y - y) / altura;
      const a = Math.atan2(x, z);
      let recorte: number;
      if (estilo === 'colorida') recorte = 0.22 * Math.exp(-a * a * 14) + 0.06 * Math.abs(a);
      else if (estilo === 'medieval') recorte = 0.18 * Math.abs(Math.sin(a * 3));
      else recorte = 0.21 * (0.5 + 0.5 * Math.sin(a * 2 + 0.7)) + 0.10 * Math.abs(Math.sin(a * 4));
      p.setXYZ(i, x * (1 + t * t * 0.10), y + altura * t * t * t * recorte, z);
    }
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
}

/** A couraça heráldica termina num tabardo bipartido. A gótica tem um espaldar
 * articulado e a elemental protege um lado do tórax com placas de tamanhos diferentes. */
function tronco(c: Corpo, estilo: Estilo, base: PecaSombria): void {
  const g = grupoEm(c, c.p('spine_03'));
  const placa = (p: Perfil, cor: number, frente: number, giro = 0) => {
    const forma = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
    const uv = geo.getAttribute('uv');
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      uv.setXY(i, 0.5 + x * 3, 0.76 + y * 2);
      pos.setZ(i, pos.getZ(i) + 0.014 * (1 - (x / 0.16) ** 2));
    }
    geo.computeVertexNormals();
    const tinta = '#' + cor.toString(16).padStart(6, '0');
    const material = cor === 0x32476d ? pano(tinta, 17, { bordado: true }) : metal(tinta, 27, 0.68, 0.49);
    const m = new THREE.Mesh(geo, material);
    m.position.z = frente; m.rotation.y = giro; g.add(m);
  };
  if (estilo === 'colorida') {
    for (const s of [-1, 1]) {
      placa([[s * 0.012, 0.07], [s * 0.14, 0.105], [s * 0.11, -0.11], [s * 0.126, -0.31], [s * 0.055, -0.375], [s * 0.024, -0.21]], 0x32476d, 0.148, s * 0.23);
      placa([[s * 0.01, 0.06], [s * 0.15, 0.111], [s * 0.13, 0.071], [s * 0.012, 0.024]], 0xb49564, 0.162, s * 0.23);
    }
  } else if (estilo === 'medieval') {
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      const y = -j * 0.069;
      placa([[0, y + 0.069], [s * 0.12, y + 0.10], [s * 0.157, y + 0.029], [s * 0.087, y + 0.012], [0, y - 0.057]], 0x576272, 0.154 - j * 0.008, s * 0.25);
    }
  } else {
    placa([[-0.16, 0.092], [-0.082, 0.14], [-0.01, 0.05], [-0.056, -0.041], [-0.159, -0.017]], 0x3b5761, 0.159, -0.24);
    placa([[-0.045, -0.043], [0.003, 0.043], [0.124, 0.094], [0.148, 0.018], [0.081, -0.082]], 0x576b74, 0.153, 0.22);
    placa([[-0.098, -0.05], [-0.039, -0.067], [0.074, -0.105], [0.016, -0.218], [-0.112, -0.131]], 0x324851, 0.139);
  }
  c.prender('spine_03', g, base.extras);
}

const MEDIDAS = {
  corpo: { osso: 'upperarm', largura: 0.10, altura: 0.095, frente: 0.055 },
  maos: { osso: 'hand', largura: 0.053, altura: 0.07, frente: 0.041 },
  pernas: { osso: 'calf', largura: 0.075, altura: 0.092, frente: 0.070 },
  pes: { osso: 'foot', largura: 0.065, altura: 0.052, frente: 0.102 },
} as const;

export function construirVeste(c: Corpo, peca: PecaDeArmadura, estilo: string, grau: number, base: PecaSombria): void {
  if (peca === 'capa') base.esconder = 'Pauldron';
  if (estilo !== 'colorida' && estilo !== 'medieval' && estilo !== 'arcana') return;
  if (peca === 'capa') { cortarBarra(base, estilo); return; }
  if (peca === 'cabeca') return;
  if (peca === 'corpo') {
    tronco(c, estilo, base);
    frenteDaCouraca(c, estilo, base);
  }
  const medidas = MEDIDAS[peca];
  const perfil = CORTES[estilo][peca];
  const superficie = metal(estilo === 'colorida' ? '#877451' : estilo === 'medieval' ? '#696670' : '#554c44', 313, 0.6, 0.48);
  const tamanho = 0.8 + grau * 0.055;
  for (const lado of ['l', 'r'] as const) {
    const sinal = lado === 'l' ? 1 : -1;
    const osso = medidas.osso + '_' + lado;
    const g = grupoEm(c, c.p(osso));
    const forma = new THREE.Shape(perfil.map(([x, y]) => new THREE.Vector2(sinal * x * medidas.largura, y * medidas.altura)));
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 });
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / medidas.largura, y = pos.getY(i) / medidas.altura;
      pos.setZ(i, pos.getZ(i) + medidas.largura * 0.42 * (1 - x*x));
      uv.setXY(i, 0.5 + x*0.35, 0.5 + y*0.36);
    }
    geo.computeVertexNormals();
    const placa = new THREE.Mesh(geo, superficie);
    placa.position.set(peca === 'corpo' ? sinal * 0.032 : 0, 0, medidas.frente);
    placa.rotation.y = sinal * (peca === 'corpo' ? 0.62 : 0.17);
    placa.scale.setScalar(tamanho);
    if (peca === 'pes') placa.rotation.x = -0.86;
    g.add(placa);
    if (estilo === 'colorida' && (peca === 'corpo' || peca === 'pernas')) {
      const lamela = placa.clone(); lamela.position.add(V(0, -0.036, -0.012)); lamela.scale.multiplyScalar(0.84); g.add(lamela);
    }
    c.prender(osso, g, base.extras);
  }
}
