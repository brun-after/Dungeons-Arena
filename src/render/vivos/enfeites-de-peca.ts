// Os enfeites do estilo e da marca nas peças 3D (marco 46, 16/11/2026, D-189). O propósito dá a silhueta (o kit,
// armaduras-sombrias.ts); por cima dele:
// - o ESTILO, a persona (só visual): simples (sem enfeite, tons apagados), medieval (cravos de latão e o pano em cor
//   heráldica), colorida (o pano numa cor viva da semente), arcana (runas acesas nas bordas) e meme (um enfeite absurdo
//   e leve: o patinho no elmo, a flor no peito, o guizo na capa, o pompom na bota);
// - a MARCA do efeito, para a peça se reconhecer pelo que faz: espinhos (reflexo), garras (corpo a corpo), penas
//   (velocidade), filigrana (magia), brasa (o elemento) e placas (sem enfeite).
// Os pontos de cada peça são os de destaque (o gorjal, os ombros, a barra da capa, os punhos, os joelhos, os pés).

import * as THREE from 'three';
import type { PecaDeArmadura } from '../../progression/graus';
import { hashTexto } from '../../core/rng';
import { aceso, anel, chifre, comuns, Corpo, esfera, grupoEm, liso, metal, V, type PecaSombria } from './sombrio-base';

type Saida = THREE.Object3D[];
const LADOS = ['l', 'r'] as const;

/** Os ossos dos pontos de destaque de cada peça (dos dois lados quando o nome leva `*`). */
const PONTOS: Readonly<Record<PecaDeArmadura, readonly string[]>> = {
  cabeca: ['Head'],
  corpo: ['upperarm_*', 'spine_03'],
  capa: ['neck_01', 'spine_02'],
  maos: ['hand_*', 'lowerarm_*'],
  pernas: ['calf_*'],
  pes: ['foot_*'],
};
const pontosDe = (peca: PecaDeArmadura): string[] => PONTOS[peca].flatMap((o) => (o.endsWith('*') ? LADOS.map((l) => o.replace('*', l)) : [o]));

/** Um enfeite pequeno, no osso, com o deslocamento em metros do esqueleto. */
function noOsso(c: Corpo, osso: string, o: THREE.Object3D, saida: Saida, desloca = V()): void {
  const g = grupoEm(c, c.p(osso).add(desloca.multiplyScalar(c.u)));
  g.add(o);
  c.prender(osso, g, saida);
}

// ---------- estilo ----------

/** Troca a cor dos panos (os materiais com textura e pouco metal) por um tom; o material é clonado. */
function tingirPanos(objetos: readonly THREE.Object3D[], cor: THREE.Color, mistura: number): void {
  const feitos = new Map<THREE.Material, THREE.Material>();
  const trocar = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial) || !m.map || m.metalness > 0.5) return m;
    const pronto = feitos.get(m);
    if (pronto) return pronto;
    const novo = m.clone();
    novo.color.lerp(cor, mistura);
    feitos.set(m, novo);
    return novo;
  };
  for (const o of objetos) o.traverse((x) => {
    if (x instanceof THREE.Mesh) x.material = Array.isArray(x.material) ? x.material.map(trocar) : trocar(x.material as THREE.Material);
  });
}

const HERALDICAS = [0x7a1418, 0x173a7a, 0x1d5a2a, 0x6a5a14] as const;
const VIVAS = [0xd8343c, 0x2f7de0, 0x3cc05a, 0xe0b020, 0xb048d8, 0x20c0c0, 0xe0702a] as const;

function meme(c: Corpo, peca: PecaDeArmadura, saida: Saida): void {
  const amarelo = liso(0xf2d23c, 0.6), laranja = liso(0xf08a24, 0.6), rosa = liso(0xf27ab8, 0.7);
  if (peca === 'cabeca') {
    // o patinho de borracha no alto do elmo
    const pato = new THREE.Group();
    const corpoP = new THREE.Mesh(esfera(0.05, 12, 8), amarelo);
    corpoP.scale.set(1.2, 0.8, 1);
    const cab = new THREE.Mesh(esfera(0.032, 12, 8), amarelo);
    cab.position.set(0.04, 0.045, 0);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 6), laranja);
    bico.rotation.z = -Math.PI / 2;
    bico.position.set(0.078, 0.042, 0);
    pato.add(corpoP, cab, bico);
    pato.rotation.y = -Math.PI / 2;
    noOsso(c, 'Head', pato, saida, V(0, 0.3, 0));
  } else if (peca === 'corpo' || peca === 'maos') {
    // a flor (no peito, ou presa no punho)
    const flor = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(esfera(0.018, 8, 6), rosa);
      const a = (i / 5) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.022, Math.sin(a) * 0.022, 0);
      flor.add(p);
    }
    flor.add(new THREE.Mesh(esfera(0.014, 8, 6), amarelo));
    if (peca === 'corpo') noOsso(c, 'spine_03', flor, saida, V(0.08, 0.05, 0.16));
    else for (const l of LADOS) noOsso(c, `hand_${l}`, flor.clone(), saida, V(0, 0, 0.05));
  } else if (peca === 'capa') {
    const guizo = new THREE.Mesh(esfera(0.035, 12, 8), comuns().ouro);
    noOsso(c, 'spine_02', guizo, saida, V(0, -0.35, -0.2));
  } else {
    // o pompom colorido (na bota) e as meias listradas (na perneira)
    for (const l of LADOS) {
      if (peca === 'pes') noOsso(c, `foot_${l}`, new THREE.Mesh(esfera(0.035, 10, 8), rosa), saida, V(0, 0.05, 0.08));
      else for (let i = 0; i < 3; i++) {
        const faixa = anel(0.06, 0.008, i % 2 ? amarelo : rosa);
        faixa.rotation.x = Math.PI / 2;
        noOsso(c, `calf_${l}`, faixa, saida, V(0, -0.05 - i * 0.04, 0));
      }
    }
  }
}

/** Fecho de cada peça: ferro rebitado, esmalte heráldico ou geodo facetado. */
function fecho(c: Corpo, peca: PecaDeArmadura, grau: number, tinta: number, saida: Saida): void {
  const suporte = new THREE.Group();
  const placa = new THREE.Mesh(new THREE.OctahedronGeometry(1), grau < 2 ? comuns().latao : comuns().ouro);
  placa.scale.set(0.034, 0.046, 0.014);
  suporte.add(placa);
  if (grau >= 2) {
    const esmalte = new THREE.Mesh(new THREE.OctahedronGeometry(1), grau < 4 ? liso(tinta, 0.35) : aceso(tinta, 0.8));
    esmalte.position.z = 0.012;
    esmalte.scale.set(0.023, 0.034, 0.016);
    suporte.add(esmalte);
    if (grau >= 4) for (const lado of [-1, 1]) {
      const lasca = esmalte.clone();
      lasca.scale.multiplyScalar(0.62);
      lasca.position.set(lado * 0.025, 0.008, 0.008);
      lasca.rotation.z = -lado * 0.52;
      suporte.add(lasca);
    }
  }
  const locais: Record<PecaDeArmadura, [string, number, number]> = {
    cabeca: ['Head', 0.16, 0.12], corpo: ['spine_03', 0.03, 0.17],
    capa: ['spine_02', 0.04, -0.16], maos: ['hand_*', 0, 0.05],
    pernas: ['calf_*', -0.03, 0.07], pes: ['foot_*', 0.05, 0.09],
  };
  const [osso, altura, frente] = locais[peca];
  if (frente < 0) suporte.rotation.y = Math.PI;
  for (const alvo of osso.endsWith('*') ? LADOS.map(l => osso.replace('*', l)) : [osso]) {
    noOsso(c, alvo, suporte.clone(), saida, V(0, altura, frente));
  }
}

/** Crista de louros, viseira ogival ou placas de basalto. */
export function elmoDeEstilo(c: Corpo, estilo: string): PecaSombria {
  const saida: Saida = [];
  const g = new THREE.Group();
  const folha = (pontos: number[][], material: THREE.Material, fundo: number) => {
    const forma = new THREE.Shape(pontos.map(([x = 0, y = 0]) => new THREE.Vector2(x, y)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.008, bevelEnabled: false }), material);
    m.position.z = fundo;
    g.add(m);
    return m;
  };
  // Anéis do casco. A abertura sobe na frente e deixa a nuca protegida.
  const vertices: number[] = [], indices: number[] = [], uv: number[] = [];
  const elemental = estilo === 'arcana', gotico = estilo === 'medieval';
  const lados = elemental ? 9 : 32;
  const raios = [0.98, 1, 0.9, 0.58, 0.035];
  for (const [j, raio] of raios.entries()) for (let i = 0; i <= lados; i++) {
    const a = 2*Math.PI*i/lados, frente = Math.cos(a);
    const altura = [0.05 + 0.08*frente, 0.148 + 0.025*frente, 0.196, 0.23, gotico ? 0.282 : 0.253][j] ?? 0;
    const lasca = elemental ? 0.009*Math.sin((i%lados)*5+j*2) : 0;
    vertices.push(Math.sin(a)*raio*0.115, altura+lasca, 0.009+frente*raio*0.142);
    uv.push(i/lados, j/(raios.length-1));
    if (j === 0 || i === 0) continue;
    const n = j*(lados+1)+i, anterior = n-lados-1;
    indices.push(anterior-1, anterior, n-1, anterior, n, n-1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3)); geo.setIndex(indices);
  const casco = elemental ? geo.toNonIndexed() : geo;
  casco.computeVertexNormals();
  const mat = metal(elemental ? '#52483e' : gotico ? '#77818a' : '#77716b', 39, elemental ? 0.34 : 0.7, 0.48);
  g.add(new THREE.Mesh(casco, mat));
  if (estilo === 'colorida') {
    const pluma = liso(0xe7dcc1, 0.94);
    for (let i = 0; i < 4; i++) {
      const f = folha([[-0.032,0.244],[0.004,0.285],[0.059,0.314],[0.116,0.305],[0.168,0.267],[0.20,0.195],[0.154,0.245],[0.137,0.237],[0.104,0.263],[0.083,0.255],[0.045,0.274],[0,0.247]], pluma, 0);
      f.rotation.y = Math.PI/2 + (i-1.5)*0.11;
      f.position.set((i-1.5)*0.008,-Math.abs(i-1.5)*0.009,0.044);
    }
    const aba = new THREE.Mesh(new THREE.SphereGeometry(1,24,8,0,Math.PI*2,0,Math.PI/2), comuns().latao);
    aba.scale.set(0.134,0.025,0.174); aba.position.set(0,0.142,0.013); g.add(aba);
    for (const lado of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = lado * (0.065 + 0.017 * i), y = 0.16 + i * 0.021;
      const f = folha([[x,y], [x + lado*0.023,y+0.014], [x + lado*0.034,y+0.055], [x,y+0.026]], comuns().ouro, 0.084-i*0.024);
      f.rotation.y = lado * 0.16;
    }
  } else if (estilo === 'medieval') {
    for (const lado of [-1, 1]) {
      // Viseira em duas faces com fenda contínua sob a sobrancelha.
      const aba = folha([[0,0.158],[lado*0.103,0.139],[lado*0.094,0.123],[lado*0.025,0.132],[0,0.115]], mat, 0.163);
      aba.rotation.y = lado*0.44;
      const bochecha = folha([[0,0.103],[lado*0.034,0.118],[lado*0.10,0.109],[lado*0.096,0.055],[lado*0.034,0.019],[0,0.012]], mat, 0.163);
      bochecha.rotation.y = lado*0.44;
      for (let i=0;i<3;i++) {
        const x=lado*(0.032+i*0.021);
        const respiro=folha([[x,0.096],[x+lado*0.007,0.091],[x+lado*0.003,0.065],[x-lado*0.003,0.066]],liso(0x25232a),0.174);
        respiro.rotation.y=bochecha.rotation.y;
      }
    }
  } else if (estilo === 'arcana') {
    const pedra = liso(0x353438, 0.88);
    const veio = aceso(0x5ac8ac, 0.48);
    for(const lado of [-1,1]) {
      const crista=folha([[lado*0.012,0.163],[lado*0.062,0.213],[lado*0.099,0.248],[lado*0.123,0.212],[lado*0.105,0.127],[lado*0.088,0.091],[lado*0.077,0.145]],mat,0.096);
      crista.rotation.y=lado*0.35;
      const sobrancelha=folha([[lado*0.012,0.16],[lado*0.085,0.19],[lado*0.074,0.163],[lado*0.019,0.149]],veio,0.151);
      sobrancelha.rotation.y=lado*0.33;
    }
    const face = folha([[-0.103,0.154],[-0.05,0.158],[-0.015,0.116],[-0.042,0.075],[-0.056,0.015],[-0.098,0.046]], pedra, 0.151);
    face.rotation.y = -0.43;
    const fissura = folha([[-0.09,0.138],[-0.053,0.112],[-0.063,0.089],[-0.047,0.072],[-0.069,0.087],[-0.06,0.111]], veio, 0.16);
    fissura.rotation.y = face.rotation.y;
    for (let i = 0; i < 4; i++) {
      const x = -0.102 + i*0.049, y = 0.125 + Math.sin(i)*0.022;
      folha([[x,y], [x+0.009,y+0.048], [x+0.035,y+0.06], [x+0.05,y+0.025], [x+0.032,y-0.005]], pedra, 0.107);
    }
  }
  // As abas acompanham as têmporas; o espaço entre elas mantém o rosto livre.
  for (const lado of [-1,1]) {
    const lateral = estilo === 'colorida'
      ? [[-0.061,0.112],[0.037,0.139],[0.068,0.086],[0.034,0.016],[-0.042,0.039]]
      : estilo === 'medieval'
        ? [[-0.081,0.15],[0.057,0.145],[0.079,0.083],[0.041,0.086],[-0.012,-0.006],[-0.086,-0.026]]
        : [[-0.068,0.141],[0.033,0.151],[0.078,0.105],[0.052,0.075],[0.066,0.051],[-0.011,0.024],[-0.077,0.059]];
    const aba = folha(lateral,mat,0);
    aba.rotation.y = lado*Math.PI/2;
    aba.position.set(lado*0.105,0,0.003);
  }
  noOsso(c, 'Head', g, saida);
  return { extras: saida, esconder: 'Hood|Hair' };
}

/** O estilo da peça (a persona): tinge os panos e acrescenta os enfeites dele. */
export function estilizar(c: Corpo, peca: PecaDeArmadura, estilo: string, semente: string, base: PecaSombria, grau = 0): Saida {
  const saida: Saida = [];
  const n = hashTexto(semente);
  fecho(c, peca, grau, VIVAS[n % VIVAS.length] ?? 0x20c0c0, saida);
  const todos = [...base.extras, ...(base.tecido ? [new THREE.Mesh(undefined, base.tecido)] : [])];
  if (estilo === 'simples') tingirPanos(todos, new THREE.Color(0x6a665e), 0.35);
  else if (estilo === 'colorida') tingirPanos(todos, new THREE.Color(VIVAS[n % VIVAS.length] ?? 0xd8343c), 0.55);
  else if (estilo === 'medieval') {
    tingirPanos(todos, new THREE.Color(HERALDICAS[n % HERALDICAS.length] ?? 0x7a1418), 0.45);
    // os cravos de latão nos pontos de destaque
    for (const osso of pontosDe(peca)) noOsso(c, osso, new THREE.Mesh(esfera(0.016, 8, 6), comuns().latao), saida, V(0, 0.02, 0.07));
  } else if (estilo === 'arcana') {
    const runa = aceso(0x8a7cff, 1.6);
    for (const osso of pontosDe(peca)) {
      const aro = anel(peca === 'cabeca' ? 0.13 : 0.07, 0.005, runa);
      aro.rotation.x = Math.PI / 2;
      noOsso(c, osso, aro, saida, V(0, peca === 'cabeca' ? 0.16 : 0, 0));
    }
  } else if (estilo === 'meme') meme(c, peca, saida);
  // o tecido tingido volta ao kit (o traje por baixo pega a cor nova)
  const tecido = todos.at(-1);
  if (base.tecido && tecido instanceof THREE.Mesh) base.tecido = tecido.material as THREE.Material;
  return saida;
}

// ---------- marca do efeito ----------

/** A marca do efeito nos pontos da peça (cresce um pouco com o grau). */
export function marcar(c: Corpo, peca: PecaDeArmadura, marca: string, grau: number, cor: number | null): Saida {
  const saida: Saida = [];
  const k = 0.8 + grau * 0.08;
  const ferro = comuns().ferro;
  for (const osso of pontosDe(peca)) {
    const lado = osso.endsWith('_r') ? -1 : 1;
    if (marca === 'espinhos') {
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.012 * k, 0.07 * k, 6), ferro);
        cone.position.set(lado * 0.05, 0.03 + i * 0.035, -0.02);
        cone.rotation.z = -lado * 1.1;
        noOsso(c, osso, cone, saida);
      }
    } else if (marca === 'garras' && (peca === 'maos' || peca === 'pes')) {
      for (let i = 0; i < 3; i++) {
        const garra = chifre(0.06 * k, 0.008, 1.1, liso(0x1a1614, 0.5, 0.4), 6);
        garra.rotation.x = Math.PI / 2;
        noOsso(c, osso, garra, saida, V((i - 1) * 0.02, peca === 'pes' ? 0 : -0.02, 0.09));
      }
    } else if (marca === 'penas') {
      for (let i = 0; i < 3; i++) {
        const pena = chifre(0.11 * k, 0.012, 0.6, liso(0x1c1c22, 0.9), 6);
        pena.scale.set(1.6, 1, 0.35);
        pena.rotation.set(-0.5, 0, lado * (0.3 + i * 0.25));
        noOsso(c, osso, pena, saida, V(lado * 0.04, 0.03, -0.04));
      }
    } else if (marca === 'filigrana') {
      for (let i = 0; i < 2; i++) {
        const fio = anel(0.055 + i * 0.012, 0.0035, comuns().ouro, Math.PI * 1.3);
        fio.rotation.set(Math.PI / 2, 0, i * 1.2);
        noOsso(c, osso, fio, saida);
      }
    } else if (marca === 'brasa') {
      const brasa = aceso(cor ?? 0xff7b39, 2);
      for (let i = 0; i < 2; i++) noOsso(c, osso, new THREE.Mesh(esfera(0.012, 8, 6), brasa), saida, V(lado * 0.03 * (i + 1), -0.02, 0.06));
    }
  }
  return saida;
}
