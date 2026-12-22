import { faixaDeResina, gema, lagrima, lasca, poca } from './retorta-formas';
import { material } from './retorta-materiais';
import * as THREE from 'three';
import type { Formula } from '../../../combat/alquimista/tipos';

export type Altura = (x: number, y: number) => number;
export const TAU = Math.PI * 2;
export const ciclo = (t: number) => t - Math.floor(t);
export const unitario = (t: number) => Math.max(0, Math.min(1, t));

/** O gargalo e o fecho compartilham as alturas. A geometria do bojo identifica o primeiro reagente. */
const BOJOS: Record<Formula, [number, number][]> = {
  eter: [[0.25,-1],[0.62,-0.76],[0.47,-0.42],[1,0.22],[0.92,0.48],[0.57,0.67]],
  resina: [[0.68,-0.78],[1.08,-0.57],[1.12,0.05],[0.86,0.35],[0.55,0.64]],
  fulminato: [[0.52,-0.92],[0.84,-0.76],[0.94,-0.57],[0.94,0.32],[0.82,0.54],[0.60,0.59]],
  mercurio: [[0.32,-0.91],[0.68,-0.76],[0.92,-0.45],[1,-0.1],[0.94,0.25],[0.76,0.47],[0.54,0.64]],
  cristal: [[0.28,-1],[0.95,-0.28],[0.95,0.23],[0.61,0.57]],
  oleo: [[0.94,-0.92],[1.12,-0.71],[1.1,-0.54],[0.48,0.46]],
  enxofre: [[0.43,-1.09],[0.71,-0.84],[0.84,-0.08],[0.82,0.24],[0.55,0.63]],
};
function frasco(f: Formula) {
  const perfil = BOJOS[f];
  const pontos = [new THREE.Vector2(0,perfil[0]?.[1] ?? -1), ...perfil.map(([r,h]) => new THREE.Vector2(r,h))];
  for (const [r,h] of [[0.33,0.73],[0.32,0.83],[0.47,0.88],[0.46,.98],[0.51,1.01],[0.48,1.1],[0.27,1.12],[0.30,1.3],[0,1.3]] as const)
    pontos.push(new THREE.Vector2(r,h));
  return new THREE.LatheGeometry(pontos, f==='cristal'?6:f==='fulminato'?12:24);
}

/** Toro com o lado oculto elevado. A corrente passa por trás da esfera e cruza sua frente de verdade. */
function plasma() {
  const g=new THREE.TorusGeometry(1.45,.52,16,68);
  const v=g.getAttribute('position');
  for(let i=0;i<v.count;i++){
    const x=v.getX(i), y=v.getY(i), z=v.getZ(i);
    v.setXYZ(i,(x+y)*Math.SQRT1_2,.22*x+.29*y+.63*Math.max(0,-y)-z*.56,(y-x)*Math.SQRT1_2);
  }
  g.computeVertexNormals();
  return g;
}

function lote(g: THREE.BufferGeometry, m: THREE.ShaderMaterial, n: number) {
  const cores = new THREE.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('secundario',cores);
  const mesh = new THREE.InstancedMesh(g,m,n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0,new THREE.Color());
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  return {mesh,cores};
}

function loteDeslize(n: number) {
  const plano = new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const cortes = new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage);
  plano.setAttribute('cortes',cortes);
  return { ...lote(plano,material('deslize'),n), cortes };
}

const vertical = new THREE.Vector3(0,1,0);
export class LotesAlquimicos {
  private readonly vidro=material('vidro');
  private readonly gotas=material('gotas');
  private readonly gema=material('gema');
  private readonly fita=material('fita');
  private readonly lotes={
    eter:lote(frasco('eter'),this.vidro,32),
    resina:lote(frasco('resina'),this.vidro,32),
    fulminato:lote(frasco('fulminato'),this.vidro,32),
    mercurio:lote(frasco('mercurio'),this.vidro,32),
    cristal:lote(frasco('cristal'),this.vidro,32),
    oleo:lote(frasco('oleo'),this.vidro,32),
    enxofre:lote(frasco('enxofre'),this.vidro,32),
    gota:lote(lagrima(),this.gotas,384),
    liquido:lote(new THREE.SphereGeometry(1,16,10),this.gotas,192),
    caco:lote(lasca(),this.gema,480),
    pedra:lote(lasca(true),material('pedra'),168),
    brilho:lote(new THREE.SphereGeometry(1,7,5),material('brilho'),512),
    haste:lote(new THREE.CylinderGeometry(1,1,1,7),material('haste'),440),
    fita:lote(new THREE.CylinderGeometry(.96,1,1,6),this.fita,1400),
    faisca:lote(new THREE.ConeGeometry(1,1,6),this.fita,256),
    plasma:lote(plasma(),material('plasma'),8),
    nucleo:lote(new THREE.SphereGeometry(1,44,28),material('nucleo'),12),
    bruma:lote(new THREE.SphereGeometry(1,12,8),material('bruma'),320),
    labareda:lote(new THREE.SphereGeometry(1,12,10),material('labareda'),280),
    halo:lote(new THREE.SphereGeometry(1,12,8),material('halo'),400),
    gema:lote(gema(),this.gema,360),
    seiva:lote(poca(),material('seiva'),208),
    trilha:lote(faixaDeResina(),material('trilha'),288),
    deslize:loteDeslize(512),
    petroleo:lote(poca(),material('petroleo'),88),
    azougue:lote(poca(),material('azougue'),120),
    gel:lote(new THREE.LatheGeometry([
      [1,0],[.99,.18],[.965,.3],[.94,.34],[.91,.31],[.84,.23],[.76,.26],
      [.65,.44],[.54,.63],[.43,.76],[.3,.88],[.19,.96],[.09,.99],[0,1],
    ].map(([r,h])=>new THREE.Vector2(r,h)),48),material('gel'),24),
    onda:lote(new THREE.TorusGeometry(1,.025,6,40).rotateX(-Math.PI/2),this.fita,48),
    cinza:lote(poca(),material('cinza'),64),
  };
  private readonly grupos=Object.entries(this.lotes);
  private readonly materiais=new Set(this.grupos.map(([,g])=>g.mesh.material));
  private readonly objeto=new THREE.Object3D();
  private readonly tinta=new THREE.Color();
  private readonly vetor=new THREE.Vector3();

  constructor(cena: THREE.Scene, readonly altura: Altura) {
    for (const [nome,{mesh}] of this.grupos) {
      mesh.name='retorta-'+nome;
      // Desenhar o chão antes dos volumes transparentes, e os reflexos por último.
      mesh.renderOrder=['seiva','trilha','deslize','petroleo','azougue','cinza','gel'].includes(nome)?-2:
        nome==='bruma'?-1:nome==='brilho'||nome==='halo'?2:0;
      mesh.visible=false;
      cena.add(mesh);
    }
  }
  /** Um exemplar de cada geometria no mesmo lote que será usado nas explosões. */
  amostrar(): void {
    this.iniciar(0);
    for (const [tipo] of this.grupos) this.peca(tipo as keyof typeof this.lotes, 0xffdd99, 0, 0, 0.5, 0.25);
    this.finalizar();
  }

  iniciar(segundos: number): void {
    for (const [, {mesh}] of this.grupos) mesh.count=0;
    for (const m of this.materiais) if (m.uniforms.tempo) m.uniforms.tempo.value=segundos;
  }
  private gravar(tipo: keyof LotesAlquimicos['lotes'], cor: number, segunda: number) {
    const {mesh,cores}=this.lotes[tipo];
    const i=mesh.count;
    if (i>=mesh.instanceMatrix.count) return;
    this.objeto.updateMatrix();
    mesh.setMatrixAt(i,this.objeto.matrix);
    mesh.setColorAt(i,this.tinta.setHex(cor));
    const b=this.tinta.setHex(segunda);
    cores.setXYZ(i,b.r,b.g,b.b);
    mesh.count++;
  }
  /** x,y em células da simulação, z em altura absoluta, dimensões em raios. */
  peca(tipo: keyof LotesAlquimicos['lotes'], cor: number, x: number,y: number,z: number,
    rx: number, ry=rx, rz=rx, angX=0,angY=0,angZ=0, segunda=cor): void {
    if (rx<.0001 || ry<.0001 || rz<.0001) return;
    const o=this.objeto;
    o.position.set(x+.5,z,y+.5);
    o.scale.set(rx,ry,rz);
    o.rotation.set(angX,angY,angZ,'YXZ');
    this.gravar(tipo,cor,segunda);
  }
  ligar(tipo:'fita'|'haste'|'faisca', cor:number, x:number,y:number,z:number, a:number,b:number,h:number,r:number, segunda=cor) {
    const v=this.vetor.set(a-x,h-z,b-y);
    const comprimento=v.length();
    if (comprimento<.001 || r<.001) return;
    const o=this.objeto;
    o.position.set((a+x+1)*.5,(h+z)*.5,(b+y+1)*.5);
    o.scale.set(r,comprimento+r*.32,r);
    o.quaternion.setFromUnitVectors(vertical,v.multiplyScalar(1/comprimento));
    this.gravar(tipo,cor,segunda);
  }
  /** Inclinação das emendas e distância de cada extremidade do rio. */
  cortesDoDeslize(entrada:number, saida:number, inicio:number, fim:number) {
    const {mesh,cortes}=this.lotes.deslize;
    if (mesh.count<cortes.count) cortes.setXYZW(mesh.count,entrada,saida,inicio,fim);
  }
  finalizar() {
    for (const [, {mesh,cores}] of this.grupos) {
      mesh.visible=mesh.count>0;
      if (!mesh.visible) continue;
      const cortes = mesh===this.lotes.deslize.mesh ? this.lotes.deslize.cortes : undefined;
      for (const atributo of [mesh.instanceMatrix,mesh.instanceColor,cores,cortes]) if (atributo) {
        atributo.clearUpdateRanges();
        atributo.addUpdateRange(0,mesh.count*atributo.itemSize);
        atributo.needsUpdate=true;
      }
    }
  }
  destruir() {
    for (const [, {mesh}] of this.grupos) { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); }
    for (const m of this.materiais) m.dispose();
  }
}
