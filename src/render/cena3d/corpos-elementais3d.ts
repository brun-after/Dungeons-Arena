import * as THREE from 'three';
import type { Golem } from '../../combat/mago';
import { montarMineral, type PecaMineral } from '../corpos-minerais';

const volta = Math.PI*2;

// A mesma deformação em vértices coincidentes mantém a rocha fechada. Os planos
// de fratura têm tamanhos diferentes, com estratos escuros nas faces inferiores.
function basalto() {
  const geo = new THREE.DodecahedronGeometry(1,1);
  const pos = geo.getAttribute('position');
  const cores = new THREE.Float32BufferAttribute(new Float32Array(pos.count*3),3);
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = 1+.091*Math.cos(9*x+4*y+2*z)+.077*Math.sin(7*y-3*z);
    const h = Math.max(-.81,Math.min(.84,y*r+.074*x));
    pos.setXYZ(i,x*r+.12*h,h,z*r-.073*x);
    const valor = .74+.14*h+.145*Math.sin(Math.floor(i/3)*17.1);
    cores.setXYZ(i,valor,valor*.96,valor*.9);
  }
  geo.setAttribute('color',cores);
  geo.computeVertexNormals();
  return geo;
}

// Corte hexagonal quebrado, com lascas longitudinais. A base muito mais larga
// que a ponta fica no alto. Cada faceta refrata uma faixa diferente de azul.
function estalactite() {
  const vertices: number[] = [], cores: number[] = [];
  const aneis = [
    [-1,0,.094,0xffffff,.98], [.05,.63,.048,0x92f6ff,.89], [.52,.96,0,0x3498db,.72],
    [.8,1,0,0x307bb3,.86], [.95,.68,-.047,0x96edff,.91], [1,0,-.082,0xf6ffff,1],
  ] as const;
  const cor = new THREE.Color();
  const ponto = (anel: number, lado: number, corte: number) => {
    const faixa = aneis[anel];
    if (!faixa) return;
    const [h,r,d,tinta,op] = faixa, a = volta*lado/6;
    const k = r*(.95+.087*Math.cos(a*2+1));
    vertices.push(d+k*Math.cos(a),h+.063*r*Math.sin(3*a+.7),k*Math.sin(a));
    cor.setHex(tinta);
    cores.push(cor.r*corte,cor.g*corte,cor.b*corte,op);
  };
  for (let i=0; i<6; i++) for (let j=0; j<aneis.length-1; j++) {
    const k = .78+.205*Math.sin(4.8*i+.67*j);
    ponto(j,i,k); ponto(j+1,i,k); ponto(j,i+1,k);
    ponto(j,i+1,k*.83); ponto(j+1,i,k*.83); ponto(j+1,i+1,k*.83);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cores,4));
  return geo;
}

function lote(geo: THREE.BufferGeometry, material: THREE.Material, limite: number) {
  const malha = new THREE.InstancedMesh(geo,material,limite);
  malha.count = 0;
  malha.visible = false;
  malha.frustumCulled = false;
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malha.setColorAt(0,new THREE.Color());
  malha.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  return malha;
}

export class CorposElementais3d {
  private readonly pedra = lote(basalto(),new THREE.MeshStandardMaterial({
    vertexColors:true, flatShading:true, roughness:.94,
  }),1536);
  private readonly gelo = lote(estalactite(),new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, toneMapped:false,
  }),1536);
  private readonly luz = lote(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial({
    toneMapped:false, transparent:true, opacity:.92, depthWrite:false,
  }),1024);
  private readonly partes = { rocha:this.pedra, gelo:this.gelo, luz:this.luz };
  private readonly lotes = Object.values(this.partes);
  private readonly parte = new THREE.Object3D();
  private readonly raiz = new THREE.Object3D();
  private readonly matriz = new THREE.Matrix4();
  private readonly cor = new THREE.Color();

  constructor(cena: THREE.Scene) {
    this.gelo.renderOrder = 3;
    this.luz.renderOrder = 4;
    cena.add(...this.lotes);
  }

  iniciar() {
    for (const lote of this.lotes) lote.count = 0;
  }

  private readonly por: PecaMineral = (forma,cor,x,y,z,rx,ry,rz,giro=0,inclinacao=0,avancar=0) => {
    const lote = this.partes[forma];
    if (lote.count >= lote.instanceMatrix.count) return;
    this.parte.position.set(x,y,z);
    this.parte.scale.set(rx,ry,rz);
    this.parte.rotation.set(avancar,giro,inclinacao,'YXZ');
    this.parte.updateMatrix();
    this.matriz.multiplyMatrices(this.raiz.matrix,this.parte.matrix);
    lote.setMatrixAt(lote.count,this.matriz);
    lote.setColorAt(lote.count++,this.cor.setHex(cor));
  };

  desenhar(g: Golem, x: number, y: number, z: number, giro: number, altura: number, tick: number, t: number, reduzido: boolean) {
    this.raiz.position.set(x,y,z);
    this.raiz.rotation.y = giro;
    this.raiz.scale.setScalar(altura);
    this.raiz.updateMatrix();
    montarMineral(g,tick,t,reduzido,this.por);
  }

  concluir() {
    for (const lote of this.lotes) {
      lote.visible = lote.count>0;
      if (!lote.visible) continue;
      for (const a of [lote.instanceMatrix,lote.instanceColor]) if (a) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,lote.count*a.itemSize);
        a.needsUpdate = true;
      }
    }
  }

  destruir() {
    for (const lote of this.lotes) {
      lote.removeFromParent();
      lote.geometry.dispose();
      lote.material.dispose();
      lote.dispose();
    }
  }
}
