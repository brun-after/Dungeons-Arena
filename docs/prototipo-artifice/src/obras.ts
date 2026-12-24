// O motor das ultimates: o círculo escrito com as duas meias runas, a máquina que se monta e o desabamento em destroços.
import * as THREE from 'three';
import type { Palco } from './cena';
import type { Roteiro } from './roteiros';
import { caixa, corDaRuna, corDaRuna2, engrenagem, facho, luz, luz2, M, malha, opaco } from './materiais';
import { caminho, lados, PORCA, type Peca } from './runas-tecnomagia';
import { construir, coresDasRunas, PARES, Selo, versoes } from './selos';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const suave = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export const saida = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
export const acaso = (a: number, b: number) => a + Math.random() * (b - a);
export type Fera = Palco['feras'][number];

// ---------- o círculo ----------
const LADO = 1024;
const telas = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = LADO; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t }; });
function pintarCirculo(e: Peca, d: Peca): void {
  const [c1, c2] = coresDasRunas(), R = LADO / 2;
  const g = telas.map((x) => { const q = x.c.getContext('2d') as CanvasRenderingContext2D; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, LADO, LADO); q.translate(R, R); return q; }) as [CanvasRenderingContext2D, CanvasRenderingContext2D];
  const inteira = (p: Peca) => { const l = lados(p, p, versoes); return new Path2D(caminho([...l.esq, ...l.dir, ...PORCA])); };
  const runa = [inteira(e), inteira(d)], cor = [c1, c2];
  // fora: dois aros, cada metade na cor da sua peça, e as doze runas que correm entre eles
  const f = g[0];
  for (const [r, w] of [[500, 7], [488, 2], [392, 4]] as const) for (const s of [0, 1]) { f.strokeStyle = f.shadowColor = cor[s] as string; f.shadowBlur = 14; f.lineWidth = w; f.beginPath(); f.arc(0, 0, r, Math.PI / 2 + s * Math.PI, Math.PI * 1.5 + s * Math.PI); f.stroke(); }
  for (let i = 0; i < 12; i++) { f.save(); f.rotate((i / 12) * TAU); f.translate(0, -440); f.scale(0.7, 0.7); f.translate(-50, -50); f.fillStyle = f.shadowColor = cor[i % 2] as string; f.shadowBlur = 10; f.fill(runa[i % 2] as Path2D); f.restore(); }
  for (let i = 0; i < 72; i++) { f.save(); f.rotate((i / 72) * TAU); f.fillStyle = cor[i % 2] as string; f.shadowBlur = 0; f.fillRect(-1.5, -388, 3, i % 6 ? 10 : 26); f.restore(); }
  // dentro: a porca grande e as duas meias runas fechadas nela
  const n = g[1], l = lados(e, d, versoes);
  for (const s of [0, 1]) for (const [r, w] of [[352, 6], [330, 2]] as const) { n.strokeStyle = n.shadowColor = cor[s] as string; n.shadowBlur = 14; n.lineWidth = w; n.beginPath(); for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + (s ? 1 : -1) * i * (TAU / 6); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) n.lineTo(x, y); else n.moveTo(x, y); } n.stroke(); }
  n.scale(5, 5); n.translate(-50, -50);
  for (const [formas, c] of [[l.esq, c1], [l.dir, c2]] as const) { n.fillStyle = n.shadowColor = c; n.shadowBlur = 18; n.fill(new Path2D(caminho(formas))); }
  n.fillStyle = '#fff6ff'; n.fill(new Path2D(caminho(PORCA)));
  for (const x of telas) x.t.needsUpdate = true;
}
/** Refaz o círculo quando a cor ou a versão da runa muda. */
export const repintarCirculo = (id: string): void => { const q = PARES[id] as readonly [Peca, Peca]; pintarCirculo(q[0], q[1]); };
const escrita = (t: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { mapa: { value: t }, k: { value: 0 }, op: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  // Ele se escreve pelos dois lados ao mesmo tempo, de baixo até se fechar em cima.
  fragmentShader: 'uniform sampler2D mapa; uniform float k; uniform float op; varying vec2 u; void main(){ vec2 q = u - 0.5; float a = abs(atan(q.x, -q.y)) / 3.14159; vec4 c = texture2D(mapa, u); float v = 1.0 - smoothstep(k * 1.08 - 0.08, k * 1.08, a); gl_FragColor = vec4(c.rgb * (1.0 + 2.0 * (1.0 - smoothstep(0.0, 0.1, abs(a - k)))), c.a * v * op);\n#include <colorspace_fragment>\n }',
});
const tintas = telas.map((x) => escrita(x.t));
export type Plano = 'chao' | 'pe' | 'alto';

// ---------- a obra ----------
interface Parte { o: THREE.Object3D; pos: THREE.Vector3; giro: THREE.Euler; esc: number; nasce: number; de: 'baixo' | 'fora' | 'alto'; solta: boolean }
interface Queda { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; base: number; t: number; some: boolean; esc: THREE.Vector3 }
export interface Cena { dur: number; foco: (o: Obra) => readonly [number, number, number, number]; montar: (o: Obra) => (c: number, dt: number) => void }

export class Obra {
  /** Quanto a máquina está fora do chão: a câmera sobe junto no salto. */
  noAr = 0;
  c = 0;
  antes = -1;
  readonly raiz = new THREE.Group();
  private partes: Parte[] = [];
  private quedas: Queda[] = [];
  private circulos: THREE.Mesh[] = [];
  private selo: Selo;
  private meio = V();
  caiu = Infinity;
  /** Quanto o círculo continua aceso depois do lançamento. */
  brilho = 0.62;
  /** Onde a máquina está, para a câmera. */
  centro = 0;
  private perto: { dx: number; dz: number } | null = null;
  constructor(readonly p: Palco, readonly id: string, de = 0) {
    this.c = de;
    construir(id);
    const [e, d] = PARES[id] as readonly [Peca, Peca];
    pintarCirculo(e, d);
    this.selo = new Selo(id, 1.25);
    p.objeto(this.raiz);
    p.objeto(this.selo.g);
  }
  k(a: number, b: number): number { return suave((this.c - a) / (b - a)); }
  s(a: number, b: number): number { return saida((this.c - a) / (b - a)); }
  /** Passou por `t` neste quadro. */
  vez(t: number): boolean { return this.antes < t && this.c >= t; }
  /** Uma vez a cada `passo`, entre `a` e `b`; devolve a conta, ou -1. */
  entre(a: number, b: number, passo: number): number {
    if (this.c < a || this.c > b) return -1;
    const n = Math.floor((this.c - a) / passo);
    return this.antes < a || Math.floor((this.antes - a) / passo) !== n ? n : -1;
  }
  /** O círculo de conjuração: escreve até 0,9 s, estoura em 1,1 s e fica aceso até a obra cair. */
  circulo(x: number, y: number, z: number, r: number, plano: Plano = 'chao'): void {
    this.meio.set(x, y, z);
    for (const [i, m] of tintas.entries()) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m);
      o.position.set(x, y + (plano === 'chao' ? 0.025 + i * 0.006 : 0), z);
      if (plano === 'pe') o.rotation.y = Math.PI / 2; else o.rotation.x = -Math.PI / 2;
      o.renderOrder = 2;
      this.circulos.push(o);
      this.p.objeto(o);
    }
    if (this.p.trocado) this.p.posarAliado('Spell_Simple_Shoot', 0.12, 0.75); else this.p.posar('Spell_Simple_Shoot', 0.12, 0.75);
    if (plano === 'chao') this.meio.y = 0.95;
    // De pé ele fica na frente da máquina: depois de aberto, apaga mais.
    if (plano === 'pe') this.brilho = 0.34;
  }
  add<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, pai: THREE.Object3D = this.raiz): T { o.position.set(x, y, z); pai.add(o); return o; }
  grupo(x = 0, y = 0, z = 0, pai: THREE.Object3D = this.raiz): THREE.Group { return this.add(new THREE.Group(), x, y, z, pai); }
  /** Uma peça da máquina: chega em `nasce` e cai quando a obra desaba. */
  peca<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, nasce: number, de: Parte['de'] = 'fora', pai: THREE.Object3D = this.raiz): T {
    this.add(o, x, y, z, pai);
    o.visible = false;
    this.partes.push({ o, pos: o.position.clone(), giro: o.rotation.clone(), esc: o.scale.x, nasce, de, solta: false });
    return o;
  }
  /** Guarda o giro que a cena deu às peças depois de criá-las. */
  refixar(): void { for (const q of this.partes) q.giro.copy(q.o.rotation); }
  /** A runa se parte: a luz apaga, as peças caem e somem, e ficam os dez destroços. */
  desabar(impulso = V(), onde?: THREE.Vector3): void {
    if (this.caiu < Infinity) return;
    this.caiu = this.c;
    this.raiz.updateMatrixWorld(true);
    const meio = V(), cx = new THREE.Box3(), tam = V();
    const vivas = this.partes.filter((q) => q.o.visible && !q.solta);
    for (const q of vivas) meio.add(q.o.getWorldPosition(V()));
    if (vivas.length) meio.divideScalar(vivas.length); else meio.copy(this.meio);
    if (onde) meio.copy(onde);
    for (const q of vivas) {
      q.solta = true;
      this.raiz.attach(q.o);
      q.o.traverse((x) => { const m = x as THREE.Mesh, mat = m.material as THREE.Material | undefined; if (!mat) return; if (mat === luz || mat === luz2) m.material = M.escuro; else if (mat.transparent) m.visible = false; });
      cx.setFromObject(q.o).getSize(tam);
      const d = q.o.position.clone().sub(meio).setY(0);
      if (d.length() < 0.1) d.set(acaso(-1, 1), 0, acaso(-1, 1));
      d.normalize().multiplyScalar(acaso(0.5, 1.5)).add(impulso);
      d.y += acaso(0.4, 1.8);
      this.quedas.push({ o: q.o, v: d, w: V(acaso(-3, 3), acaso(-2, 2), acaso(-3, 3)), base: Math.min(tam.x, tam.y, tam.z) * 0.4, t: 0, some: true, esc: q.o.scale.clone() });
    }
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group(), r = 0.1 + (i % 3) * 0.03;
      g.add(i % 3 === 2 ? caixa(r * 1.8, r * 0.6, r * 1.2, M.chapa) : engrenagem(r, 10 + (i % 3) * 2, 0.04, i % 2 ? M.latao : M.aco, 0.5), malha(new THREE.IcosahedronGeometry(r * 0.42, 0), i % 2 ? luz2 : luz));
      const a = (i / 10) * TAU + acaso(-0.2, 0.2);
      this.add(g, meio.x, Math.max(0.4, meio.y * 0.7), meio.z);
      this.quedas.push({ o: g, v: V(Math.cos(a) * acaso(1.2, 2.4), acaso(2.4, 4.2), Math.sin(a) * acaso(1.2, 2.4)).addScaledVector(impulso, 0.5), w: V(acaso(-8, 8), acaso(-5, 5), acaso(-8, 8)), base: 0.05, t: 0, some: false, esc: g.scale.clone() });
    }
    this.p.estouro(meio, 60, 3.2);
    this.p.anel(V(meio.x, 0.04, meio.z), 2.2, 0.6);
    this.p.tremer(0.6);
  }
  passo(dt: number, tick: (c: number, dt: number) => void): void {
    this.antes = this.c || -1;
    this.c += dt;
    const { c, p } = this, morre = c - this.caiu;
    // a conjuração
    const escreve = suave(c / 0.95), fim = morre > 0 ? Math.max(0, 1 - morre / 0.45) : 1;
    tintas.forEach((m, i) => { (m.uniforms.k as { value: number }).value = i ? suave((c - 0.2) / 0.8) : escreve; (m.uniforms.op as { value: number }).value = (c < 1.1 ? 0.95 : 1.6 - (1.6 - this.brilho) * saida((c - 1.1) / 0.7)) * fim; });
    this.circulos.forEach((o, i) => { if (i === 0) o.rotateZ(dt * (0.25 + 1.2 * escreve * (1 - this.k(1.1, 1.8)))); o.scale.setScalar((0.72 + 0.28 * saida(c / 0.9)) * (1 + 0.05 * Math.max(0, 1 - Math.abs(c - 1.15) * 8)) * (morre > 0 ? 1 + 0.25 * (1 - fim) : 1)); });
    const g = this.selo.g, junta = this.k(0.25, 1);
    g.visible = c < 1.45;
    this.selo.por((1 - junta) * 1.5, (0.6 + 0.6 * junta) * (1 - this.k(1.12, 1.45)), 1);
    g.position.copy(this.meio).add(V(0, 0.15, 0));
    g.quaternion.copy(p.camera.quaternion);
    if (c < 1.15) p.nucleoEm = p.orbitaDe().lerp(this.meio.clone().add(V(0, 0.15, 0)), this.k(0.1, 0.6)); else if (this.vez(1.15)) p.nucleoEm = null;
    if (c < 1.05) for (let i = 0; i < 2; i++) { const a = acaso(0, TAU), r = acaso(0.9, 1.7); p.soltar(this.meio.clone().add(V(Math.cos(a) * r, acaso(-0.3, 0.6), Math.sin(a) * r)), V(-Math.cos(a) * r * 1.6, 0.1, -Math.sin(a) * r * 1.6), 0.55, 0, i ? corDaRuna2 : corDaRuna); }
    if (this.vez(1.1)) { p.estouro(this.meio, 40, 3.4); p.clarear(this.meio, 1); p.tremer(0.45); }
    p.penumbra = Math.min(this.k(0, 0.7), morre > 0 ? Math.max(0, 1 - morre / 0.8) : 1);
    // as peças que chegam
    for (const q of this.partes) {
      if (q.solta) continue;
      const k = saida((c - q.nasce) / 0.42);
      q.o.visible = c >= q.nasce;
      q.o.position.copy(q.pos);
      q.o.rotation.copy(q.giro);
      q.o.scale.setScalar(q.esc);
      if (k >= 1) continue;
      if (q.de === 'baixo') q.o.position.y -= (1 - k) * 2.6;
      else { q.o.position.addScaledVector(q.de === 'alto' ? V(0, 1.4, 0) : V(q.pos.x, Math.abs(q.pos.y) + 0.3, q.pos.z).normalize(), (1 - k) * 0.9); q.o.scale.setScalar(Math.max(0.001, k) * q.esc); q.o.rotateY((1 - k) * 2.4); }
    }
    tick(c, dt);
    for (const q of this.quedas) {
      q.t += dt;
      q.v.y -= 11 * dt;
      q.o.position.addScaledVector(q.v, dt);
      if (q.o.position.y < q.base) { q.o.position.y = q.base; q.v.y *= -0.28; q.v.x *= 0.5; q.v.z *= 0.5; q.w.multiplyScalar(0.35); if (!q.some && q.w.length() < 1) q.o.rotation.x += (Math.PI / 2 - q.o.rotation.x) * Math.min(1, dt * 10); }
      q.o.rotation.x += q.w.x * dt; q.o.rotation.y += q.w.y * dt; q.o.rotation.z += q.w.z * dt;
      if (q.some) { const k = 1 - suave((q.t - 0.55) / 0.5); q.o.scale.copy(q.esc).multiplyScalar(Math.max(0.001, k)); q.o.visible = k > 0.002; }
    }
  }
  fechar(): void { this.raiz.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); for (const o of this.circulos) o.geometry.dispose(); }

  // ---------- as feras ----------
  /** Leva a fera até (x, z) em `d` segundos, com um salto de `alto`. */
  levar(f: Fera, x: number, z: number, d: number, alto = 0, tomba = 0): void {
    const de = f.casa.clone(), t0 = f.tomba;
    this.p.tween(d, (k) => { const q = saida(k); f.casa.set(de.x + (x - de.x) * q, 0, de.z + (z - de.z) * q); f.alto = Math.sin(k * Math.PI) * alto; f.tomba = t0 + (tomba - t0) * q; }, () => { f.alto = 0; });
  }
  /** Joga para longe de um ponto. */
  afastar(f: Fera, x: number, z: number, dist: number, alto = 0.5, tomba = 0): void {
    const d = f.casa.clone().sub(V(x, 0, z)).setY(0);
    if (d.length() < 0.05) d.set(acaso(-1, 1), 0, acaso(-1, 1));
    d.normalize().multiplyScalar(dist).add(f.casa);
    this.p.golpe(f, 18);
    this.levar(f, d.x, d.z, 0.45, alto, tomba);
  }
  vivas(): Fera[] { return this.p.feras.filter((f) => f.g.visible); }
  /** Quem acompanha a máquina: o Artífice, quando não é ele que veste, ou o aliado de que a cena precisa. */
  companheiro(x: number, dx: number, dz: number, sempre: boolean): void {
    this.centro = x;
    if (!sempre && !this.p.trocado) return;
    this.perto = { dx, dz };
    this.p.aliado.visible = true;
    this.p.aliado.position.set(x + dx, 0, dz);
    this.p.aliado.rotation.y = Math.PI / 2;
  }
  /** Ele anda atrás da máquina, no passo dele. */
  acompanhar(x: number, dt: number): void {
    if (!this.perto || dt <= 0) return;
    const a = this.p.aliado.position, falta = x + this.perto.dx - a.x, v = Math.abs(falta) < 0.05 ? 0 : Math.max(-1.7, Math.min(1.7, falta * 3));
    a.x += v * dt;
    if (this.c > 1.5) this.p.posarAliado(Math.abs(v) > 0.2 ? 'Walk_Loop' : 'Idle_Loop', 0.2);
  }
  /** A cura: pontos que sobem em volta, na cor da segunda peça. */
  curar(em: THREE.Vector3, n = 14): void { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.p.soltar(em.clone().add(V(Math.cos(a) * 0.32, 0.05 + (i % 4) * 0.15, Math.sin(a) * 0.32)), V(0, 0.85, 0), 0.95, 0, corDaRuna2); } this.p.anel(em.clone().setY(0.04), 0.6, 0.7, true, corDaRuna2); }
  /** Um cilindro de luz esticado entre dois pontos. */
  fio(s2 = false): (a: THREE.Vector3, b: THREE.Vector3, r: number, op: number) => void {
    const m = this.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), facho({ segunda: s2, some: 0.05, turb: 0.45 })));
    return (a, b, r, op) => {
      const d = b.clone().sub(a), L = d.length();
      m.visible = op > 0.01 && L > 0.01;
      if (!m.visible) return;
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      m.scale.set(r * 2.6, L, r * 2.6);
      opaco(m, op);
    };
  }
}

/** `de` e `runa` servem às cenas dos saltos, que começam com a máquina já montada. */
export function roteiroDaObra(id: string, cena: Cena, { de = 0, runa = id, estado = 'obra' }: { de?: number; runa?: string; estado?: 'obra' | 'movimento' } = {}): Roteiro {
  let o: Obra | null = null, tick: (c: number, dt: number) => void = () => undefined;
  return {
    inicio: (p) => { o?.fechar(); o = new Obra(p, runa, de); p.obra = { foco: () => cena.foco(o as Obra) }; tick = cena.montar(o); },
    passo: (p, dt) => { if (!o) return; if (o.c > cena.dur) { p.ir(id, estado); return; } o.passo(dt, tick); },
  };
}
