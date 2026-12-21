import * as THREE from 'three';
import type { Traco } from '../selos-mago';
import type { AlturaDoChao3d } from './chao-elemental3d';

const LIMITE = 2048;

/** Uma malha dinâmica para todos os traços do chão. Cada ponta repousa na altura
 * do terreno e respeita a profundidade dos corpos e dos obstáculos. */
export class Selos3d {
  private readonly pos = new THREE.BufferAttribute(new Float32Array(LIMITE*4*3),3).setUsage(THREE.DynamicDrawUsage);
  private readonly rgba = new THREE.BufferAttribute(new Float32Array(LIMITE*4*4),4).setUsage(THREE.DynamicDrawUsage);
  private readonly malha = new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  private readonly tinta = new THREE.Color();
  private n = 0;

  constructor(cena: THREE.Scene, private altura: AlturaDoChao3d) {
    const indices = new Uint16Array(LIMITE*6);
    for (let i=0; i<LIMITE; i++) {
      const k = i*4;
      indices.set([k,k+1,k+2,k+1,k+3,k+2],i*6);
    }
    const g = this.malha.geometry;
    g.setIndex(new THREE.BufferAttribute(indices,1));
    g.setAttribute('position',this.pos);
    g.setAttribute('color',this.rgba);
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.renderOrder = 2;
    cena.add(this.malha);
  }

  readonly traco: Traco = (x,y,X,Y,largura,cor,alfa) => {
    if (this.n >= LIMITE || alfa <= 0) return;
    const d = Math.hypot(X-x,Y-y);
    if (d < .001) return;
    const dx = (Y-y)*largura/(2*d), dy = (x-X)*largura/(2*d);
    const h = this.altura(x,y)+.045, H = this.altura(X,Y)+.045;
    const k = this.n++ * 4;
    this.pos.setXYZ(k,x+.5-dx,h,y+.5-dy);
    this.pos.setXYZ(k+1,x+.5+dx,h,y+.5+dy);
    this.pos.setXYZ(k+2,X+.5-dx,H,Y+.5-dy);
    this.pos.setXYZ(k+3,X+.5+dx,H,Y+.5+dy);
    const {r,g,b} = this.tinta.setHex(cor);
    for (let i=k; i<k+4; i++) this.rgba.setXYZW(i,r,g,b,alfa);
  };

  terminar() {
    this.malha.visible = this.n > 0;
    if (!this.n) return;
    this.malha.geometry.setDrawRange(0,this.n*6);
    for (const a of [this.pos,this.rgba]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0,this.n*4*a.itemSize);
      a.needsUpdate = true;
    }
    this.n = 0;
  }

  destruir() {
    this.malha.removeFromParent();
    this.malha.geometry.dispose();
    this.malha.material.dispose();
  }
}
