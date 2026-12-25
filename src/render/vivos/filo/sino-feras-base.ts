// 24/12/2026 (D-243) e 25/12/2026 (D-245): o que as feras de O Último Sino repetem: a fusão das peças por pivô, a perna
// esculpida, o couro com placas e veios de luz e as dobras em volta do tronco. Saiu de sino-feras.ts quando as criaturas
// comuns da campanha (sino-comuns.ts) passaram a usar as mesmas peças.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Escultura } from '../druida/escultura';
import { sorteio, V } from '../sombrio-base';
import { pivo, type EstadoFera, type Perna } from './kit';

export type Ponto = [number, number, number];
export const LADOS = [-1, 1] as const;
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);
export const ehGolpe = (e: EstadoFera): boolean => e === 'golpe' || e === 'golpe2' || e === 'golpe3';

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
export function perna(pai: THREE.Object3D, i: number, em: Ponto, joelho: Ponto, fase: number, montarCoxa: (e: Escultura) => void, montarCanela: (e: Escultura, g: THREE.Group) => void, m?: THREE.Material): Perna {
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
export function couroVivo(luz: number, forca: number, semente: number, placas = 620, projecao = 0.62): THREE.MeshStandardMaterial {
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
export function aoRedor(e: Escultura, cor: number, z: number, [cy, rx, ry]: Ponto, a0: number, a1: number, grossura: number, pontas = 0.15): void {
  const meio = (a0 + a1) / 2, k = 1 / Math.cos((a1 - a0) / 2);
  const em = (a: number, f: number): Ponto => [Math.sin(a) * rx * f, cy + Math.cos(a) * ry * f, z];
  e.arco(cor, em(a0, 1), em(meio, k), em(a1, 1), grossura, grossura, pontas, pontas);
}
