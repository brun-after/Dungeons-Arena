// Os construtos. Cada um é um conjunto de peças que não se tocam: a luz da runa segura as placas no ar. Quando ela apaga,
// as peças caem e viram destroços. A frente é +Z e a medida é a célula (o Artífice tem 1,12).
import * as THREE from 'three';
import { aro, caixa, cil, cupula, engrenagem, fio, garra, luz, M, malha, placa, segunda, serra, tubo, veu, vidro } from './materiais';
import { construir } from './selos';
import { bateEstaca, bracoDeColosso } from './braco-modelos';

export type Modo = 'vestido' | 'plantado';
/** O punho do Braço, no espaço do construto: o roteiro o move e o resto do braço acompanha. */
export interface Controle { punho: THREE.Vector3; dedos: number; polo: THREE.Vector3; fora: number; cotovelo?: THREE.Vector3 }
export interface Construto {
  raiz: THREE.Group;
  pecas: THREE.Object3D[];
  /** Onde fica: no antebraço direito, nas costas, nos pés ou solto em volta do corpo. */
  onde: 'braco' | 'costas' | 'pes' | 'corpo' | 'chao';
  /** A boca de onde saem tiros (local). */
  boca: THREE.Vector3;
  tick: (t: number, acao: number) => void;
  braco?: Controle;
  /** Liga a peça vestida aos ossos dele. */
  prender?: (ossos: Map<string, THREE.Object3D>) => void;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export class Montagem {
  raiz = new THREE.Group();
  pecas: THREE.Object3D[] = [];
  peca(x: number, y: number, z: number, ...filhos: THREE.Object3D[]): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (filhos.length) g.add(...filhos);
    this.raiz.add(g);
    this.pecas.push(g);
    return g;
  }
  solto(...filhos: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.add(...filhos); return g; }
  /** Só luz: some ao desmontar, não vira destroço. */
  brilho(o: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Object3D {
    o.position.set(x, y, z);
    o.userData.brilho = true;
    this.raiz.add(o);
    this.pecas.push(o);
    return o;
  }
  fim(onde: Construto['onde'], boca: THREE.Vector3, tick: Construto['tick']): Construto {
    return { raiz: this.raiz, pecas: this.pecas, onde, boca, tick };
  }
}
/** A lasca do Núcleo no coração de cada construto: a pedra acesa e dois aros que giram. */
export function coracao(r: number): { g: THREE.Group; girar: (t: number) => void } {
  const g = new THREE.Group();
  g.add(malha(new THREE.IcosahedronGeometry(r * 0.55, 0), luz));
  const a = aro(r, r * 0.12, M.latao), b = aro(r * 0.8, r * 0.1, M.aco);
  g.add(a, b);
  return { g, girar: (t) => { a.rotation.set(t * 1.3, t * 0.7, 0); b.rotation.set(-t, t * 1.7, 0.5); } };
}
/** O Núcleo flutuante, a arma: a pedra acesa, a casca partida em placas e os aros dentados. */
export function nucleo(r = 0.13): { g: THREE.Group; tick: (t: number, abrir: number) => void } {
  const g = new THREE.Group();
  const pedra = malha(new THREE.IcosahedronGeometry(r * 0.46, 1), luz);
  g.add(pedra);
  const cascas: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const topo = i < 4, a = (i % 4) * (TAU / 4) + (topo ? 0 : TAU / 8);
    const c = malha(new THREE.SphereGeometry(r * 0.78, 10, 6, 0, TAU / 4 - 0.28, topo ? 0.35 : Math.PI / 2 + 0.16, Math.PI / 2 - 0.5), i % 2 ? M.chapa : M.latao);
    c.rotation.y = a;
    c.userData.dir = V(0, topo ? 0.7 : -0.7, 0).add(V(-Math.cos(a + TAU / 8), 0, Math.sin(a + TAU / 8)).multiplyScalar(0.8));
    cascas.push(c);
    g.add(c);
  }
  const a1 = engrenagem(r * 1.12, 18, r * 0.16, M.latao, 0.8), a2 = aro(r * 1.32, r * 0.05, M.aco), halo = aro(r * 1.32, r * 0.022, luz, 2.2);
  g.add(a1, a2, halo);
  return {
    g, tick: (t, abrir) => {
      cascas.forEach((c) => c.position.copy(c.userData.dir as THREE.Vector3).multiplyScalar(r * (0.1 + abrir * 0.9)));
      a1.rotation.set(1.15, 0.2, t * 1.2);
      a2.rotation.set(0.4 + t * 0.5, t * 0.35, 0);
      halo.rotation.set(0.4 + t * 0.5, t * 0.35, t * 2.4);
      pedra.rotation.y = -t;
    },
  };
}

// ---------- os canos ----------
function cano(m: Montagem, s: number, y: number, z0: number): { culatra: THREE.Group; roda: THREE.Mesh; meio: THREE.Group; boca: THREE.Group } {
  const roda = engrenagem(0.17 * s, 14, 0.035 * s, M.latao, 0.7);
  roda.position.z = 0.02 * s;
  const culatra = m.peca(0, y, z0, tubo([[0.05 * s, -0.16 * s], [0.12 * s, -0.13 * s], [0.135 * s, 0], [0.12 * s, 0.1 * s], [0.095 * s, 0.12 * s]], M.escuro), roda);
  for (const l of [1, -1]) culatra.add(caixa(0.02 * s, 0.13 * s, 0.24 * s, M.chapa, l * 0.155 * s, 0, 0.03 * s), caixa(0.008 * s, 0.03 * s, 0.17 * s, luz, l * 0.168 * s, 0, 0.03 * s));
  const meio = m.peca(0, y, z0 + 0.24 * s, tubo([[0.075 * s, -0.08 * s], [0.1 * s, -0.07 * s], [0.1 * s, 0.07 * s], [0.075 * s, 0.08 * s]], M.chapa), aro(0.103 * s, 0.012 * s, M.latao));
  const boca = m.peca(0, y, z0 + 0.45 * s, tubo([[0.07 * s, -0.09 * s], [0.085 * s, -0.08 * s], [0.085 * s, 0.03 * s], [0.125 * s, 0.1 * s], [0.13 * s, 0.13 * s], [0.095 * s, 0.13 * s], [0.06 * s, 0.02 * s]], M.escuro), aro(0.128 * s, 0.013 * s, M.latao));
  (boca.children[1] as THREE.Object3D).position.z = 0.125 * s;
  const alma = cil(0.048 * s, 0.048 * s, 0.62 * s, luz, 12);
  alma.rotation.x = Math.PI / 2;
  m.brilho(alma, 0, y, z0 + 0.22 * s);
  return { culatra, roda, meio, boca };
}
function canhao(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') {
    const c = cano(m, 0.82, 0, 0.06);
    return m.fim('braco', V(0, 0, 0.62), (t, a) => { c.roda.rotation.z = t * 1.5 + a * 6; c.boca.position.z = 0.43 - a * 0.1; c.meio.position.z = 0.257 - a * 0.05; });
  }
  const s = 1.35, y = 0.62;
  const c = cano(m, s, y, -0.16);
  const giro = m.peca(0, 0.4, 0, cil(0.17, 0.2, 0.07, M.escuro), caixa(0.06, 0.26, 0.1, M.latao, 0.24, 0.17, 0), caixa(0.06, 0.26, 0.1, M.latao, -0.24, 0.17, 0), caixa(0.5, 0.05, 0.1, M.latao, 0, 0.05, 0));
  void giro;
  const nuc = coracao(0.1);
  m.peca(0, 0.26, 0, nuc.g);
  for (let i = 0; i < 3; i++) {
    const g = garra(0.44, 0.24, M.escuro, 0.05);
    m.peca(0, 0, 0, g).rotation.y = (i * TAU) / 3 + Math.PI;
  }
  return m.fim('chao', V(0, y, 0.68), (t, a) => { nuc.girar(t); c.roda.rotation.z = t * 1.5 + a * 6; c.boca.position.z = -0.16 + (0.45 - a * 0.13) * s; c.meio.position.z = -0.16 + (0.24 - a * 0.06) * s; });
}

// ---------- a barreira ----------
function barreira(modo: Modo): Construto {
  const m = new Montagem();
  const lista: [THREE.Group, number][] = [];
  if (modo === 'vestido') {
    for (const [i, a] of [-0.62, 0, 0.62].entries()) {
      const p = m.peca(Math.sin(a) * 0.56, i === 1 ? 0.6 : 0.55, Math.cos(a) * 0.56, placa(0.34, i === 1 ? 0.78 : 0.62));
      p.rotation.y = a;
      lista.push([p, p.position.y]);
    }
    m.brilho(malha(new THREE.CylinderGeometry(0.58, 0.58, 0.5, 24, 1, true, -0.85, 1.7), veu), 0, 0.56, 0);
    return m.fim('corpo', V(0, 0.6, 0.6), (t, a) => lista.forEach(([p, y], i) => { p.position.y = y + Math.sin(t * 1.8 + i) * 0.018; p.scale.setScalar(1 + a * 0.07); }));
  }
  for (let i = -2; i <= 2; i++) {
    const alto = 1.16 - Math.abs(i) * 0.1;
    const p = m.peca(i * 0.58, alto * 0.47, i % 2 ? 0.07 : 0, placa(0.52, alto, 0.07));
    p.rotation.set(-0.05, -i * 0.05, 0);
    lista.push([p, p.position.y]);
  }
  m.brilho(malha(new THREE.PlaneGeometry(2.9, 0.82), veu), 0, 0.5, 0.03);
  return m.fim('chao', V(0, 0.6, 0.1), (t, a) => lista.forEach(([p, y], i) => { p.position.y = y + Math.sin(t * 1.4 + i * 0.9) * 0.012; p.position.z = (i % 2 ? 0.07 : 0) - a * 0.05; }));
}

// ---------- a bobina ----------
export function forquilha(s: number): THREE.Group {
  const g = new THREE.Group();
  for (const l of [1, -1]) {
    const c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(l * 0.1 * s, 0.03 * s, 0), V(l * 0.12 * s, 0.16 * s, 0), V(l * 0.09 * s, 0.36 * s, 0)]);
    g.add(malha(new THREE.TubeGeometry(c, 16, 0.018 * s, 8), M.latao), malha(new THREE.SphereGeometry(0.026 * s, 10, 8), luz, l * 0.09 * s, 0.37 * s, 0));
  }
  return g;
}
function bobina(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') {
    const lados: THREE.Group[] = [];
    m.peca(0, 0, -0.02, caixa(0.2, 0.2, 0.07, M.escuro), caixa(0.12, 0.012, 0.075, luz, 0, 0.04, 0), caixa(0.12, 0.012, 0.075, luz, 0, -0.03, 0));
    for (const l of [1, -1]) {
      const g = m.peca(l * 0.14, 0.08, -0.05);
      for (let i = 0; i < 4; i++) { const r = aro(0.052 - i * 0.006, 0.013, M.cobre); r.rotation.x = Math.PI / 2; r.position.y = i * 0.05; g.add(r); }
      g.add(cil(0.02, 0.016, 0.22, M.escuro).translateY(0.08));
      const f = forquilha(0.62);
      f.position.y = 0.2;
      g.add(f);
      g.rotation.z = -l * 0.42;
      lados.push(g);
    }
    const arco = malha(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.3, 0.44, -0.05), V(0, 0.58, -0.05), V(0.3, 0.44, -0.05)), 20, 0.007, 6), fio);
    m.brilho(arco);
    return m.fim('costas', V(0, 0.45, 0), (t, a) => { arco.visible = Math.sin(t * 23) > -0.4; lados.forEach((g, i) => g.scale.setScalar(1 + a * 0.12 * (i ? 1 : 1))); });
  }
  const base = m.peca(0, 0.07, 0, cil(0.3, 0.24, 0.1, M.escuro), engrenagem(0.36, 20, 0.05, M.latao, 0.78));
  (base.children[1] as THREE.Object3D).rotation.x = Math.PI / 2;
  const haste = cil(0.055, 0.045, 0.72, luz, 12);
  m.brilho(haste, 0, 0.46, 0);
  const aneis: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 0.2 - i * 0.024;
    const g = m.peca(0, 0.2 + i * 0.13, 0);
    for (const d of [0, 0.036]) { const x = aro(r, 0.02, d ? M.latao : M.cobre); x.rotation.x = Math.PI / 2; x.position.y = d; g.add(x); }
    aneis.push(g);
  }
  const topo = m.peca(0, 0.86, 0, forquilha(1.05));
  const bola = malha(new THREE.IcosahedronGeometry(0.055, 1), luz);
  m.brilho(bola, 0, 1.17, 0);
  return m.fim('chao', V(0, 1.17, 0), (t, a) => {
    aneis.forEach((g, i) => { g.position.y = 0.2 + i * 0.13 + Math.sin(t * 3 - i * 0.8) * 0.018 * (1 + a * 3); });
    topo.rotation.y = t * 0.8;
    topo.position.x = Math.sin(t * 60) * 0.006 * (0.4 + a * 2);
    (base.children[1] as THREE.Object3D).rotation.z = -t * 0.4;
  });
}

// ---------- o fole ----------
export function sanfona(r: number, h: number, dobras: number): THREE.Mesh {
  const p: THREE.Vector2[] = [];
  for (let i = 0; i <= dobras * 2; i++) p.push(new THREE.Vector2(i % 2 ? r * 0.76 : r, (i / (dobras * 2)) * h));
  return malha(new THREE.LatheGeometry(p, 24), M.foleCouro);
}
function fole(modo: Modo): Construto {
  const m = new Montagem();
  const v = modo === 'vestido', s = v ? 0.66 : 1;
  const y0 = v ? -0.24 : 0.26;
  const x0 = 0;
  const saco = sanfona(0.24 * s, 0.4 * s, 5);
  const aros: THREE.Mesh[] = [];
  const corpo = m.peca(x0, y0, 0, saco);
  for (let i = 0; i < 3; i++) { const a = aro(0.245 * s, 0.014 * s, M.latao); a.rotation.x = Math.PI / 2; aros.push(a); corpo.add(a); }
  m.peca(x0, y0 - 0.03 * s, 0, cil(0.28 * s, 0.26 * s, 0.06 * s, M.escuro), caixa(0.05 * s, 0.05 * s, 0.6 * s, M.latao, 0, -0.01, 0));
  const tampa = m.peca(x0, y0 + 0.42 * s, 0, cil(0.25 * s, 0.2 * s, 0.06 * s, M.escuro), aro(0.1 * s, 0.018 * s, M.latao), cil(0.07 * s, 0.045 * s, 0.16 * s, M.cobre).translateY(0.1 * s));
  (tampa.children[1] as THREE.Object3D).rotation.x = Math.PI / 2;
  const frasco = m.peca(x0, y0 + 0.62 * s, 0, malha(new THREE.SphereGeometry(0.12 * s, 20, 14), vidro), malha(new THREE.SphereGeometry(0.075 * s, 14, 10), luz), aro(0.125 * s, 0.012 * s, M.latao));
  const bomba = (t: number, a: number) => {
    const k = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(t * 2.6)) - a * 0.1;
    saco.scale.y = k;
    aros.forEach((r, i) => { r.position.y = 0.4 * s * k * ((i + 1) / 4); });
    tampa.position.y = y0 + (0.4 * k + 0.02) * s;
    frasco.position.y = y0 + (0.4 * k + 0.26) * s;
    (frasco.children[1] as THREE.Object3D).scale.setScalar(1.35 - k * 0.45);
  };
  if (v) {
    for (const l of [1, -1]) {
      const c = new THREE.CatmullRomCurve3([V(l * 0.12, -0.12, -0.02), V(l * 0.17, 0.06, 0.02), V(l * 0.13, 0.12, 0.16), V(l * 0.075, 0.0, 0.27), V(l * 0.07, -0.1, 0.285)]);
      m.peca(0, 0, 0, malha(new THREE.TubeGeometry(c, 24, 0.017, 8), M.cobre), malha(new THREE.SphereGeometry(0.03, 10, 8), luz, l * 0.07, -0.11, 0.287));
    }
    return m.fim('costas', V(0, 0.2, 0), bomba);
  }
  for (let i = 0; i < 4; i++) m.peca(0, 0, 0, garra(0.4, 0.22, M.escuro, 0.04)).rotation.y = (i * TAU) / 4 + TAU / 8;
  return m.fim('chao', V(0, 0.95, 0), bomba);
}

// ---------- a serra ----------
export const disco = (r: number, dentes = 18): THREE.Group => {
  const g = new THREE.Group();
  const eixo = cil(r * 0.16, r * 0.16, r * 0.3, M.escuro, 12);
  eixo.rotation.x = Math.PI / 2;
  g.add(serra(r, dentes, 0.022, M.aco), aro(r * 0.52, r * 0.035, luz), aro(r * 0.35, r * 0.06, M.latao), eixo);
  return g;
};
function serraOrbital(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') {
    const l: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) { const p = m.peca(0, 0.52, 0, disco(0.24, 14)); l.push(p); }
    const trilha = aro(0.72, 0.006, fio);
    trilha.rotation.x = Math.PI / 2;
    m.brilho(trilha, 0, 0.52, 0);
    return m.fim('corpo', V(0, 0.52, 0.72), (t, a) => l.forEach((p, i) => {
      const g = t * 3 + (i * TAU) / 3, r = 0.72 + a * 0.12;
      p.position.set(Math.cos(g) * r, 0.52 + Math.sin(g * 2) * 0.04, Math.sin(g) * r);
      p.rotation.set(0, -g, 0); p.rotateX(0.95);
      (p.children[0] as THREE.Object3D).rotation.z = t * 16;
    }));
  }
  const nuc = coracao(0.09);
  m.peca(0, 0.09, 0, cil(0.22, 0.16, 0.14, M.escuro), engrenagem(0.25, 14, 0.05, M.latao, 0.7).rotateX(Math.PI / 2));
  m.peca(0, 0.36, 0, nuc.g);
  for (let i = 0; i < 3; i++) { const h = m.peca(0, 0, 0, caixa(0.035, 0.34, 0.05, M.latao, 0, 0.32, 0.15)); (h.children[0] as THREE.Object3D).rotation.x = 0.25; h.rotation.y = (i * TAU) / 3; }
  const s = m.peca(0, 0.46, 0.6, disco(0.44, 22));
  s.userData.serra = true;
  s.rotation.y = Math.PI / 2;
  return m.fim('chao', V(0, 0.36, 0), (t) => { nuc.girar(t); (s.children[0] as THREE.Object3D).rotation.z = -t * 14; });
}

// ---------- a lente ----------
export function aroDaLente(r: number): THREE.Group {
  const g = new THREE.Group();
  const v = malha(new THREE.SphereGeometry(r * 0.93, 28, 14), vidro);
  v.scale.z = 0.16;
  g.add(v, aro(r, r * 0.09, M.latao), aro(r * 0.88, r * 0.02, luz));
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; const c = caixa(r * 0.24, r * 0.16, r * 0.24, M.escuro, Math.cos(a) * r, Math.sin(a) * r, 0); c.rotation.z = a; g.add(c); }
  return g;
}
function lente(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') {
    const g1 = engrenagem(0.2, 18, 0.018, M.aco, 0.88);
    const a = m.peca(-0.2, 0.88, 0.5, aroDaLente(0.15)), b = m.peca(-0.2, 0.88, 0.5, g1), c = m.peca(-0.12, 0.93, 0.32, aroDaLente(0.08));
    return m.fim('corpo', V(-0.2, 0.88, 0.55), (t, k) => { a.position.y = b.position.y = 0.88 + Math.sin(t * 1.7) * 0.015; g1.rotation.z = t * 0.9 + k * 2; c.position.z = 0.3 - k * 0.06; });
  }
  const g1 = engrenagem(0.56, 28, 0.045, M.aco, 0.87);
  const l = m.peca(0, 0.78, 0, aroDaLente(0.44)), g = m.peca(0, 0.78, 0, g1);
  m.peca(0, 0.12, 0, cil(0.2, 0.09, 0.22, M.escuro), aro(0.13, 0.02, M.latao).rotateX(Math.PI / 2));
  for (let i = 0; i < 3; i++) m.peca(0, 0, 0, garra(0.42, 0.2, M.escuro, 0.045)).rotation.y = (i * TAU) / 3 + Math.PI / 2;
  void g;
  return m.fim('chao', V(0, 0.78, 0), (t, k) => { g1.rotation.z = t * 0.6 + k * 2.5; l.position.y = 0.78 + Math.sin(t * 1.5) * 0.012; g.position.y = l.position.y; });
}

// ---------- os encaixes ----------
function bastiao(modo: Modo): Construto {
  const m = new Montagem();
  const v = modo === 'vestido', s = v ? 0.86 : 1.4, y = v ? 0 : 0.66, z0 = v ? 0.08 : -0.1;
  const c = cano(m, s, y, z0);
  const petalas: THREE.Group[] = [];
  const n = v ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const a = v ? (i * TAU) / 3 + Math.PI / 2 : [0.62, Math.PI - 0.62, Math.PI + 0.42, -0.42][i] ?? 0;
    const r = v ? 0.23 : 0.52;
    const p = m.peca(Math.cos(a) * r, y + Math.sin(a) * r * (v ? 1 : 0.86), z0 + (v ? 0.2 : 0.34), placa(v ? 0.24 : 0.5, v ? 0.4 : 0.86, v ? 0.035 : 0.06));
    p.rotation.set(0, 0, a - Math.PI / 2 + (v ? 0 : 0));
    p.userData.a = a;
    segunda(p);
    petalas.push(p);
  }
  if (!v) {
    const nuc = coracao(0.12);
    m.peca(0, 0.28, -0.05, nuc.g);
    m.peca(0, 0.42, 0, cil(0.2, 0.24, 0.08, M.escuro), caixa(0.6, 0.06, 0.12, M.latao, 0, 0.04, 0));
    for (let i = 0; i < 4; i++) m.peca(0, 0, 0, garra(0.52, 0.3, M.escuro, 0.06)).rotation.y = (i * TAU) / 4 + TAU / 8;
    m.brilho(malha(new THREE.RingGeometry(0.2, 0.86, 40), veu), 0, y, z0 + 0.34);
    return m.fim('chao', V(0, y, 0.78), (t, a) => { nuc.girar(t); c.roda.rotation.z = t; c.boca.position.z = z0 + (0.45 - a * 0.14) * s; petalas.forEach((p) => { p.position.z = z0 + 0.34 - a * 0.08; }); });
  }
  return m.fim('braco', V(0, 0, 0.66), (t, a) => { c.roda.rotation.z = t * 1.5; c.boca.position.z = z0 + (0.45 - a * 0.14) * s; petalas.forEach((p) => { p.position.z = z0 + 0.2 - a * 0.05; }); });
}
function domo(modo: Modo): Construto {
  const m = new Montagem();
  const v = modo === 'vestido', R = v ? 0.78 : 1.3, n = 6, cy = v ? 0.38 : 0.05;
  const pet: THREE.Group[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + 0.3, el = v ? 0.62 : 0.5;
    const p = m.peca(Math.sin(a) * Math.cos(el) * R, cy + Math.sin(el) * R, Math.cos(a) * Math.cos(el) * R, placa(v ? 0.26 : 0.46, v ? 0.5 : 0.92, v ? 0.035 : 0.055));
    p.rotation.order = 'YXZ';
    p.rotation.set(-el, a, 0);
    pet.push(p);
  }
  m.brilho(malha(new THREE.SphereGeometry(R * 0.985, 48, 24, 0, TAU, 0, v ? Math.PI * 0.62 : Math.PI / 2), cupula), 0, cy, 0);
  if (v) {
    const f = m.peca(0, 1.2, 0, forquilha(0.62), aro(0.085, 0.016, M.cobre).rotateX(Math.PI / 2), aro(0.11, 0.016, M.latao).rotateX(Math.PI / 2).translateZ(0.04));
    segunda(f);
    return m.fim('corpo', V(0, 1.4, 0), (t, a) => { m.raiz.children.forEach(() => undefined); f.rotation.y = t; pet.forEach((p, i) => { p.scale.setScalar(1 + a * 0.08 + Math.sin(t * 2 + i) * 0.01); }); });
  }
  const b = bobina('plantado');
  segunda(b.raiz);
  for (const p of b.pecas) { m.raiz.add(p); m.pecas.push(p); }
  return m.fim('chao', V(0, 1.17, 0), (t, a) => { b.tick(t, a); pet.forEach((p, i) => { p.scale.setScalar(1 + a * 0.06 + Math.sin(t * 2 + i) * 0.008); }); });
}
function caleidoscopio(modo: Modo): Construto {
  const m = new Montagem();
  const v = modo === 'vestido', cy = v ? 0.6 : 0.92, R = v ? 0.7 : 0.72;
  const incl = [[0.25, 0], [1.25, 0.9], [1.25, -0.9]] as const;
  const discos: THREE.Group[] = [];
  for (const [a, b] of incl) {
    const eixo = new THREE.Euler(a, 0, b);
    const an = aro(R, 0.009, M.latao), l = aro(R, 0.005, fio);
    const p = m.peca(0, cy, 0, an, l);
    an.rotation.x = l.rotation.x = Math.PI / 2;
    p.rotation.copy(eixo);
    p.userData.leve = true;
    const d = m.peca(0, cy, 0, disco(v ? 0.17 : 0.22, 14));
    d.userData.q = new THREE.Quaternion().setFromEuler(eixo);
    discos.push(d);
  }
  if (!v) {
    segunda(m.peca(0, cy, 0, aroDaLente(0.3)));
    m.peca(0, 0.12, 0, cil(0.2, 0.08, 0.24, M.escuro));
    for (let i = 0; i < 3; i++) m.peca(0, 0, 0, garra(0.46, 0.2, M.escuro, 0.05)).rotation.y = (i * TAU) / 3 + Math.PI / 2;
  } else segunda(m.peca(-0.18, 0.95, 0.42, aroDaLente(0.12)));
  const p = V();
  return m.fim(v ? 'corpo' : 'chao', V(0, cy, 0), (t, a) => discos.forEach((d, i) => {
    const g = t * (2.4 + a) * (i === 1 ? -1 : 1) + i * 2;
    p.set(Math.cos(g) * R, 0, Math.sin(g) * R).applyQuaternion(d.userData.q as THREE.Quaternion);
    d.position.set(p.x, cy + p.y, p.z);
    d.quaternion.copy(d.userData.q as THREE.Quaternion);
    d.rotateX(Math.PI / 2);
    (d.children[0] as THREE.Object3D).rotation.z = t * 16;
  }));
}

const MODELOS: Record<string, (m: Modo) => Construto> = {
  canhao, barreira, bobina, fole, braco: bracoDeColosso, serra: serraOrbital, lente,
  bastiao, bate_estaca: bateEstaca, domo, caleidoscopio,
};
export const FABRICA: Record<string, (m: Modo) => Construto> = Object.fromEntries(Object.entries(MODELOS).map(([id, f]) => [id, (m: Modo) => { construir(id); return f(m); }]));

/** Onde a runa fica acesa em cada construto (local) e o tamanho dela. */
export const LUGAR_DO_SELO: Readonly<Record<string, readonly [number, number, number, number]>> = {
  'canhao:plantado': [0, 1.22, 0, 0.58], 'barreira:plantado': [0, 1.5, 0, 0.58], 'bobina:plantado': [0, 1.56, 0, 0.58], 'fole:plantado': [0, 1.42, 0, 0.58], 'braco:plantado': [0, 1.98, 0, 0.6], 'serra:plantado': [0, 0.92, 0, 0.58], 'lente:plantado': [0, 0.78, 0.07, 0.66],
  'canhao:vestido': [0, 0.4, 0, 0.34], 'barreira:vestido': [0, 1.34, 0.4, 0.32], 'bobina:vestido': [0, 0.42, -0.02, 0.36], 'fole:vestido': [0, 0.5, -0.12, 0.36], 'braco:vestido': [-0.28, 1.46, 0, 0.42], 'serra:vestido': [0, 1.42, 0, 0.4], 'lente:vestido': [-0.2, 0.88, 0.53, 0.25],
  'bastiao:plantado': [0, 1.62, 0.2, 0.68], 'bate_estaca:plantado': [0, 2.62, 0, 0.62], 'domo:plantado': [0, 1.72, 0, 0.68], 'caleidoscopio:plantado': [0, 0.92, 0.05, 0.46],
  'bastiao:vestido': [0, 0.62, 0, 0.4], 'bate_estaca:vestido': [-0.28, 1.5, 0, 0.44], 'domo:vestido': [0, 1.72, 0, 0.44], 'caleidoscopio:vestido': [0, 1.52, 0, 0.44],
};
