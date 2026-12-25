// 24/12/2026 (D-243): os três guardiões de O Último Sino que não têm corpo de gente, no estilo sombrio dos outros chefes:
// o Devorador de Ecos (a fera que engoliu o bronze), Téssaro (o astrolábio que prendeu o céu) e a Cerva dos Mil Lutos.
// Os pivôs levam nome `f_…`, para o palco assar os clipes, e as peças de cada pivô saem fundidas por material.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Escultura } from '../druida/escultura';
import { aceso, anel, caixa, chifre, esfera, metal, pano, seg, sorteio, torno, V } from '../sombrio-base';
import { animarQuadrupede, arco, ciclo, pivo, raizDe, suave, type EstadoFera, type Fera, type Perna } from './kit';
import { badalo, chifreDeLado, corrente, escalado, flamula, gravado, mascaraMortuaria, metaisDoSino, pergaminho, por, rachado, sino, tomado, vara } from './sino-pecas';

type Ponto = [number, number, number];
const LADOS = [-1, 1] as const;
const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);
const ehGolpe = (e: EstadoFera): boolean => e === 'golpe' || e === 'golpe2' || e === 'golpe3';

/** A projeção em caixa da textura: cada triângulo recebe as coordenadas do plano que ele olha, na escala do material. */
function projetar(geo: THREE.BufferGeometry, lado: number): void {
  const p = geo.getAttribute('position') as THREE.BufferAttribute, uv = new Float32Array(p.count * 2);
  const a = V(), b = V(), c = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const nx = Math.abs(b.x), ny = Math.abs(b.y), nz = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      uv[k * 2] = (nx > ny && nx > nz ? z : x) / lado;
      uv[k * 2 + 1] = (ny >= nx && ny >= nz ? z : y) / lado;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Junta, por material, as malhas que andam com cada pivô (dezenas de peças viram poucas chamadas de desenho). */
export function fundirPorPivo(grupo: THREE.Group): void {
  grupo.updateMatrixWorld(true);
  const pivos: THREE.Object3D[] = [grupo];
  grupo.traverse((o) => { if (o.name.startsWith('f_')) pivos.push(o); });
  const donoDe = (o: THREE.Object3D): THREE.Object3D => {
    let p: THREE.Object3D | null = o.parent;
    while (p && p !== grupo && !p.name.startsWith('f_')) p = p.parent;
    return p ?? grupo;
  };
  const lotes = new Map<THREE.Object3D, Map<THREE.Material, THREE.BufferGeometry[]>>();
  grupo.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const dono = donoDe(m);
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().copy(dono.matrixWorld).invert().multiply(m.matrixWorld));
    const cor = m.material instanceof THREE.MeshStandardMaterial && m.material.vertexColors;
    for (const n of Object.keys(geo.attributes)) if (!(['position', 'normal', 'uv'].includes(n) || (cor && n === 'color'))) geo.deleteAttribute(n);
    if (!geo.hasAttribute('uv')) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    const lado: unknown = m.material.userData.projecao;
    if (typeof lado === 'number') projetar(geo, lado);
    const doDono = lotes.get(dono) ?? new Map<THREE.Material, THREE.BufferGeometry[]>();
    doDono.set(m.material, [...(doDono.get(m.material) ?? []), geo]);
    lotes.set(dono, doDono);
  });
  for (const p of pivos) {
    for (const filho of [...p.children]) if (!filho.name.startsWith('f_')) p.remove(filho);
    for (const [m, partes] of lotes.get(p) ?? []) p.add(mesh(mergeGeometries(partes), m));
  }
}

/** Uma perna esculpida em dois pivôs (a coxa e a canela), como as do kit, para os animadores de quatro patas. */
function perna(pai: THREE.Object3D, i: number, em: Ponto, joelho: Ponto, fase: number, montarCoxa: (e: Escultura) => void, montarCanela: (e: Escultura, g: THREE.Group) => void, m?: THREE.Material): Perna {
  const coxa = pivo(`coxa${String(i)}`, pai, ...em);
  const a = new Escultura();
  montarCoxa(a);
  const x = a.montar(coxa);
  const canela = pivo(`canela${String(i)}`, coxa, ...joelho);
  const b = new Escultura();
  montarCanela(b, canela);
  const y = b.montar(canela);
  if (m) x.material = y.material = m;
  return { coxa, canela, fase, frente: em[2] > 0, lado: Math.sign(em[0]) };
}

/** O couro da fera: placas miúdas com sulcos fundos (cor e relevo) e os veios por onde o que ela engoliu ainda acende. */
function couroVivo(luz: number, forca: number, semente: number, placas = 620, projecao = 0.62): THREE.MeshStandardMaterial {
  const N = 512;
  const tela = (fundo: string): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    if (!g) throw new Error('sem canvas 2d');
    g.fillStyle = fundo;
    g.fillRect(0, 0, N, N);
    return [c, g];
  };
  const r = sorteio(semente);
  const [cor, g] = tela(placas ? '#3a3a3a' : '#d2d2d2'), [veios, e] = tela('#000');
  // as placas: manchas claras com a borda escura, repetidas nas beiras para a emenda fechar
  for (let i = 0; i < placas; i++) {
    const x = r() * N, y = r() * N, t = 9 + r() * 20, giro = r() * Math.PI, claro = 118 + Math.floor(r() * 110);
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      if (x + dx < -40 || x + dx > N + 40 || y + dy < -40 || y + dy > N + 40) continue;
      const luzDaPlaca = g.createRadialGradient(x + dx - t * 0.25, y + dy - t * 0.25, 0, x + dx, y + dy, t);
      luzDaPlaca.addColorStop(0, `rgb(${String(claro)},${String(claro)},${String(claro)})`);
      luzDaPlaca.addColorStop(0.72, `rgb(${String(Math.round(claro * 0.72))},${String(Math.round(claro * 0.72))},${String(Math.round(claro * 0.72))})`);
      luzDaPlaca.addColorStop(1, 'rgb(44,44,44)');
      g.fillStyle = luzDaPlaca;
      g.beginPath();
      g.ellipse(x + dx, y + dy, t, t * (0.6 + (i % 5) * 0.08), giro, 0, Math.PI * 2);
      g.fill();
    }
  }
  // sem placas, o pelo curto: riscos finos no comprimento e manchas de poeira
  if (!placas) for (let i = 0; i < 5200; i++) {
    const x = r() * N, y = r() * N, claro = r() < 0.55 ? 60 : 255;
    g.strokeStyle = `rgba(${String(claro)},${String(claro)},${String(claro)},${(0.05 + r() * 0.16).toFixed(2)})`;
    g.lineWidth = 0.7 + r() * 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 7, y + 8 + r() * 15); g.stroke();
  }
  for (let i = 0; i < 11; i++) {
    let x = r() * N, y = r() * N, rumo = r() * Math.PI * 2;
    for (let k = 0; k < 16; k++) {
      const nx = x + Math.cos(rumo) * 20, ny = y + Math.sin(rumo) * 20;
      for (const [largura, tom] of [[9, 'rgba(255,255,255,0.12)'], [2.6, 'rgba(255,255,255,0.9)']] as const) {
        e.strokeStyle = tom;
        e.lineWidth = largura * (1 - k / 18);
        e.beginPath(); e.moveTo(x, y); e.lineTo(nx, ny); e.stroke();
      }
      x = nx;
      y = ny;
      rumo += (r() - 0.5) * 1.3;
    }
  }
  const textura = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: textura(cor, false), bumpMap: textura(cor, false), bumpScale: placas ? 2.4 : 0.9, roughness: 0.62, metalness: 0.08, emissive: luz, emissiveIntensity: forca, emissiveMap: textura(veios, true) });
  m.userData.projecao = projecao;
  return m;
}
/** Uma dobra (ou costela) deitada na superfície do tronco: do ângulo `a0` ao `a1` da elipse, 0 = o alto do lombo. */
function aoRedor(e: Escultura, cor: number, z: number, [cy, rx, ry]: Ponto, a0: number, a1: number, grossura: number, pontas = 0.15): void {
  const meio = (a0 + a1) / 2, k = 1 / Math.cos((a1 - a0) / 2);
  const em = (a: number, f: number): Ponto => [Math.sin(a) * rx * f, cy + Math.cos(a) * ry * f, z];
  e.arco(cor, em(a0, 1), em(meio, k), em(a1, 1), grossura, grossura, pontas, pontas);
}

/** O Devorador de Ecos: a fera inchada, de couro violeta quase negro, com os veios magenta, com o sino atravessado na garganta, os
 * dentes em duas fileiras, o bronze que lhe furou o lombo e o lamento aceso por dentro. */
export function devoradorDeEcos(): Fera {
  const { grupo, raiz } = raizDe();
  const s = metaisDoSino();
  const COURO = 0x3a2272, DOBRA = 0x1d1046, VENTRE = 0x8c1657, LUZ = 0xe04cff;
  const ALTURA = 0.72;
  const couro = couroVivo(0xd63cff, 1.5, 829);
  const eco = aceso(LUZ, 0.85), carne = metal('#8c0f3c', 821, 0.05, 0.55), escuro = metal('#0d080b', 822, 0, 1);
  const bronze = rachado(s.bronze, LUZ, 1.1, 823, 7), caco = metal('#a06a1c', 824, 0.85, 0.55);
  const apoio = pivo('apoio', raiz, 0, ALTURA, 0);
  const tronco = pivo('tronco', apoio);

  const corpo = new Escultura();
  corpo.perfil(COURO, [[-0.86, -0.1, 0, 0], [-0.72, -0.06, 0.27, 0.26], [-0.42, 0.02, 0.45, 0.43], [-0.05, 0.1, 0.54, 0.53], [0.24, 0.17, 0.52, 0.5], [0.44, 0.12, 0.44, 0.42], [0.52, 0.08, 0, 0]]);
  corpo.volume(VENTRE, 0, -0.17, -0.06, 0.45, 0.34, 0.56);
  for (const l of LADOS) {
    corpo.volume(COURO, l * 0.4, 0.2, 0.26, 0.24, 0.29, 0.27);
    corpo.volume(COURO, l * 0.31, -0.02, -0.52, 0.2, 0.25, 0.25);
    // as dobras do couro esticado, as costelas que aparecem por baixo e as pregas do pescoço
    const secoes: readonly (readonly [number, Ponto])[] = [[0.2, [0.16, 0.52, 0.5]], [0.05, [0.13, 0.54, 0.52]], [-0.1, [0.09, 0.535, 0.525]], [-0.25, [0.05, 0.5, 0.48]], [-0.4, [0.02, 0.455, 0.435]], [-0.55, [-0.02, 0.38, 0.36]]];
    for (const [i, [z, el]] of secoes.entries()) aoRedor(corpo, i % 2 ? COURO : DOBRA, z, el, l * 0.32, l * 1.75, 0.055 - i * 0.004);
    for (let i = 0; i < 3; i++) aoRedor(corpo, DOBRA, 0.36 + i * 0.045, [0.13 - i * 0.015, 0.47 - i * 0.02, 0.45 - i * 0.02], l * 0.15, l * 1.6, 0.05);
  }
  for (let i = 0; i < 9; i++) corpo.volume(DOBRA, 0, 0.66 - Math.abs(i - 2) * 0.022 - (i > 4 ? (i - 4) * 0.045 : 0), 0.26 - i * 0.115, 0.05, 0.085, 0.06);
  corpo.montar(tronco).material = couro;
  // o bronze engolido: a boca do sino forçando o ventre, a pele aberta em fendas de luz e os cacos que saíram pelo lombo
  tronco.add(por(escalado(anel(0.4, 0.045, rachado(metal('#2c165c', 825, 0.05, 0.8), LUZ, 1.2, 826, 12, [3, 1])), 1, 1.02, 1), 0, -0.1, -0.12, 0.42, 0, 0));
  for (const l of LADOS) tronco.add(por(escalado(mesh(esfera(0.3, 18, 12), rachado(metal('#2c165c', 825, 0.05, 0.85), LUZ, 1.3, 827, 10)), 0.7, 0.75, 1.1), l * 0.3, -0.1, -0.16));
  const r = sorteio(828);
  for (let i = 0; i < 9; i++) {
    const z = 0.22 - i * 0.1, l = i % 2 ? 1 : -1, h = 0.2 + r() * 0.24;
    const lasca = torno([[0.11, -0.5], [0.09, 0], [0.035, 0.42], [0.012, 0.5]], i % 3 ? caco : s.verdete, 7, 1.15, -0.57);
    tronco.add(por(escalado(lasca, 1, h, 1), l * (0.1 + r() * 0.16), 0.56 - Math.max(0, i - 4) * 0.045, z, -0.45 - r() * 0.35, l * 0.4, -l * (0.25 + r() * 0.4)));
  }

  // a cabeça é quase só boca: a mandíbula de cima com o focinho aberto, a de baixo larga como uma pá
  const pescoco = pivo('pescoco', tronco, 0, 0.1, 0.38);
  const cabeca = pivo('cabeca', pescoco, 0, 0.05, 0.06);
  const cima = new Escultura();
  cima.perfil(COURO, [[-0.16, 0.05, 0.3, 0.26], [0.02, 0.16, 0.42, 0.24], [0.24, 0.215, 0.42, 0.17], [0.46, 0.19, 0.35, 0.125], [0.6, 0.15, 0.24, 0.085], [0.66, 0.13, 0, 0]]);
  for (const l of LADOS) {
    cima.volume(COURO, l * 0.23, 0.35, 0.16, 0.12, 0.085, 0.17);
    cima.arco(DOBRA, [l * 0.38, 0.12, 0.02], [l * 0.45, 0.13, 0.3], [l * 0.22, 0.09, 0.62], 0.05, 0.045, 0.4, 0.6);
    for (let i = 0; i < 3; i++) cima.arco(DOBRA, [l * 0.03, 0.4 - i * 0.05, 0.12 + i * 0.13], [l * 0.17, 0.41 - i * 0.05, 0.16 + i * 0.13], [l * 0.31, 0.27 - i * 0.04, 0.1 + i * 0.13], 0.03, 0.026, 0.3, 0.3);
    cima.volume(DOBRA, l * 0.07, 0.235, 0.6, 0.04, 0.032, 0.04);
  }
  cima.montar(cabeca).material = couro;
  for (const [x, y, z, t] of [[0.17, 0.375, 0.27, 0.032], [-0.2, 0.36, 0.25, 0.026], [0.27, 0.33, 0.2, 0.02], [-0.11, 0.395, 0.29, 0.018], [-0.3, 0.3, 0.2, 0.017], [0.09, 0.41, 0.24, 0.014]] as const) {
    cabeca.add(por(mesh(esfera(t * 1.45, 12, 8), escuro), x, y - 0.006, z - 0.01), por(escalado(mesh(esfera(t, 12, 8), eco), 1, 0.72, 1), x, y, z + t * 0.8));
  }
  const mandibula = pivo('mandibula', cabeca, 0, -0.06, 0.02);
  const baixo = new Escultura();
  baixo.perfil(COURO, [[-0.12, -0.1, 0.32, 0.2], [0.08, -0.2, 0.42, 0.13], [0.32, -0.23, 0.42, 0.095], [0.54, -0.18, 0.33, 0.08], [0.66, -0.13, 0.2, 0.06], [0.71, -0.11, 0, 0]]);
  for (const l of LADOS) {
    baixo.arco(DOBRA, [l * 0.36, -0.1, -0.02], [l * 0.46, -0.16, 0.3], [l * 0.2, -0.07, 0.68], 0.055, 0.045, 0.4, 0.6);
    baixo.arco(DOBRA, [l * 0.16, -0.3, 0.42], [l * 0.24, -0.4, 0.3], [l * 0.18, -0.52, 0.06], 0.05, 0.04, 0.2, 0.3);
  }
  baixo.montar(mandibula).material = couro;
  mandibula.add(por(escalado(mesh(esfera(0.3, 20, 10), carne), 1.18, 0.16, 1.05), 0, -0.13, 0.3));
  // a garganta: a carne, o escuro e o sino atravessado, com o badalo solto e a corrente que ele não conseguiu engolir
  cabeca.add(por(escalado(mesh(esfera(0.34, 22, 14), escuro), 1.1, 0.72, 0.5), 0, 0.0, 0.0), por(escalado(anel(0.31, 0.055, carne), 1.1, 0.78, 1), 0, 0.0, 0.08));
  cabeca.add(por(sino(0.24, 0.36, bronze, s.ouro), 0.02, -0.01, 0.13, Math.PI / 2 - 0.35, 0, 0.42), por(badalo(0.3, 0.052, s.negro), 0.03, -0.05, 0.27, Math.PI / 2 - 0.9, 0, 0.3), por(mesh(esfera(0.1, 14, 10), eco), 0.02, 0, 0.12));
  corrente(cabeca, [V(-0.16, 0.0, 0.2), V(-0.3, -0.1, 0.46), V(-0.4, -0.24, 0.5), V(-0.42, -0.5, 0.45), V(-0.4, -0.72, 0.48)], 0.075, s.negro);
  // os dentes: duas fileiras tortas em cada mandíbula
  for (const [alvo, y, sentido] of [[cabeca, 0.085, -1], [mandibula, -0.075, 1]] as const) for (let f = 0; f < 2; f++) {
    const n = 17 - f * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.75, recuo = 1 - f * 0.2;
      const h = (f ? 0.075 : 0.12) * (0.6 + r() * 0.75) * (i % 5 === 2 ? 1.5 : 1);
      const dente = chifre(h, 0.021, 0.7, s.osso, 5);
      alvo.add(por(dente, Math.sin(a) * 0.395 * recuo, y + sentido * -0.01, 0.2 + Math.cos(a) * 0.44 * recuo - (Math.abs(a) > 1.2 ? 0.08 : 0), sentido > 0 ? 0 : Math.PI, sentido > 0 ? a + Math.PI : -a, (r() - 0.5) * 0.4));
    }
  }

  // os braços de arrastar o corpo e as patas de trás, curtas
  const garras = (g: THREE.Object3D, y: number, z: number, t: number, n: number) => {
    for (let i = 0; i < n; i++) g.add(por(chifre(t, t * 0.2, 1.1, s.osso, 6), (i - (n - 1) / 2) * t * 0.62, y, z + t * 0.2, Math.PI / 2 - 0.15, (i - (n - 1) / 2) * 0.22, 0));
  };
  const ps = LADOS.flatMap((l, i) => [
    perna(tronco, i, [l * 0.5, 0.14, 0.3], [l * 0.13, -0.42, 0.03], l > 0 ? 0 : Math.PI, (e) => {
      e.arco(COURO, [0, 0.1, 0], [l * 0.15, -0.14, -0.02], [l * 0.13, -0.44, 0.03], 0.19, 0.2, 0.5, 0.85);
      e.volume(COURO, l * 0.13, -0.42, 0.02, 0.135, 0.12, 0.14);
      for (let k = 0; k < 3; k++) e.arco(DOBRA, [l * 0.12, 0.08 - k * 0.12, 0.13], [l * 0.24, -0.02 - k * 0.12, 0.04], [l * 0.2, -0.09 - k * 0.12, -0.13], 0.034, 0.03, 0.2, 0.2);
    }, (e, g) => {
      e.arco(COURO, [0, 0.03, 0], [l * 0.03, -0.18, 0.05], [0, -0.37, 0.06], 0.14, 0.14, 0.72, 1.02);
      e.volume(DOBRA, 0, -0.39, 0.12, 0.15, 0.065, 0.17);
      garras(g, -0.4, 0.24, 0.17, 4);
    }, couro),
    perna(tronco, i + 2, [l * 0.33, -0.06, -0.5], [l * 0.05, -0.3, 0.05], l > 0 ? Math.PI : 0, (e) => { e.arco(COURO, [0, 0.12, 0], [l * 0.1, -0.09, 0.03], [l * 0.05, -0.32, 0.05], 0.18, 0.19, 0.5, 0.85); e.volume(COURO, l * 0.05, -0.3, 0.05, 0.115, 0.1, 0.12); }, (e, g) => {
      e.arco(COURO, [0, 0.03, 0], [0, -0.14, -0.02], [0, -0.29, 0.02], 0.1, 0.1, 0.9, 0.95);
      e.volume(DOBRA, 0, -0.32, 0.07, 0.11, 0.05, 0.13);
      garras(g, -0.33, 0.16, 0.1, 3);
    }, couro),
  ]);
  const rabo = pivo('rabo', tronco, 0, 0.02, -0.72);
  const cauda = new Escultura();
  cauda.arco(COURO, [0, 0.05, 0.05], [0, -0.34, 0.03], [0, -0.62, 0.16], 0.15, 0.13, 0.12, 0.95);
  cauda.montar(rabo).material = couro;
  fundirPorPivo(grupo);
  return {
    grupo,
    animar(estado, f) {
      animarQuadrupede({ raiz, apoio, tronco, pescoco, cabeca, mandibula, rabo, pernas: ps, altura: ALTURA }, estado, f, { passo: 0.4, bote: 0.34 });
      rabo.rotation.set(0.75, 0, 0.2 * ciclo(f));
      const abre = 0.16 + (estado === 'parado' ? 0.07 * ciclo(f) : estado === 'morte' ? 0.35 * f : 0);
      if (ehGolpe(estado)) mandibula.rotation.x = abre + 0.62 * arco(f, 0.4);
      else if (estado === 'conjurar') {
        // o eco sai pela boca: a fera se ergue, incha e escancara
        const u = arco(f, 0.55);
        apoio.rotation.x = -0.24 * u;
        pescoco.rotation.x = -0.26 * u;
        mandibula.rotation.x = abre + 0.8 * u;
        tronco.scale.setScalar(1 + 0.07 * u);
        for (const p of ps) p.coxa.rotation.x = p.frente ? 0.3 * u : 0.2 * u;
      } else mandibula.rotation.x = abre;
      cabeca.rotation.x += 0.05;
    },
  };
}

/** O vidro escuro com as estrelas presas e as linhas das constelações. */
function ceuPreso(luz: number): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 512);
  const r = sorteio(831);
  for (let k = 0; k < 13; k++) {
    let x = 30 + r() * 450, y = 60 + r() * 390;
    for (let i = 0; i < 5; i++) {
      const nx = Math.min(505, Math.max(6, x + (r() - 0.5) * 120)), ny = Math.min(470, Math.max(40, y + (r() - 0.5) * 90));
      g.strokeStyle = 'rgba(255,255,255,0.3)';
      g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, 1.8 + r() * 2.8, 0, Math.PI * 2); g.fill();
      x = nx;
      y = ny;
    }
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${(0.2 + r() * 0.6).toFixed(2)})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 1.6, 1 + r() * 1.6); }
  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.repeat.set(2, 1);
  return new THREE.MeshStandardMaterial({ color: 0x0a144e, roughness: 0.12, metalness: 0.35, emissive: luz, emissiveIntensity: 1.5, emissiveMap: mapa });
}

/** Téssaro, o Céu Cativo: o globo de vidro escuro com as estrelas presas, a máscara mortuária em raios de sol, os aros de
 * ouro velho gravados, as garras que seguram o globo, os ponteiros de lâmina e as estrelas menores em gaiolas. */
export function ceuCativo(): Fera {
  const { grupo, raiz } = raizDe();
  const s = metaisDoSino();
  const LUZ = 0x8b86ff;
  const ouro = metal('#b5862a', 832, 0.95, 0.42), escuro = metal('#141f5c', 833, 0.8, 0.4), aco = metal('#8b98c4', 834, 0.92, 0.36);
  const nomes = gravado(metal('#122686', 838, 0.7, 0.36), 0xf2c04a, 0.8, 835, 4, [6, 1]), estrela = aceso(0xa9a4ff, 1);
  const ALTURA = 1.18;
  const nucleo = pivo('nucleo', raiz, 0, ALTURA, 0);
  const banda = (raio: number, alto: number, grosso: number, m: THREE.Material) => escalado(torno([[raio, -0.5], [raio + grosso, -0.5], [raio + grosso, 0.5], [raio, 0.5], [raio, -0.5]], m, 72), 1, alto, 1);
  const raioDeSol = (compr: number, larg: number, m: THREE.Material) => {
    const l = torno([[0, -0.5], [1, -0.38], [0.62, 0.05], [0, 0.5]], m, 4);
    return escalado(l, larg, compr, larg * 0.34);
  };

  nucleo.add(mesh(esfera(0.36, 40, 28), ceuPreso(LUZ)));
  // o berço: as quatro garras, o eixo e o pingente com o peso de estrela
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.add(por(chifre(0.62, 0.045, 2.0, ouro, 14), 0, -0.55, 0.05, 0.62, Math.PI, 0));
    g.children[0]?.rotation.set(-1.15, 0, 0);
    g.rotation.y = i * Math.PI / 2 + Math.PI / 4;
    nucleo.add(g);
  }
  nucleo.add(por(escalado(torno([[0, 0.5], [0.4, 0.42], [1, 0.2], [0.55, -0.02], [0.8, -0.16], [0.28, -0.34], [0, -0.5]], ouro, 20), 0.12, 0.3, 0.12), 0, -0.55, 0));
  corrente(nucleo, [V(0, -0.7, 0), V(0, -0.78, 0), V(0, -0.88, 0)], 0.055, escuro);
  nucleo.add(por(raioDeSol(0.24, 0.05, aco), 0, -1.0, 0, Math.PI));
  nucleo.add(por(escalado(torno([[0, 0.5], [0.22, 0.3], [0.7, 0.05], [0.4, -0.2], [1, -0.5]], ouro, 18), 0.1, 0.26, 0.1), 0, 0.47, 0));
  const lua = anel(0.12, 0.024, ouro, Math.PI * 1.35);
  nucleo.add(por(lua, 0, 0.72, 0, 0, 0, Math.PI * 0.83), por(escalado(mesh(new THREE.OctahedronGeometry(0.036), estrela), 1, 1.6, 1), 0, 0.72, 0));

  // o rosto: a máscara do morto em ouro velho, rachada, no meio dos raios
  const face = pivo('face', nucleo, 0, 0.02, 0.27);
  face.add(por(mascaraMortuaria(ouro, 0.2), 0, 0, 0.02), por(escalado(anel(0.225, 0.02, escuro), 1, 1.2, 1), 0, 0, 0.02));
  for (const l of LADOS) face.add(por(escalado(mesh(esfera(0.03, 12, 8), metal('#050409', 836, 0, 1)), 1.35, 0.7, 0.6), l * 0.073, 0.043, 0.215), por(escalado(mesh(esfera(0.012, 10, 8), estrela), 1.3, 0.8, 0.8), l * 0.073, 0.043, 0.232));
  for (const [x, y, h, z] of [[0.05, 0.16, 0.12, -0.35], [0.085, 0.075, 0.1, 0.4], [0.07, -0.02, 0.12, -0.25], [0.1, -0.1, 0.08, 0.5]] as const) face.add(por(caixa(0.006, h, 0.008, estrela), x, y, 0.232 - Math.abs(y - 0.03) * 0.42 - x * 0.35, 0, 0.35, z));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, longo = i % 2 === 0;
    if (i === 3) continue; // o raio que se partiu
    const h = longo ? 0.27 : 0.16;
    face.add(por(raioDeSol(h, longo ? 0.036 : 0.026, longo ? ouro : escuro), Math.sin(a) * (0.235 + h * 0.42), Math.cos(a) * (0.27 + h * 0.42), 0.0, 0, 0, -a));
  }

  // os três aros: o do meridiano com as marcas, o da eclíptica com os nomes e o de fora com as pontas
  const aros = [0, 1, 2].map((i) => pivo(`aro${String(i)}`, nucleo));
  const [meridiano, ecliptica, fora] = aros as [THREE.Group, THREE.Group, THREE.Group];
  meridiano.add(banda(0.6, 0.06, 0.018, ouro));
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; meridiano.add(por(caixa(i % 3 ? 0.005 : 0.01, i % 3 ? 0.03 : 0.055, 0.008, escuro), Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62, 0, a, 0)); }
  ecliptica.add(banda(0.71, 0.12, 0.014, nomes), por(anel(0.718, 0.011, ouro), 0, 0.062, 0, Math.PI / 2), por(anel(0.718, 0.011, ouro), 0, -0.062, 0, Math.PI / 2));
  fora.add(por(anel(0.83, 0.017, escuro), 0, 0, 0, Math.PI / 2), por(anel(0.795, 0.008, ouro), 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, h = i % 2 ? 0.1 : 0.19;
    fora.add(por(raioDeSol(h, 0.026, i % 2 ? escuro : aco), Math.sin(a) * (0.84 + h * 0.4), 0, Math.cos(a) * (0.84 + h * 0.4), Math.PI / 2, 0, -a));
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2, x = Math.sin(a) * 0.83, z = Math.cos(a) * 0.83;
    const gaiola = new THREE.Group();
    corrente(gaiola, [V(0, 0, 0), V(0, -0.05, 0), V(0, -0.1, 0)], 0.03, escuro);
    for (let j = 0; j < 3; j++) gaiola.add(por(anel(0.045, 0.0055, escuro), 0, -0.155, 0, 0, (j / 3) * Math.PI, 0));
    gaiola.add(por(anel(0.045, 0.0055, escuro), 0, -0.155, 0, Math.PI / 2), por(mesh(new THREE.OctahedronGeometry(0.022), estrela), 0, -0.155, 0));
    fora.add(por(gaiola, x, 0, z));
  }
  // os braços: dois ponteiros de relógio com fio de lâmina
  const bracos = LADOS.map((l) => {
    const b = pivo(`ponteiro${l > 0 ? 'd' : 'e'}`, nucleo, l * 0.5, -0.12, 0.1);
    b.add(mesh(esfera(0.062, 16, 12), ouro), por(anel(0.075, 0.012, escuro), 0, 0, 0, 0, Math.PI / 2, 0), vara(V(0, 0, 0), V(0, -0.34, 0), 0.024, 0.018, escuro));
    b.add(por(anel(0.062, 0.013, ouro), 0, -0.4, 0), por(escalado(mesh(new THREE.OctahedronGeometry(0.026), estrela), 1, 1.3, 1), 0, -0.4, 0), por(raioDeSol(0.62, 0.075, aco), 0, -0.76, 0, Math.PI), por(raioDeSol(0.4, 0.034, ouro), 0, -0.64, 0, Math.PI));
    for (const k of LADOS) b.add(chifreDeLado(0.13, 0.017, 1.3, ouro, k, 0.03, -0.5, 0, -0.5));
    return b;
  });
  fundirPorPivo(grupo);
  return {
    grupo,
    animar(estado, f) {
      const golpe = ehGolpe(estado) ? arco(f, 0.42) : 0, magia = estado === 'conjurar' ? arco(f, 0.6) : 0, morte = estado === 'morte' ? suave(f) : 0;
      const anda = estado === 'andar' || estado === 'correr' ? 1 : 0;
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      nucleo.position.set(0, ALTURA + 0.035 * ciclo(f) * (1 - morte) + 0.12 * magia - 0.62 * morte, 0.3 * golpe);
      nucleo.rotation.set(0.09 * anda + 0.24 * golpe - 0.12 * magia + 0.5 * morte, 0.05 * ciclo(f, 1), 0.03 * ciclo(f) * anda + 0.4 * morte);
      face.rotation.set(0.04 * ciclo(f, 0.8) + 0.5 * morte, 0, 0);
      // a volta fecha no sexto do aro: as marcas, os nomes e as pontas se repetem de seis em seis
      const passo = (f * Math.PI) / 3;
      const caem = 1 - morte;
      meridiano.rotation.set((Math.PI / 2 - 0.12) * caem, 0, (0.16 + 0.5 * golpe) * caem);
      meridiano.rotateY(passo);
      ecliptica.rotation.set((0.42 + 0.9 * golpe + 0.6 * magia) * caem, 0, (-0.3 + 0.2 * magia) * caem);
      ecliptica.rotateY(-passo + magia * Math.PI * 2);
      fora.rotation.set((-0.16 - 0.5 * golpe) * caem, 0, (0.12 + 0.35 * magia) * caem);
      fora.rotateY(passo - magia * Math.PI * 2);
      for (const [i, b] of bracos.entries()) {
        const l = i ? 1 : -1, primeiro = estado === 'golpe2' ? 1 - i : i;
        b.rotation.set(-0.2 - golpe * (primeiro ? 1.75 : 1.05) - 0.4 * anda, 0, l * (0.3 + 0.05 * ciclo(f, i) + 1.55 * magia - 0.25 * golpe));
        b.rotation.x += 0.9 * morte;
      }
    },
  };
}

/** O manto de luto sobre o lombo: segue o corpo por cima e cai reto dos lados, com a barra rasgada. */
function mantoDaCerva(m: THREE.Material): THREE.Mesh {
  const colunas = seg(26, 12), linhas = seg(34, 16);
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i <= colunas; i++) for (let j = 0; j <= linhas; j++) {
    const t = i / colunas, v = (j / linhas) * 2 - 1, av = Math.abs(v), l = Math.sign(v);
    const z = 0.46 - t * 1.08;
    const largo = 0.215 + 0.03 * Math.sin(t * Math.PI) - 0.05 * Math.sin(t * Math.PI) ** 6 + 0.012 * Math.sin(t * 40);
    const topo = 0.235 - 0.05 * Math.sin(t * Math.PI);
    const curva = Math.min(1, av / 0.42), cai = Math.max(0, av - 0.42) / 0.58;
    const ang = curva * Math.PI / 2, dobra = Math.sin(t * 34 + l) * 0.022 * cai;
    pos.push(l * (Math.sin(ang) * largo + cai * 0.055 + dobra), Math.cos(ang) * topo - cai * (0.72 + 0.12 * Math.sin(t * 11 + l)) + 0.02, z - cai * 0.05);
    uv.push(t + (l > 0 ? 0.5 : 0), 1 - av);
    if (i > 0 && j > 0) {
      const a = (i - 1) * (linhas + 1) + j - 1, b = a + linhas + 1;
      ind.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return mesh(g, m);
}

/** A Cerva dos Mil Lutos: o corpo magro azul-noite, rachado em ouro aceso, a caveira por rosto, a galhada branca que virou árvore (com as
 * fitas, os sininhos e as etiquetas de quem foi esquecido) e o manto de luto sobre o lombo. */
export function cervaDosLutos(): Fera {
  const { grupo, raiz } = raizDe();
  const s = metaisDoSino();
  const PELO = 0x3a3f9a, SOMBRA = 0x181652, CRINA = 0x120c34, OSSO = 0xf2ead8, GALHO = 0xfbf6ea, CASCO = 0x160a26;
  const ALTURA = 1.12;
  // o corpo que se partiu a cada luto e foi soldado com ouro aceso
  const pelo = couroVivo(0xffc24a, 1.7, 849, 0, 0.8);
  const alma = aceso(0xffd27a, 1.3), breu = metal('#070508', 841, 0, 1);
  const luto = tomado(pano('#4a0b52', 842, { rasgo: 0.6 }), [112, 20, 96], 0.4, 843, 130);
  const fitas = [pano('#b3176e', 844, { rasgo: 0.8 }), pano('#5f1488', 845, { rasgo: 0.8 }), pano('#c99a34', 846, { rasgo: 0.8 })];
  const apoio = pivo('apoio', raiz, 0, ALTURA, 0);
  const tronco = pivo('tronco', apoio);

  const corpo = new Escultura();
  corpo.perfil(PELO, [[-0.66, 0.05, 0, 0], [-0.55, 0.05, 0.12, 0.15], [-0.36, 0.05, 0.155, 0.185], [-0.1, 0.03, 0.12, 0.135], [0.16, -0.01, 0.155, 0.21], [0.4, 0.03, 0.16, 0.24], [0.56, 0.1, 0.125, 0.2], [0.68, 0.14, 0.05, 0.1], [0.7, 0.15, 0, 0]]);
  for (const l of LADOS) {
    corpo.volume(PELO, l * 0.1, 0.0, -0.42, 0.1, 0.2, 0.17);
    corpo.volume(PELO, l * 0.105, -0.01, 0.4, 0.085, 0.21, 0.13);
    for (let i = 0; i < 8; i++) {
      const z = 0.3 - i * 0.062, r = 0.172 - Math.abs(i - 2) * 0.007;
      corpo.arco(i % 2 ? OSSO : PELO, [l * 0.04, 0.17, z], [l * r * 1.32, 0.03, z - 0.02], [l * 0.075, -0.2 + i * 0.014, z + 0.03], 0.017, 0.015, 0.35, 0.4);
    }
  }
  for (let i = 0; i < 13; i++) corpo.volume(i % 2 ? SOMBRA : PELO, 0, 0.215 - 0.045 * Math.sin((i / 12) * Math.PI), 0.44 - i * 0.082, 0.024, 0.034, 0.028);
  corpo.montar(tronco).material = pelo;
  tronco.add(mantoDaCerva(luto));
  corrente(tronco, [V(-0.21, 0.02, 0.44), V(-0.12, -0.2, 0.55), V(0, -0.26, 0.58), V(0.12, -0.2, 0.55), V(0.21, 0.02, 0.44)], 0.04, s.ouro);
  for (const [x, y, z] of [[0, -0.31, 0.585], [-0.13, -0.245, 0.56], [0.13, -0.245, 0.56]] as const) tronco.add(por(sino(x ? 0.03 : 0.045, x ? 0.055 : 0.08, s.bronze, s.ouro), x, y, z));

  const pescoco = pivo('pescoco', tronco, 0, 0.1, 0.46);
  const haste = new Escultura();
  haste.arco(PELO, [0, -0.16, -0.06], [0, 0.24, 0.16], [0, 0.64, 0.2], 0.11, 0.15, 0.56, 1.3);
  const r = sorteio(847);
  for (let i = 0; i < 74; i++) {
    const t = r(), a = (r() - 0.5) * 4.6 + Math.PI, y = 0.62 - t * 0.68, z = 0.19 - t * t * 0.2;
    const x = Math.sin(a) * (0.075 + t * 0.045), zz = z + Math.cos(a) * (0.08 + t * 0.05);
    haste.arco(i % 4 ? CRINA : SOMBRA, [x * 0.8, y, zz], [x * 1.7, y - 0.07, zz - 0.05], [x * 1.6, y - 0.26 - r() * 0.2, zz - 0.06], 0.03, 0.014, 0.05, 0.6);
  }
  haste.montar(pescoco).material = pelo;
  const cabeca = pivo('cabeca', pescoco, 0, 0.64, 0.2);
  // a caveira: o crânio, o focinho comprido, as órbitas com a luz e os dentes de roer
  const cranio = new Escultura();
  cranio.perfil(OSSO, [[-0.13, 0.02, 0, 0], [-0.09, 0.035, 0.078, 0.082], [0.02, 0.045, 0.1, 0.098], [0.12, 0.01, 0.078, 0.072], [0.24, -0.045, 0.05, 0.047], [0.36, -0.09, 0.04, 0.034], [0.41, -0.105, 0, 0]]);
  for (const l of LADOS) {
    cranio.arco(OSSO, [l * 0.055, 0.085, 0.1], [l * 0.115, 0.075, 0.06], [l * 0.1, 0.0, -0.01], 0.022, 0.02, 0.5, 0.5);
    cranio.arco(OSSO, [l * 0.075, -0.045, -0.03], [l * 0.065, -0.1, 0.12], [l * 0.026, -0.145, 0.33], 0.024, 0.02, 0.45, 0.9);
    cranio.arco(PELO, [l * 0.08, 0.075, -0.07], [l * 0.17, 0.12, -0.11], [l * 0.245, 0.07, -0.13], 0.042, 0.016, 0.08, 0.6);
  }
  cranio.montar(cabeca);
  for (const l of LADOS) {
    cabeca.add(por(escalado(mesh(esfera(0.037, 14, 10), breu), 0.62, 0.9, 1.12), l * 0.085, 0.036, 0.075), por(mesh(esfera(0.013, 10, 8), alma), l * 0.103, 0.036, 0.08));
    cabeca.add(por(escalado(mesh(esfera(0.022, 10, 8), breu), 0.55, 0.5, 1.7), l * 0.021, -0.062, 0.338, 0.35));
    for (let i = 0; i < 5; i++) cabeca.add(por(caixa(0.007, 0.018, 0.011, s.osso), l * (0.046 - i * 0.0035), -0.076 - i * 0.0115, 0.16 + i * 0.03));
  }
  // a galhada: cada ramo se abre em outros, e em cada um há uma fita, um sino ou um nome
  const galhada = new Escultura();
  const soltos: { p: Ponto; i: number }[] = [], pontas: Ponto[] = [];
  for (const l of LADOS) {
    const nos: Ponto[] = [[0.05, 0.1, -0.05], [0.2, 0.3, -0.16], [0.4, 0.52, -0.2], [0.55, 0.82, -0.12], [0.56, 1.12, 0.02]];
    const L = ([x, y, z]: Ponto): Ponto => [l * x, y, z];
    const meio = (a: Ponto, b: Ponto, d: number): Ponto => [(a[0] + b[0]) / 2 + d, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - d];
    for (let i = 0; i < nos.length - 1; i++) {
      const a = nos[i] as Ponto, b = nos[i + 1] as Ponto;
      const g0 = 0.036 - i * 0.0062;
      galhada.arco(GALHO, L(a), L(meio(a, b, 0.025)), L(b), g0, g0, i === 3 ? 0.12 : 0.82, 1);
    }
    const ramos: [Ponto, Ponto, Ponto, number][] = [
      [[0.1, 0.17, -0.09], [0.13, 0.25, 0.1], [0.11, 0.42, 0.24], 0.022],
      [[0.21, 0.31, -0.16], [0.19, 0.48, -0.04], [0.23, 0.74, 0.03], 0.024],
      [[0.31, 0.42, -0.19], [0.38, 0.4, -0.36], [0.44, 0.58, -0.52], 0.021],
      [[0.41, 0.54, -0.2], [0.35, 0.74, -0.14], [0.37, 1.0, -0.12], 0.023],
      [[0.46, 0.62, -0.18], [0.64, 0.68, -0.18], [0.79, 0.88, -0.1], 0.021],
      [[0.55, 0.84, -0.12], [0.5, 0.98, -0.2], [0.47, 1.18, -0.3], 0.017],
      [[0.55, 0.9, -0.1], [0.68, 1.0, -0.02], [0.75, 1.2, 0.04], 0.016],
    ];
    for (const [k, [a, b, c2, g0]] of ramos.entries()) {
      galhada.arco(GALHO, L(a), L(b), L(c2), g0, g0, 0.1, 1);
      // o galhinho de cada ramo
      const q: Ponto = [(b[0] + c2[0]) / 2, (b[1] + c2[1]) / 2, (b[2] + c2[2]) / 2];
      galhada.arco(GALHO, L(q), L([q[0] + 0.05 * (k % 2 ? -1 : 1), q[1] + 0.05, q[2] + 0.04]), L([q[0] + 0.07 * (k % 2 ? -1 : 1), q[1] + 0.17, q[2] + 0.05]), g0 * 0.55, g0 * 0.55, 0.1, 0.9);
      // a luz de quem ainda é lembrado, na ponta do ramo
      pontas.push(L(c2));
      soltos.push({ p: L(b), i: soltos.length }, { p: L(q), i: soltos.length + 1 });
    }
  }
  galhada.montar(cabeca);
  for (const [x, y, z] of pontas) cabeca.add(por(escalado(mesh(new THREE.OctahedronGeometry(0.014), alma), 1, 1.7, 1), x, y + 0.012, z));
  const nomes = pergaminho(848, 4, 4);
  for (const { p: [x, y, z], i } of soltos) {
    const g = new THREE.Group();
    if (i % 3 === 0) {
      g.add(vara(V(), V(0, -0.07, 0), 0.0025, 0.0025, s.negro, 4), por(sino(0.026, 0.048, s.bronze, s.ouro), 0, -0.1, 0));
      if (i % 2 === 0) g.add(por(mesh(esfera(0.009, 8, 6), alma), 0, -0.128, 0));
    } else if (i % 3 === 1) g.add(por(flamula(0.032, 0.26 + (i % 5) * 0.05, fitas[i % 2] ?? luto, { onda: 0.03, semente: i }), 0, 0.01, 0, 0, i, 0));
    else g.add(vara(V(), V(0, -0.06, 0), 0.0025, 0.0025, s.negro, 4), por(flamula(0.055, 0.095, nomes, { onda: 0.006, semente: i }), 0, -0.055, 0, 0, i * 0.7, 0.1), por(anel(0.03, 0.004, fitas[2] ?? luto), 0, 0.0, 0, 1.2));
    cabeca.add(por(g, x, y, z));
  }

  // as pernas finas, com o jarrete atrás e os cascos pretos
  const ps: Perna[] = LADOS.flatMap((l, i) => [
    perna(tronco, i, [l * 0.105, -0.12, 0.4], [0, -0.47, 0.02], l > 0 ? 0 : Math.PI, (e) => { e.arco(PELO, [0, 0.12, 0], [l * 0.012, -0.14, 0.03], [0, -0.48, 0.02], 0.068, 0.095, 0.42, 1); e.volume(SOMBRA, 0, -0.47, 0.028, 0.033, 0.045, 0.038); }, (e) => {
      e.arco(SOMBRA, [0, 0.01, 0], [0, -0.22, -0.012], [0, -0.44, 0.0], 0.027, 0.031, 0.85, 1);
      e.arco(CASCO, [0, -0.42, -0.005], [0, -0.47, 0.012], [0, -0.525, 0.045], 0.036, 0.042, 1.15, 0.7);
    }, pelo),
    perna(tronco, i + 2, [l * 0.1, -0.06, -0.42], [0, -0.46, -0.13], l > 0 ? Math.PI : 0, (e) => { e.arco(PELO, [0, 0.12, 0.02], [l * 0.02, -0.16, 0.1], [0, -0.47, -0.13], 0.085, 0.125, 0.3, 1); e.volume(SOMBRA, 0, -0.45, -0.135, 0.032, 0.045, 0.036); }, (e) => {
      e.arco(SOMBRA, [0, 0.01, 0], [0, -0.23, 0.005], [0, -0.5, 0.06], 0.028, 0.034, 0.8, 1);
      e.arco(CASCO, [0, -0.48, 0.05], [0, -0.53, 0.07], [0, -0.585, 0.105], 0.036, 0.042, 1.15, 0.7);
    }, pelo),
  ]);
  const rabo = pivo('rabo', tronco, 0, 0.1, -0.62);
  const pendao = new Escultura();
  for (let i = 0; i < 7; i++) pendao.arco(i % 2 ? CRINA : SOMBRA, [(i - 3) * 0.008, 0.02, 0.02], [(i - 3) * 0.016, -0.08, -0.05], [(i - 3) * 0.02, -0.3 - (i % 3) * 0.05, -0.03], 0.02, 0.014, 0.05, 0.8);
  pendao.montar(rabo);
  fundirPorPivo(grupo);
  return {
    grupo,
    animar(estado, f) {
      animarQuadrupede({ raiz, apoio, tronco, pescoco, cabeca, rabo, pernas: ps, altura: ALTURA }, estado, f, { passo: 0.42, bote: 0.36 });
      rabo.rotation.set(0.08 + 0.06 * ciclo(f), 0, 0.12 * ciclo(f, 1));
      if (estado === 'parado') { pescoco.rotation.y = 0.1 * ciclo(f, 0.6); cabeca.rotation.x = 0.03 + 0.04 * ciclo(f); }
      if (ehGolpe(estado)) {
        // a investida: a cabeça desce e a galhada vai na frente; a segunda varre de lado
        const carga = suave(f / 0.35), volta = 1 - suave((f - 0.72) / 0.28);
        pescoco.rotation.x = 0.85 * carga * volta;
        cabeca.rotation.x = 0.5 * carga * volta;
        if (estado === 'golpe2') pescoco.rotation.y = 0.7 * Math.sin(f * Math.PI * 2) * volta;
      } else if (estado === 'conjurar') {
        // empina e chama os nomes: os sinos da galhada ficam no alto
        const u = arco(f, 0.55);
        apoio.rotation.x = -0.42 * u;
        pescoco.rotation.x = -0.2 * u;
        for (const p of ps) { p.coxa.rotation.x = p.frente ? -0.7 * u : 0.42 * u; p.canela.rotation.x = p.frente ? 1.1 * u : 0; }
        apoio.position.y = ALTURA + 0.12 * u;
      }
    },
  };
}
