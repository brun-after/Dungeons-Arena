// Marco 63 (23/12/2026, D-239): as formas da tecnomagia. Cada malha daqui é só molde: o material é uma marca que diz a
// cor, o metal e a luz, e o assador (assar.ts) junta tudo numa malha só por modelo, com as cores nos vértices. Nada
// daqui vai direto para a cena. A frente é +Z, o lado direito de quem veste é -X e a medida é a célula.

import * as THREE from 'three';

/** O que o assador lê de cada material. */
export interface Marca {
  cor: number;
  metal: number;
  rugoso: number;
  /** Peça acesa: 1 na cor da primeira runa, 2 na da segunda. */
  luz?: 1 | 2;
  /** Luz em volume: vai para a segunda malha, a transparente. */
  veu?: { tipo: 'liso' | 'casca' | 'runa' | 'facho' | 'laser'; a: number; b: number; cor: 1 | 2 | 3 };
}
const marca = (m: Marca): THREE.MeshBasicMaterial => {
  const q = new THREE.MeshBasicMaterial();
  q.userData.tec = m;
  return q;
};
export const marcaDe = (m: THREE.Material): Marca => m.userData.tec as Marca;
const chapa = (cor: number, metal: number, rugoso: number) => marca({ cor, metal, rugoso });

/** Os metais, a madeira e o couro. */
export const M = {
  chapa: chapa(0x59636a, 0.75, 0.42),
  escuro: chapa(0x2c3236, 0.65, 0.55),
  cobre: chapa(0xa8623f, 0.85, 0.38),
  latao: chapa(0xb88a42, 0.88, 0.34),
  aco: chapa(0x9aa4aa, 0.88, 0.3),
  fosco: chapa(0x434d53, 0.25, 0.88),
  bruto: chapa(0x5a656c, 0.4, 0.6),
  madeira: chapa(0x6b4e30, 0.02, 0.9),
  couro: chapa(0x6a3c29, 0.02, 0.78),
  espelho: chapa(0xcfe0e4, 0.96, 0.08),
} as const;
export const luz = marca({ cor: 0xffffff, metal: 0, rugoso: 0.5, luz: 1 });
export const luz2 = marca({ cor: 0xffffff, metal: 0, rugoso: 0.5, luz: 2 });
const veuDe = (tipo: NonNullable<Marca['veu']>['tipo'], a: number, b: number, cor: 1 | 2 | 3) => marca({ cor: 0xffffff, metal: 0, rugoso: 1, veu: { tipo, a, b, cor } });
/** A luz fina: quase nada, um fio, e a casca que só aparece na borda (cúpulas, lentes e o vidro). */
export const veu = veuDe('liso', 0.1, 0, 1);
export const veu2 = veuDe('liso', 0.1, 0, 2);
export const fio = veuDe('liso', 0.55, 0, 1);
export const fio2 = veuDe('liso', 0.55, 0, 2);
export const claro = veuDe('liso', 0.4, 0, 3);
export const cupula = veuDe('casca', 0.03, 0.55, 1);
export const vidro = veuDe('casca', 0.05, 0.7, 1);
export const vidro2 = veuDe('casca', 0.05, 0.7, 2);
/** A luz sólida (a mão da lanterna, as cópias da miragem). */
export const solida = veuDe('casca', 0.24, 0.72, 2);
/** Um facho: claro no meio, apagando para os lados e para a ponta (`a` é a força, `b` a turbulência). */
export const facho = veuDe('facho', 0.8, 0.5, 1);
export const facho2 = veuDe('facho', 0.8, 0.5, 2);
/** A runa gravada numa placa: a metade esquerda é da primeira peça, a direita da segunda. */
export const gravada = veuDe('runa', 0.95, 0, 1);
/** Faces, nervuras e emissores das máquinas da KingMachina. */
export const holograma = veuDe('laser',.19,0,1);
export const vitral = veuDe('laser',.17,0,2);
export const nervura = veuDe('laser',.25,.36,2);
export const laser = veuDe('laser',.86,1,1);
export const laser2 = veuDe('laser',.86,1,2);

const PAR = new Map<THREE.Material, THREE.Material>([[luz, luz2], [vidro, vidro2], [fio, fio2], [veu, veu2], [facho, facho2], [cupula, vidro2]]);
/** Passa as peças para a luz da segunda runa do par. */
export function segunda<T extends THREE.Object3D>(...os: T[]): T {
  for (const o of os) o.traverse((x) => { if (x instanceof THREE.Mesh) x.material = PAR.get(x.material as THREE.Material) ?? (x.material as THREE.Material); });
  return os[0] as T;
}

export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const Q = Math.PI / 2;
export const suave = (k: number): number => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export const saida = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

const POR_FAZER = new THREE.BufferGeometry();
/** A forma pode vir pronta ou por fazer: a por fazer só é feita quando o assador chega nela, um pouco por quadro. */
export const malha = (g: THREE.BufferGeometry | (() => THREE.BufferGeometry), m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const o = new THREE.Mesh(typeof g === 'function' ? POR_FAZER : g, m);
  if (typeof g === 'function') o.userData.faz = g;
  o.position.set(x, y, z);
  return o;
};
export const junto = (...os: THREE.Object3D[]): THREE.Group => { const g = new THREE.Group(); g.add(...os); return g; };
export const em = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
export const caixa = (l: number, a: number, p: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => malha(() => new THREE.BoxGeometry(l, a, p), m, x, y, z);
/** Quantos lados uma roda deste raio precisa para parecer redonda na distância do jogo. */
const lados = (r: number, min = 8, max = 22): number => Math.max(min, Math.min(max, Math.round(8 + r * 22)));
export const cil = (r0: number, r1: number, h: number, m: THREE.Material, n = lados(Math.max(r0, r1)), aberto = false): THREE.Mesh => malha(() => new THREE.CylinderGeometry(r1, r0, h, n, 1, aberto), m);
export const aro = (r: number, t: number, m: THREE.Material, arco = TAU): THREE.Mesh => malha(() => new THREE.TorusGeometry(r, t, t > 0.03 ? 6 : 4, Math.max(6, Math.round((lados(r, 12, 30) * arco) / TAU)), arco), m);
export const bola = (r: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => malha(() => new THREE.SphereGeometry(r, lados(r, 6, 18), Math.max(4, Math.round(lados(r, 6, 18) * 0.6))), m, x, y, z);
export const pedra = (r: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => malha(() => new THREE.IcosahedronGeometry(r, 0), m, x, y, z);
export const cone = (r: number, h: number, m: THREE.Material, n = 5): THREE.Mesh => malha(() => new THREE.ConeGeometry(r, h, n), m);
/** Um tubo torneado deitado no eixo Z (a frente): perfil de [raio, z]. */
export function tubo(perfil: readonly (readonly [number, number])[], m: THREE.Material, escala = 1): THREE.Mesh {
  return malha(() => {
    const g = new THREE.LatheGeometry(perfil.map(([r, h]) => new THREE.Vector2(r * escala, h * escala)), lados(Math.max(...perfil.map((p) => p[0])) * escala, 10, 24));
    g.rotateX(Q);
    return g;
  }, m);
}
function extrudar(s: THREE.Shape, esp: number, chanfro: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: chanfro > 0, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: 1, curveSegments: 7 });
  g.translate(0, 0, -esp / 2);
  return g;
}
function comFuro(s: THREE.Shape, r: number): THREE.Shape {
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, r, 0, TAU, true);
  s.holes.push(h);
  return s;
}
/** A engrenagem (no plano XY). */
export function engrenagem(r: number, dentes: number, esp: number, m: THREE.Material, furo = 0.62, dente = 0.16): THREE.Mesh {
  const s = new THREE.Shape(), d = r * dente, n = Math.min(dentes, Math.round(9 + r * 24)), p = TAU / n;
  for (let i = 0; i < n; i++) {
    for (const [f, raio] of [[0, r - d], [0.26, r - d], [0.34, r], [0.68, r]] as const) {
      const a = (i + f) * p, x = Math.cos(a) * raio, y = Math.sin(a) * raio;
      if (i === 0 && f === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  return malha(() => extrudar(comFuro(s, r * furo), esp, 0), m);
}
/** O disco de serra, com dentes em gancho. */
export function serra(r: number, dentes: number, esp: number, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape(), p = TAU / dentes;
  for (let i = 0; i < dentes; i++) {
    const a = i * p;
    for (const [j, [g, raio]] of ([[a, r * 0.78], [a + p * 0.55, r * 0.9], [a + p * 0.95, r]] as const).entries()) {
      const x = Math.cos(g) * raio, y = Math.sin(g) * raio;
      if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  return malha(() => extrudar(comFuro(s, r * 0.34), esp, 0), m);
}
/** A runa gravada numa face virada para +Z. */
export const runaNa = (q: number, x = 0, y = 0, z = 0): THREE.Mesh => malha(new THREE.PlaneGeometry(q, q, 2, 1), gravada, x, y, z);
/** A placa da barreira: alta, de ponta para baixo, com a borda de latão e a runa dos dois lados. */
export function placa(l: number, a: number, esp = 0.05): THREE.Group {
  const forma = (f: number) => {
    const s = new THREE.Shape(), x = (l / 2) * f, t = (a / 2) * f;
    s.moveTo(0, t);
    for (const [i, j] of [[0.72, 0.86], [1, 0.5], [0.86, -0.55], [0, -1], [-0.86, -0.55], [-1, 0.5], [-0.72, 0.86]] as const) s.lineTo(x * i, t * j);
    s.closePath();
    return s;
  };
  const g = junto(malha(() => extrudar(forma(1), esp, 0.01), M.latao), malha(() => extrudar(forma(0.86), esp * 1.35, 0.008), M.chapa));
  for (const s of [1, -1]) {
    const q = Math.min(l * 0.8, a * 0.62), r = runaNa(q, 0, a * 0.06, s * (esp * 0.675 + 0.016));
    if (s < 0) r.rotation.y = Math.PI;
    g.add(r, caixa(l * 0.5, 0.012, 0.012, luz, 0, -a * 0.3, s * (esp * 0.675 + 0.008)));
  }
  return g;
}
/** Uma perna em garra, do centro para fora no eixo Z. */
export function garra(compr: number, alto: number, m: THREE.Material, grossura = 0.045): THREE.Mesh {
  return malha(() => {
    const c = new THREE.CatmullRomCurve3([V(0, alto, 0), V(0, alto * 0.95, compr * 0.5), V(0, alto * 0.45, compr * 0.92), V(0, 0, compr)]);
    const n = 8, g = new THREE.TubeGeometry(c, n, grossura, 5), p = g.getAttribute('position'), centro = V(), v = V();
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 6) / n;
      c.getPoint(t, centro);
      v.fromBufferAttribute(p, i).sub(centro).multiplyScalar(1 - t * 0.7).add(centro);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, m);
}
export type Ponto3 = readonly [number, number, number];
/** Um cano curvo por pontos. */
export const curvo = (pts: readonly Ponto3[], r: number, m: THREE.Material, n = 10): THREE.Mesh => malha(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, r > 0.05 ? 7 : 5), m);
export function sanfona(r: number, h: number, dobras: number): THREE.Mesh {
  const p: THREE.Vector2[] = [];
  for (let i = 0; i <= dobras * 2; i++) p.push(new THREE.Vector2(i % 2 ? r * 0.76 : r, (i / (dobras * 2)) * h));
  return malha(() => new THREE.LatheGeometry(p, lados(r, 10, 16)), M.couro);
}
export function forquilha(s: number): THREE.Group {
  const g = new THREE.Group();
  for (const l of [1, -1]) g.add(curvo([[0, 0, 0], [l * 0.1 * s, 0.03 * s, 0], [l * 0.12 * s, 0.16 * s, 0], [l * 0.09 * s, 0.36 * s, 0]], 0.018 * s, M.latao, 8), pedra(0.032 * s, luz, l * 0.09 * s, 0.37 * s, 0));
  return g;
}
export const disco = (r: number, dentes = 16): THREE.Group => junto(serra(r, dentes, 0.03, M.aco), aro(r * 0.52, r * 0.035, luz), aro(r * 0.35, r * 0.06, M.latao), em(cil(r * 0.16, r * 0.16, r * 0.3, M.escuro, 8), 0, 0, 0, Q));
export function aroDaLente(r: number): THREE.Group {
  const v = malha(new THREE.SphereGeometry(r * 0.93, 16, 8), vidro);
  v.scale.z = 0.16;
  const g = junto(v, aro(r, r * 0.09, M.latao), aro(r * 0.88, r * 0.03, luz));
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; g.add(em(caixa(r * 0.24, r * 0.16, r * 0.24, M.escuro), Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a)); }
  return g;
}
/** A lasca do Núcleo no coração de cada construto: a pedra acesa e dois aros que giram. */
export function coracao(r: number): { g: THREE.Group; girar: (t: number) => void } {
  const a = aro(r, r * 0.12, M.latao), b = aro(r * 0.8, r * 0.1, M.aco);
  return { g: junto(pedra(r * 0.6, luz), a, b), girar: (t) => { a.rotation.set(t * 1.3, t * 0.7, 0); b.rotation.set(-t, t * 1.7, 0.5); } };
}
/** Uma parede de cofre: chapa com moldura, rebites e a runa dos dois lados. A base fica em y = 0. */
export function parede(l: number, a: number, esp = 0.12): THREE.Group {
  const g = junto(caixa(l, a, esp, M.chapa, 0, a / 2, 0));
  for (const s of [1, -1]) {
    g.add(caixa(0.1, a + 0.06, esp + 0.06, M.latao, (s * l) / 2, a / 2, 0), caixa(l + 0.1, 0.1, esp + 0.06, M.latao, 0, a / 2 + (s * a) / 2, 0));
    const m = runaNa(Math.min(l, a) * 0.62, 0, a * 0.52, s * (esp / 2 + 0.01));
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
    for (const x of [-1, 1]) g.add(caixa(0.024, a * 0.7, 0.014, s > 0 ? luz : luz2, x * l * 0.4, a / 2, s * (esp / 2 + 0.005)));
    for (const x of [-0.34, 0, 0.34]) for (const y of [0.12, a - 0.12]) g.add(pedra(0.036, M.cobre, x * l, y, (s * esp) / 2));
  }
  return g;
}
/** Um cone de luz com a ponta na origem, aberto para +Z. */
export function coneDeLuz(r: number, compr: number, m: THREE.Material = facho): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, compr, 24, 1, true);
  g.translate(0, -compr / 2, 0);
  g.rotateX(-Q);
  // O comprimento do facho corre no v: 0 na origem, 1 na ponta.
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return new THREE.Mesh(g, m);
}
/** Um raio reto da origem até z = 1, de raio 1: a pose estica e afina. */
export function raioDeLuz(m: THREE.Material = facho): THREE.Mesh {
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  g.translate(0, 0.5, 0);
  g.rotateX(Q);
  return new THREE.Mesh(g, m);
}
/** A onda no chão: um anel deitado de raio 1. */
export const onda = (m: THREE.Material = fio, largura = 0.1): THREE.Mesh => em(malha(new THREE.RingGeometry(1 - largura, 1, 36), m), 0, 0, 0, -Q);
/** Põe `o` em `a`, virado para `b` e esticado até lá (para os raios de luz). */
export function esticar(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const d = b.clone().sub(a), compr = d.length();
  o.visible = r > 0.001 && compr > 0.01;
  if (!o.visible) return;
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(V(0, 0, 1), d.divideScalar(compr));
  o.scale.set(r, r, compr);
}
