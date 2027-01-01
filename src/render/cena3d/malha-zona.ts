// Uma malha colorida por zona, sem objetos por partícula. Os vértices estão em células.
// Alturas são verticais no mundo. A câmera, a profundidade e o terreno são os da cena.
import * as THREE from 'three';
import type { AlturaDoChao3d } from './chao-elemental3d';

export type Ponto = { x: number; y: number; h: number };
const TAU = Math.PI * 2;
const cores = new Map<number, THREE.Color>();
function tinta(hex: number) {
  let c = cores.get(hex);
  if (!c) { c = new THREE.Color(hex); cores.set(hex, c); }
  return c;
}

export class MalhaZona {
  private n = 0;
  private fixos = 0;
  private inicio = 0;
  private capacidade = 3072;
  private pos = new THREE.BufferAttribute(new Float32Array(this.capacidade * 3), 3);
  private rgba = new THREE.BufferAttribute(new Float32Array(this.capacidade * 4), 4);
  private readonly objeto = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true,
  }));

  constructor(cena: THREE.Object3D, readonly altura: AlturaDoChao3d) {
    this.objeto.name = 'Zona de Controle';
    this.objeto.renderOrder = 3;
    this.objeto.frustumCulled = false; // O corte pela área visível é anterior ao desenho.
    this.objeto.visible = false;
    this.ligar();
    cena.add(this.objeto);
  }

  private ligar() {
    this.objeto.geometry.setAttribute('position', this.pos.setUsage(THREE.DynamicDrawUsage));
    this.objeto.geometry.setAttribute('color', this.rgba.setUsage(THREE.DynamicDrawUsage));
  }

  private ampliar() {
    this.capacidade *= 2;
    const pos = new Float32Array(3 * this.capacidade), rgba = new Float32Array(4 * this.capacidade);
    pos.set(this.pos.array);
    rgba.set(this.rgba.array);
    this.objeto.geometry.dispose();
    this.objeto.geometry = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(pos, 3);
    this.rgba = new THREE.BufferAttribute(rgba, 4);
    this.ligar();
  }

  private escrever(p: Ponto, c: THREE.Color, a: number) {
    if (this.n >= this.capacidade) this.ampliar();
    this.pos.setXYZ(this.n, p.x + .5, p.h, p.y + .5);
    this.rgba.setXYZW(this.n++, c.r, c.g, c.b, a);
  }

  /** O perímetro, as bocas e os avisos permanentes ficam no início do mesmo buffer. */
  gravarBase(desenhar: () => void) {
    this.n = this.inicio = 0;
    desenhar();
    this.fixos = this.n;
  }

  terminar() {
    this.objeto.visible = this.n > 0;
    this.objeto.geometry.setDrawRange(0, this.n);
    if (this.n > this.inicio) for (const a of [this.pos, this.rgba]) {
      a.clearUpdateRanges();
      a.addUpdateRange(this.inicio * a.itemSize, (this.n - this.inicio) * a.itemSize);
      a.needsUpdate = true;
    }
    this.n = this.inicio = this.fixos;
  }

  destruir() {
    this.objeto.removeFromParent();
    this.objeto.geometry.dispose();
    this.objeto.material.dispose();
  }

  ponto(x: number, y: number, h = 0): Ponto {
    return { x, y, h: this.altura(x, y) + .075 + h };
  }

  face(a: Ponto, b: Ponto, c: Ponto, cor: number, alpha = 1, topo = cor, fim = alpha) {
    const t = tinta(cor);
    this.escrever(a, t, alpha);
    this.escrever(b, t, alpha);
    this.escrever(c, tinta(topo), fim);
  }

  faixa(a: Ponto, b: Ponto, c: Ponto, d: Ponto, cor: number, alpha: number, fim = alpha, topo = cor) {
    const t = tinta(cor), u = tinta(topo);
    this.escrever(a, t, alpha); this.escrever(b, t, alpha); this.escrever(c, u, fim);
    this.escrever(a, t, alpha); this.escrever(c, u, fim); this.escrever(d, u, fim);
  }

  // Fita estreita entre dois pontos, com largura independente da altura da ponta.
  fita(a: Ponto, b: Ponto, largura: number, cor: number, alpha: number, ponta = largura, fim = alpha) {
    const l = Math.hypot(b.y - a.y, b.x - a.x);
    const dx = l ? (b.y - a.y) / l : .707, dy = l ? (a.x - b.x) / l : -.707;
    const lado = (p: Ponto, k: number) => ({ x: p.x + dx * k, y: p.y + dy * k, h: p.h });
    this.faixa(lado(a, -largura / 2), lado(a, largura / 2), lado(b, ponta / 2), lado(b, -ponta / 2), cor, alpha, fim);
  }

  anel(x: number, y: number, raio: number, largura: number, cor: number, alpha: number, arco = 1, h = 0) {
    if (raio <= 0 || alpha <= 0 || arco <= 0) return;
    const n = Math.max(6, Math.ceil(Math.min(96, 14 + raio * 9) * arco));
    let a = this.ponto(x + raio, y, h), b = this.ponto(x + raio - largura, y, h);
    for (let i = 1; i <= n; i++) {
      const ang = TAU * arco * i / n, u = Math.cos(ang), v = Math.sin(ang);
      const c = this.ponto(x + raio * u, y + raio * v, h);
      const d = this.ponto(x + (raio - largura) * u, y + (raio - largura) * v, h);
      this.faixa(a, c, d, b, cor, alpha);
      a = c; b = d;
    }
  }

  // Cristal de duas pontas. A luz incide de lado sobre as faces, com aresta clara.
  cristal(base: Ponto, r: number, altura: number, cor: number, ponta: number, inclinacao = 0, alpha = 1) {
    const topo = { x: base.x + inclinacao, y: base.y, h: base.h + altura };
    const lado = (i: number) => ({ x: base.x + r * Math.cos(i * TAU / 5), y: base.y + r * Math.sin(i * TAU / 5), h: base.h + altura * .3 });
    let a = lado(0);
    for (let i = 1; i <= 5; i++) {
      const b = lado(i);
      this.face(a, b, base, cor, alpha, 0x251a36, alpha);
      this.face(a, b, topo, i === 2 ? ponta : i === 1 ? 0x393153 : cor, alpha, ponta);
      a = b;
    }
  }
}
