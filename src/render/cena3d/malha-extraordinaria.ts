// 22/12/2026. Uma malha dinâmica compartilhada pelas técnicas. A largura
// dos fios segue a câmera ortográfica. Raízes e placas têm faces em profundidade.
import * as THREE from 'three';
import type { P } from '../vfx/cena';
import { TAU } from '../vfx/formas-extraordinarias';
import { COS_ELEVACAO, direcaoDaCamera } from './escala';

export interface V extends P { h: number }
const MAX_VERTICES = 32766;
const camera = direcaoDaCamera();
const diagonal = Math.SQRT1_2;

export const deslocar = (v: V, x: number, y: number, h: number): V => ({ x: v.x + x, y: v.y + y, h: v.h + h });
export const elevar = (v: V, h: number) => deslocar(v, 0, 0, h);
export const local = (v: V, ang: number, frente: number, lado: number, h: number) =>
  deslocar(v, frente * Math.cos(ang) - lado * Math.sin(ang), frente * Math.sin(ang) + lado * Math.cos(ang), h);
export const tela = (v: V, x: number, y: number) =>
  deslocar(v, (x - y * camera.y) * diagonal, (-x - y * camera.y) * diagonal, y * COS_ELEVACAO);
export const arco = (v: V, a: number, r: number) => tela(v, r * Math.cos(a), r * Math.sin(a));

export function materialExtraordinario() {
  return new THREE.MeshBasicMaterial({
    transparent: true, side: THREE.DoubleSide, vertexColors: true, depthWrite: false, toneMapped: false, forceSinglePass: true,
  });
}

export class MalhaExtraordinaria {
  private readonly posicoes = new THREE.BufferAttribute(new Float32Array(3 * MAX_VERTICES), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly cores = new THREE.BufferAttribute(new Uint8Array(4 * MAX_VERTICES), 4, true).setUsage(THREE.DynamicDrawUsage);
  private readonly tons = new Map<number, THREE.Color>();
  private readonly geometria = new THREE.BufferGeometry();
  private readonly material = materialExtraordinario();
  readonly malha = new THREE.Mesh(this.geometria, this.material);
  private n = 0;
  private continuacao?: MalhaExtraordinaria;

  constructor(private readonly cena: THREE.Scene, private readonly altura: (x: number, y: number) => number) {
    this.geometria.setAttribute('position', this.posicoes);
    this.geometria.setAttribute('color', this.cores);
    this.geometria.setDrawRange(0, 0);
    this.malha.name = 'habilidades-extraordinarias';
    this.malha.frustumCulled = false;
    this.malha.renderOrder = 5;
    this.malha.visible = false;
    cena.add(this.malha);
  }

  no(p: P, h = 0.065): V { return { x: p.x, y: p.y, h: this.altura(p.x, p.y) + h }; }

  private vertice(v: V, cor: THREE.Color, alpha: number) {
    this.posicoes.setXYZ(this.n, v.x + .5, v.h, v.y + .5);
    this.cores.setXYZW(this.n, cor.r, cor.g, cor.b, Math.min(1, Math.max(0, alpha)));
    this.n++;
  }

  face(a: V, b: V, c: V, cor: number, alpha = 1, alphaB = alpha, alphaC = alpha) {
    if (alpha <= 0 && alphaB <= 0 && alphaC <= 0) return;
    // Não cortar o último aviso numa sala cheia. Só aloca o lote seguinte
    // quando o atual enche e o reaproveita pelo resto da cena.
    if (this.n + 3 > MAX_VERTICES) {
      this.continuacao ??= new MalhaExtraordinaria(this.cena, this.altura);
      this.continuacao.face(a, b, c, cor, alpha, alphaB, alphaC);
      return;
    }
    let tom = this.tons.get(cor);
    if (!tom) {
      tom = new THREE.Color(cor);
      this.tons.set(cor, tom);
    }
    this.vertice(a, tom, alpha);
    this.vertice(b, tom, alphaB);
    this.vertice(c, tom, alphaC);
  }

  quad(a: V, b: V, c: V, d: V, cor: number, alpha = 1) {
    this.face(a, b, c, cor, alpha);
    this.face(c, d, a, cor, alpha);
  }

  fio(a: V, b: V, largura: number, cor: number, alpha = 1, ponta = largura) {
    const dx = b.x - a.x, dy = b.y - a.y, dh = b.h - a.h;
    const x = camera.y * dy - camera.z * dh;
    const h = camera.z * dx - camera.x * dy;
    const y = camera.x * dh - camera.y * dx;
    const mag = Math.hypot(x, h, y);
    if (mag < 1e-5 || alpha <= 0) return;
    const u = largura / (mag * 2), v = ponta / (mag * 2);
    this.quad(deslocar(a, x * u, y * u, h * u), deslocar(b, x * v, y * v, h * v),
      deslocar(b, -x * v, -y * v, -h * v), deslocar(a, -x * u, -y * u, -h * u), cor, alpha);
  }

  halo(v: V, r: number, cor: number, alpha: number) {
    let anterior = arco(v, 0, r);
    for (let i = 1; i <= 12; i++) {
      const ponta = arco(v, TAU * i / 12, r);
      this.face(v, anterior, ponta, cor, alpha, 0, 0);
      anterior = ponta;
    }
  }

  brilho(v: V, r: number, cor: number, alpha: number) {
    this.halo(v, r * 1.8, cor, alpha * .65);
    this.face(tela(v, -r, 0), tela(v, r, .014), tela(v, 0, -.023), 0xfff7df, alpha);
    this.face(tela(v, 0, r * 1.4), tela(v, -.02, 0), tela(v, 0, -r * 1.4), 0xfff7df, alpha);
  }

  // Uma lasca de quatro faces com a nervura levantada.
  lasca(a: V, b: V, ponta: V, meio: V, escuro: number, claro: number, alpha: number) {
    this.face(a, b, ponta, escuro, alpha);
    this.face(a, ponta, meio, claro, alpha);
    this.face(b, meio, ponta, escuro, alpha);
    this.face(a, meio, b, claro, alpha * .75);
  }

  exibir() {
    this.geometria.setDrawRange(0, this.n);
    this.malha.visible = this.n > 0;
    if (this.n) for (const a of [this.posicoes, this.cores]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a.itemSize * this.n);
      a.needsUpdate = true;
    }
    this.n = 0;
    this.continuacao?.exibir();
  }

  destruir() {
    this.continuacao?.destruir();
    this.malha.removeFromParent();
    this.geometria.dispose();
    this.material.dispose();
  }
}
