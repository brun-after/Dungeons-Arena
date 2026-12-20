import * as THREE from 'three';
import type { EstadoJogo } from '../../core/estado';
import { corDoEncanto } from '../encantos';
import type { AlturaDoChao3d } from './chao-elemental3d';

// Um lote por geometria, compartilhado entre conjuradores. A base acompanha o relevo da cena.
function lote(geometria: THREE.BufferGeometry, material: THREE.Material) {
  const m = new THREE.InstancedMesh(geometria, material, 512);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, new THREE.Color());
  m.count = 0;
  return m;
}

export class Encantos3d {
  private readonly aura = new THREE.MeshBasicMaterial({ transparent: true, opacity: .82, depthWrite: false });
  private readonly pedra = new THREE.MeshStandardMaterial({ flatShading: true, roughness: .84 });
  private readonly cristal = lote(new THREE.OctahedronGeometry(1), this.aura);
  private readonly rocha = lote(new THREE.DodecahedronGeometry(1), this.pedra);
  private readonly espiral = lote(new THREE.TorusGeometry(1, .048, 4, 24, Math.PI * 1.48).rotateX(-Math.PI / 2), this.aura);
  private readonly lotes = [this.cristal, this.rocha, this.espiral];
  private readonly obj = new THREE.Object3D();
  private readonly tinta = new THREE.Color();

  constructor(cena: THREE.Scene, private altura: AlturaDoChao3d) { cena.add(...this.lotes); }

  private por(l: THREE.InstancedMesh, cor: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, giro = 0, inclinacao = 0) {
    if (l.count >= l.instanceMatrix.count) return;
    const o = this.obj;
    o.position.set(x,y,z);
    o.scale.set(sx,sy,sz);
    o.rotation.set(0,giro,inclinacao,'YXZ');
    o.updateMatrix();
    l.setMatrixAt(l.count, o.matrix);
    l.setColorAt(l.count++, this.tinta.setHex(cor));
  }

  quadro(estado: EstadoJogo, vista: number[]) {
    for (const l of this.lotes) l.count = 0;
    for (const c of estado.encantos ?? []) {
      if (c.x < (vista[0] ?? 0)-4 || c.x > (vista[2] ?? 0)+4 || c.y < (vista[1] ?? 0)-4 || c.y > (vista[3] ?? 0)+4) continue;
      const x = c.x + .5, z = c.y + .5, y = this.altura(c.x,c.y);
      const t = (estado.tick - c.inicio) / 60, a = t * 3, cor = corDoEncanto(c.elemento);
      if (c.tipo === 'tornado') {
        // Faixas helicoidais abertas. O pé permanece estreito e o eixo oscila mais no topo.
        for (let i=0; i<11; i++) {
          const u = i / 10, r = .16 + 1.08 * u * u, g = a * 2.5 + 1.25 * i;
          const dx = .2 * u * Math.cos(a), dz = .2 * u * Math.sin(a);
          this.por(this.espiral, i % 4 === 0 ? 0xeaffff : cor, x+dx,y+.15+u*2.35,z+dz,r,1.65,r,g,.17);
          this.por(this.cristal, cor,x+dx+r*Math.cos(g),y+.15+u*2.35,z+dz-r*Math.sin(g),.06,.14,.06,g,.6);
        }
      } else if (c.tipo === 'golem') {
        const v = .07 * Math.sin(a);
        this.por(this.rocha,cor,x,y+.78+v,z,.46,.45,.32,a*.1);
        this.por(this.rocha,0x433d4f,x,y+1.31+v,z,.25,.27,.24,.3);
        this.por(this.cristal,0xffffff,x,y+1.33+v,z+.21,.16,.04,.05);
        this.por(this.cristal,0xffffff,x,y+.81+v,z+.28,.12,.2,.08,a);
        for (const s of [-1,1]) {
          this.por(this.rocha,0x51455b,x+s*.21,y+.23,z,.22,.28,.22);
          this.por(this.rocha,cor,x+s*.53,y+.92+v,z,.24,.26,.23,a*.3);
          this.por(this.rocha,cor,x+s*.61,y+.53-s*v,z+.12,.21,.26,.22,a*.5);
        }
        this.por(this.espiral,cor,x,y+.38,z,.92,.8,.92,a,.23);
      } else if (c.tipo === 'lanca') {
        const destino = estado.entidades.find(e => e.id === c.fila[0]);
        const voa = estado.tick >= c.disparo && destino;
        const g = voa ? Math.atan2(c.y-voa.y,voa.x-c.x) : -Math.PI/4;
        const h = y+(voa ? 1 : 2.05+.12*Math.sin(a));
        this.por(this.cristal,cor,x,h,z,.076,.96,.076,g,Math.PI/2);
        this.por(this.cristal,0xfffbea,x+.78*Math.cos(g),h,z-.78*Math.sin(g),.16,.42,.16,g,Math.PI/2);
        this.por(this.espiral,cor,x,h,z,.33,.8,.33,g,Math.PI/2);
      } else if (c.tipo === 'chuva') {
        for (let i=0;i<20;i++) {
          const g = i*2.4, r = Math.sqrt((i+.5)/20)*c.raio;
          this.por(this.cristal,cor,x+r*Math.cos(g),y+.2+((i*.61+t*1.6)%1)*2.4,z+r*Math.sin(g),.035,.21,.035,0,.16);
        }
      } else if (c.tipo === 'prisma' || c.tipo === 'elo') {
        const n = c.tipo === 'prisma' ? c.restantes : 1;
        for (let i=0; i<n; i++) {
          const g = a+i*2*Math.PI/n, r = c.tipo === 'prisma' ? .75 : 0;
          this.por(this.cristal,cor,x+r*Math.cos(g),y+(r ? 1 : 2.1)+.12*Math.sin(g),z+r*Math.sin(g),.14,.32,.14,g);
        }
      }
    }
    for (const l of this.lotes) {
      l.visible = l.count > 0;
      if (!l.visible) continue;
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
    }
  }

  destruir() {
    for (const l of this.lotes) { l.removeFromParent(); l.dispose(); l.geometry.dispose(); }
    this.pedra.dispose();
    this.aura.dispose();
  }
}
