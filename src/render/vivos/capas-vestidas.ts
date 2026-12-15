import * as THREE from 'three';
import { Corpo, esfera, grupoEm, seg, V } from './sombrio-base';
import { forroDaCapa } from './forro-da-capa';
import type { AcervoEquipado } from './acervo-equipado';

type Faixa = [x: number, y: number, largura: number, altura: number];
interface Corte {
  queda: number;
  largura: number;
  gola: number;
  camadas: number;
  pontas: number;
  tecido: Faixa;
  ombro: Faixa;
  borda: number;
  forro: number;
}

// Amostras normalizadas da ilustração. O pano das costas vem de uma dobra sem o
// decote, o broche ou a abertura frontal. A segunda amostra reveste a sobrecapa.
const medieval: Corte = {
  queda: 1.25, largura: 0.41, gola: 0.085, camadas: 2, pontas: 12,
  tecido: [0.32, 0.49, 0.17, 0.39], ombro: [0.343, 0.184, 0.175, 0.184], borda: 0x8e7969, forro: 0x4c111d,
};
const cortes: Record<string, Corte> = {
  'capa-medieval': medieval,
  'capa-colorida': {
    queda: 1.08, largura: 0.39, gola: 0.055, camadas: 1, pontas: 0,
    tecido: [0.32, 0.41, 0.135, 0.23], ombro: [0.396, 0.139, 0.196, 0.204], borda: 0xc29349, forro: 0x62412a,
  },
  'capa-arcana': {
    queda: 1.19, largura: 0.41, gola: 0.055, camadas: 3, pontas: 16,
    tecido: [0.345, 0.28, 0.2, 0.39], ombro: [0.39, 0.13, 0.2, 0.29], borda: 0xad9852, forro: 0x93836c,
  },
  'fixo-capa_sombria': {
    queda: 1.22, largura: 0.39, gola: 0.071, camadas: 2, pontas: 0,
    tecido: [0.43, 0.49, 0.15, 0.37], ombro: [0.39, 0.105, 0.24, 0.22], borda: 0xa18261, forro: 0x251e24,
  },
  'fixo-manto_de_escamas': {
    queda: 0.58, largura: 0.36, gola: 0.08, camadas: 3, pontas: 18,
    tecido: [0.08, 0.36, 0.21, 0.28], ombro: [0.63, 0.25, 0.22, 0.34], borda: 0xe2ac58, forro: 0x392721,
  },
  'fixo-manto_crepusculo': {
    queda: 1.29, largura: 0.46, gola: 0.071, camadas: 2, pontas: 6,
    tecido: [0.407, 0.38, 0.08, 0.315], ombro: [0.359, 0.156, 0.136, 0.118], borda: 0xf3c789, forro: 0x411d39,
  },
  'fixo-manto_abismo': {
    queda: 1.31, largura: 0.45, gola: 0.158, camadas: 2, pontas: 10,
    tecido: [0.395, 0.32, 0.116, 0.38], ombro: [0.399, 0.11, 0.132, 0.23], borda: 0xbba5ac, forro: 0x2e1c44,
  },
  'fixo-manto_da_bruxa': {
    queda: 0.96, largura: 0.39, gola: 0.094, camadas: 3, pontas: 22,
    tecido: [0.411, 0.41, 0.079, 0.215], ombro: [0.229, 0.169, 0.22, 0.264], borda: 0xb47642, forro: 0x381932,
  },
};

const { lerp, smoothstep } = THREE.MathUtils;
const lados = [-1, 1];
type Ponto = (s: number, t: number) => THREE.Vector3;

// s de -1 a 1 atravessa a peça, t vai do alto à barra. Espelha a amostra
// sem costura no meio das costas. O forro e a bainha recebem a mesma pose.
function painel(colunas: number, linhas: number, faixa: Faixa, ponto: Ponto, repeticoes = 1) {
  const geo = new THREE.PlaneGeometry(1, 1, colunas, linhas);
  const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
  const [x, y, l, h] = faixa;
  for (let i = 0; i < pos.count; i++) {
    const s = 2 * uv.getX(i) - 1, t = 1 - uv.getY(i);
    const p = ponto(s, t);
    pos.setXYZ(i, p.x, p.y, p.z);
    const u = Math.abs((Math.abs(s) * repeticoes % 2) - 1);
    uv.setXY(i, x + l * u, 1 - y - h * t);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** O eixo entre os braços já incorpora a pose de repouso de cada classe. */
export function suporteDaCapa(c: Corpo) {
  const g = grupoEm(c, c.p('spine_03'));
  const ombros = c.p('upperarm_l').sub(c.p('upperarm_r'));
  g.rotation.y = -Math.atan2(ombros.z, ombros.x);
  const local = (osso: string) => c.p(osso).sub(g.position).divideScalar(c.u).applyAxisAngle(V(0, 1), -g.rotation.y);
  const pescoco = local('neck_01');
  const largura = THREE.MathUtils.clamp(ombros.length() / (2 * c.u), 0.175, 0.24);
  const topo = pescoco.y || 0.16;
  return { g, largura, topo, centro: pescoco.z * 0.65, inclinacao: ombros.y / (2 * c.u) };
}
type Suporte = ReturnType<typeof suporteDaCapa>;

// A gola e os fechos acompanham o tórax. O centro da capa passa a acompanhar
// também a bacia para não varrer as pernas quando o personagem gira o tronco.
function vestirPano(m: THREE.Mesh, topo: number, queda: number) {
  const geo = m.geometry;
  const p = geo.getAttribute('position');
  const peso = new Float32Array(p.count), solto = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const d = topo - p.getY(i);
    peso[i] = 1 - 0.76 * smoothstep(d, 0.16, 0.68);
    solto[i] = smoothstep(d, 0.2, queda) * Math.min(1, queda);
  }
  m.userData.tabela = ['spine_03', 'pelvis'];
  geo.setAttribute('sa', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  geo.setAttribute('sb', new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1));
  geo.setAttribute('sw', new THREE.BufferAttribute(peso, 1));
  geo.setAttribute('solto', new THREE.BufferAttribute(solto, 1));
}

function pregar(g: THREE.Group, pontos: THREE.Vector3[], mat: THREE.Material, raio = 0.004) {
  const curva = new THREE.CatmullRomCurve3(pontos);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, pontos.length * 2, raio, 5), mat);
  g.add(m);
  return m;
}

function gota(g: THREE.Group, mat: THREE.Material, x: number, y: number, z: number, raio: number, altura = raio) {
  const m = new THREE.Mesh(esfera(1, 14, 10), mat);
  m.position.set(x, y, z);
  m.scale.set(raio, altura, 0.012);
  g.add(m);
  return m;
}

const aberta: Faixa = [0, 0, 1, 1];
/** A pala cobre os dois ombros, volta ao esterno e deixa as axilas livres. */
export function pala(sup: Suporte, tecido: THREE.Material, metal: THREE.Material, id = '', corte?: Corte) {
  const { g, topo, centro, largura, inclinacao } = sup;
  const { camadas = 1, pontas = 0, gola = 0.042 } = corte ?? {};
  const bruxa = id === 'fixo-manto_da_bruxa', escamas = id === 'fixo-manto_de_escamas';
  const sombria = id === 'fixo-capa_sombria', folhas = id === 'capa-arcana';
  const abismo = id === 'fixo-manto_abismo', ouro = id === 'capa-colorida';
  const xFecho = sombria ? 0.092 : 0;
  const yFecho = topo - 0.078, zFecho = centro + 0.197;
  const n = seg(64, 40);
  const inicio = g.children.length;
  for (let j = camadas - 1; j >= 0; j--) {
    const camada: Ponto = (s, t) => {
      const a = s * (Math.PI - t ** 2 * (escamas ? 0.54 : 0.2)) - xFecho * 0.88;
      const lado = Math.sin(a), frente = -Math.cos(a);
      const recorte = Math.abs(Math.sin(pontas * a / 2));
      const ponta = (bruxa ? 0.092 : folhas ? 0.072 : 0.047) * recorte;
      const d = 0.141 + j * (escamas ? 0.094 : 0.061) + ponta + (sombria ? 0.08 * (1 - lado) : 0);
      const r = Math.sin(t * Math.PI / 2);
      const rx = lerp(0.107, largura + 0.168 + 0.009 * j, r);
      const rz = lerp(0.105, 0.221 + 0.009 * j, r);
      const y = topo + 0.038 + 0.037 * Math.sin(Math.PI * t) + lado * inclinacao * r
        - d * t ** 2 - 0.067 * Math.max(0, frente) ** 2 * t - j * 0.009;
      return V(rx * lado, y, centro + rz * frente - 0.037 * r * (1 - frente));
    };
    const geo = painel(n, 8, corte?.ombro ?? aberta, camada, ouro ? 2 : 3);
    g.add(new THREE.Mesh(geo, tecido));
    if (!bruxa && !folhas && (!j || escamas)) {
      pregar(g, Array.from({ length: n + 1 }, (_, i) => camada(2 * i / n - 1, 1)), metal, escamas ? 0.003 : 0.0045);
    }
  }
  const golaAlta: Ponto = (s, t) => {
    const a = s * (Math.PI - (1 - t) * (abismo ? 0.94 : 0.49));
    const r = 0.122 + 0.045 * t + (abismo ? 0.064 : 0.012) * (1 - t) ** 2;
    return V(Math.sin(a) * r, topo + 0.02 + gola * (1 - t) - 0.092 * s ** 4,
      centro - Math.cos(a) * r);
  };
  g.add(new THREE.Mesh(painel(seg(36, 20), 5, corte?.tecido ?? aberta, golaAlta, 3), tecido));
  pregar(g, Array.from({ length: 33 }, (_, i) => golaAlta(i / 16 - 1, 0)), bruxa || sombria ? tecido : metal, bruxa || sombria ? 0.013 : 0.004);
  for (const l of lados) {
    pregar(g, [V(l * 0.13, topo + 0.025, centro + 0.105), V(l * 0.091 + xFecho / 2, topo - 0.043, centro + 0.178),
      V(xFecho, yFecho, zFecho)], tecido, 0.027);
  }
  // Os rolos da gola também usam só tecido opaco, sem a silhueta do ícone.
  if (corte) for (const m of g.children.slice(inicio)) {
    if (!(m instanceof THREE.Mesh) || !(m.geometry instanceof THREE.TubeGeometry) || m.material !== tecido) continue;
    const uv = m.geometry.getAttribute('uv');
    const [x, y, w, h] = corte.tecido;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, x + uv.getX(i) * w, 1 - y - uv.getY(i) * h);
  }
  if (bruxa) {
    for (let i = 0; i < 3; i++) {
      const y = yFecho - i * 0.088;
      pregar(g, [V(-0.07, y, zFecho), V(0, y - 0.008, zFecho + 0.016), V(0.07, y, zFecho)], metal, 0.009);
      for (const l of lados) gota(g, metal, l * 0.06, y, zFecho + 0.008, 0.014, 0.018);
    }
  } else {
    const r = ouro ? 0.043 : 0.032;
    // A base atravessa a união das lapelas, inclusive sob o broche em relevo.
    if (!escamas) {
      const base = gota(g, metal, xFecho, yFecho, zFecho + 0.008, r * 0.88);
      base.scale.z = 0.026;
    }
    const anel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 6, 24), metal);
    anel.position.set(xFecho, yFecho, zFecho + (escamas ? 0.016 : 0.029));
    g.add(anel);
    if (!escamas) {
      gota(g, metal, xFecho, yFecho, zFecho + 0.021, r);
      gota(g, tecido, xFecho, yFecho, zFecho + 0.036, r * 0.64);
      const estrela = id === 'fixo-manto_crepusculo';
      const raios = estrela ? 8 : 4;
      for (let i = 0; i < raios; i++) {
        const a = i * Math.PI * 2 / raios;
        const h = estrela ? 0.039 : 0.018;
        gota(g, metal, xFecho - h * Math.sin(a), yFecho + h * Math.cos(a), zFecho + 0.05, 0.006, h).rotation.z = a;
      }
      if (folhas || abismo) gota(g, metal, 0, yFecho - 0.069, zFecho + 0.025, 0.013, 0.029);
    }
  }
}


/** Veste as três famílias, suas formas e os cinco modelos de desenho exclusivo. */
export function vestirCapa(c: Corpo, acervo: AcervoEquipado, id: string, indice: number): THREE.Object3D[] {
  const corte = Object.hasOwn(cortes, id) ? cortes[id] ?? medieval : medieval;
  const suporte = suporteDaCapa(c);
  const { g, topo, centro, largura } = suporte;
  const pano = acervo.material(id);
  pano.userData.vento = true;
  const metal = acervo.acabamentoCapa(id, corte.borda, true);
  const forro = acervo.acabamentoCapa(id, corte.forro, false);
  const escamas = id === 'fixo-manto_de_escamas', bruxa = id === 'fixo-manto_da_bruxa';
  const folhas = id === 'capa-arcana', ouro = id === 'capa-colorida';
  const crepusculo = id === 'fixo-manto_crepusculo', abismo = id === 'fixo-manto_abismo';
  const sombria = id === 'fixo-capa_sombria';
  const detalhe = folhas && indice >= 0 ? acervo.acabamentoCapa(id + '~jade', 0x74cbbc, true) : metal;
  const { queda } = corte;
  const colunas = seg(52, 32), linhas = seg(22, 12);
  const costas: Ponto = (s, t) => {
    const onda = Math.cos(s * Math.PI * (folhas ? 7 : 5));
    const a = s * lerp(1.94, 1.38, smoothstep(t, 0, 0.45));
    const prega = (0.009 + t * 0.019) * onda;
    const abertura = indice === 2 ? 0.13 : indice >= 0 ? 0.077 : 0;
    const rx = lerp(largura + 0.041, corte.largura, t) + prega + abertura * t ** 3;
    const rz = 0.183 + t * 0.154 + prega;
    let corteBarra = 0.021 * onda;
    if (bruxa || folhas) corteBarra += 0.108 * Math.abs(Math.sin(s * 32)) + 0.05 * Math.sin(13 * s);
    if (escamas) corteBarra += 0.14 * (1 - s * s) + 0.035 * Math.cos(s * 22);
    if (ouro || abismo) corteBarra += 0.093 * Math.abs(Math.sin(s * Math.PI * 2));
    if (sombria) corteBarra += 0.11 * (s + 1) / 2;
    if (indice === 0) corteBarra += 0.16 * (s + 1) / 2;
    if (indice === 1) corteBarra += 0.18 * Math.cos(s * Math.PI) ** 8;
    if (indice === 2) corteBarra += 0.14 * Math.abs(Math.sin(2 * Math.PI * s));
    const y = topo - 0.025 - (queda - 0.025) * t + corteBarra * t ** 3;
    return V(rx * Math.sin(a), y, -rz * Math.cos(a) - 0.018 - (escamas ? 0.054 : 0.126) * t);
  };
  const geo = painel(colunas, linhas, corte.tecido, costas, 3);
  const bainha = ouro || crepusculo || abismo ? metal : forro;
  const partes = [new THREE.Mesh(geo, pano), ...forroDaCapa(geo, colunas, linhas, bainha, forro)];
  for (const m of partes) {
    vestirPano(m, topo, queda);
    g.add(m);
  }
  pala(suporte, pano, metal, id, corte);
  // As duas abas passam por dentro dos braços e abrem sobre o peito.
  for (const l of lados) {
    const aba: Ponto = (s, t) => {
      const u = (1 + s) / 2;
      const comprimento = bruxa ? 0.49 : escamas ? 0.38 : abismo || crepusculo ? 0.78 : ouro ? 0.64 : 0.55;
      const abertura = bruxa ? 0.035 : escamas ? 0.165 : abismo ? 0.079 : 0.128;
      const x = 0.009 + abertura * t + u * (0.153 - (bruxa ? 0 : 0.042) * t);
      const assimetria = sombria && l < 0 ? 0.18 : 0;
      const bico = bruxa || folhas ? 0.059 * Math.sin(11 * s) : 0.082 * Math.abs(s);
      const y = topo - 0.063 - t * (comprimento + assimetria) + bico * t ** 3;
      const z = centro + 0.214 - 0.061 * u * u - 0.042 * t + 0.014 * Math.sin(5 * s + t);
      return V(l * x + (sombria ? 0.09 * (1 - t) : 0), y, z);
    };
    g.add(new THREE.Mesh(painel(10, 10, corte.tecido, aba), pano));
    if (!bruxa && !sombria) {
      pregar(g, Array.from({ length: 12 }, (_, i) => aba(-1, i / 11)), metal, ouro ? 0.008 : 0.004);
    }
    if (indice === 0 && l === 1) {
      const fita = painel(4, 6, corte.ombro, (s, t) =>
        V(0.125 + 0.035 * s * (1 - t) + t * 0.077, topo - 0.052 - 0.24 * t, centro + 0.217 - 0.042 * t));
      g.add(new THREE.Mesh(fita, folhas ? detalhe : pano));
    }
    if (indice >= 1) {
      // Lua e leque sobem atrás da gola, em vez de cobrir a face.
      const asa = new THREE.Shape();
      asa.moveTo(0, 0);
      asa.lineTo(0.076, 0.012);
      if (indice === 1) asa.lineTo(0.145, 0.062);
      asa.lineTo(indice === 1 ? 0.149 : 0.126, 0.158);
      asa.lineTo(indice === 1 ? 0.092 : 0.024, 0.07);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(asa, { depth: 0.015, bevelSegments: 1, bevelSize: 0.003, bevelThickness: 0.004 }), detalhe);
      m.scale.x = l;
      m.position.set(l * 0.078, topo + 0.023, centro - 0.119);
      g.add(m);
    }
  }
  const saida: THREE.Object3D[] = [];
  c.prender('spine_03', g, saida);
  return saida;
}
