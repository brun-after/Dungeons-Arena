import * as THREE from 'three';
import type { EstadoJogo } from '../../../core/estado';
import { eter, type UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';
import { alturaBomba, borda, cores, faseNucleo } from './retorta-visual';

type Altura = (x:number,y:number) => number;
type Geometria = THREE.BufferGeometry;
type Lote = THREE.InstancedMesh<Geometria,THREE.Material>;

function lote(g: Geometria, m: THREE.Material,n = 16): Lote {
  const mesh = new THREE.InstancedMesh(g,m,n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0,new THREE.Color());
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** O disco tem geometria inclinada em torno da esfera. A cor e a densidade variam por raio e azimute. */
function plasma() {
  return new THREE.ShaderMaterial({
    uniforms:{tempo:{value:0}},
    transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec2 pos;
      varying vec3 tinta;
      void main(){
        pos=position.xy;
        tinta=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 pos;
      varying vec3 tinta;
      uniform float tempo;
      void main(){
        float r=length(pos);
        float a=atan(pos.y,pos.x)-tempo/(r*r);
        float fio=cos(29.*r+3.*a)+0.5*sin(51.*r-5.*a)+0.4*cos(96.*r+a*2.);
        float queda=(1.-smoothstep(1.05,2.85,r))*smoothstep(.78,.95,r);
        float brasa=pow(max(0.,1.-abs(r-1.08)*3.),2.);
        vec3 cor=mix(tinta,vec3(1.,.87,.64),brasa);
        gl_FragColor=vec4(cor*(1.+brasa),queda*(.48+.19*fio+.6*brasa));
        #include <colorspace_fragment>
      }`,
  });
}

export class Retorta3d {
  private readonly disco = plasma();
  private readonly brilhante = new THREE.MeshBasicMaterial();
  private readonly metal = new THREE.MeshStandardMaterial({ roughness:0.37, metalness:0.36 });
  private readonly chao = new THREE.MeshBasicMaterial({ transparent:true, opacity:0.33, depthWrite:false, side:THREE.DoubleSide });
  private readonly lotes = {
    frasco:lote(new THREE.SphereGeometry(1,12,8),this.brilhante),
    lacre:lote(new THREE.CylinderGeometry(0.6,0.75,0.66,8),this.metal),
    faceta:lote(new THREE.OctahedronGeometry(),this.metal),
    mancha:lote(new THREE.CircleGeometry(1,32),this.chao),
    disco:lote(new THREE.RingGeometry(0.78,2.88,64),this.disco),
    horizonte:lote(new THREE.TorusGeometry(1,0.042,6,64),this.brilhante),
    esfera:lote(new THREE.SphereGeometry(1,32,20),this.brilhante),
    rastro:lote(new THREE.ConeGeometry(1,1,5),this.brilhante),
  };
  private readonly objeto = new THREE.Object3D();
  private readonly tinta = new THREE.Color();
  constructor(private readonly cena: THREE.Scene,private readonly altura:Altura) {
    for (const m of Object.values(this.lotes)) this.cena.add(m);
  }
  private peca(tipo:keyof Retorta3d['lotes'],cor:number,x:number,h:number,y:number,rx:number,ry:number,rz:number,sx:number,sy=sx,sz=sx): void {
    let m = this.lotes[tipo];
    if (m.count === m.instanceMatrix.count) {
      const maior = lote(m.geometry,m.material,m.count*2);
      maior.count=m.count;
      maior.instanceMatrix.array.set(m.instanceMatrix.array);
      if (m.instanceColor && maior.instanceColor) maior.instanceColor.array.set(m.instanceColor.array);
      m.removeFromParent();
      m.dispose();
      this.cena.add(maior);
      this.lotes[tipo] = m = maior;
    }
    const o = this.objeto;
    o.position.set(x+0.5,h,y+0.5);
    o.scale.set(sx,sy,sz);
    o.rotation.set(rx,ry,rz,'YXZ');
    o.updateMatrix();
    m.setMatrixAt(m.count,o.matrix);
    m.setColorAt(m.count++,this.tinta.setHex(cor));
  }
  private buraco(u:UltimateAlquimica,tick:number):void {
    const { giro,raio,escala } = faseNucleo(u,tick);
    const h = this.altura(u.x,u.y)+2.4*escala;
    const tom = borda(u);
    // Anel quase frontal, com o disco em outro plano. O hemisfério próximo oculta a parte de trás do disco.
    this.peca('esfera',0x040213,u.x,h,u.y,0,0,0,raio);
    this.peca('horizonte',0xfff4c8,u.x,h,u.y,-Math.PI/6,Math.PI/4,0,raio*1.025);
    this.peca('disco',tom,u.x,h,u.y,1.84,Math.PI/4+0.45,0,raio);
    const n = 6+u.detritos+u.tiros;
    for(let i=0;i<n;i++) {
      const a = (i*2.4+giro)*(1+0.12*(i%3));
      const r = raio*(1.5+0.36*(i%4));
      this.peca('faceta',i<u.detritos?0xb9a586:tom,u.x+Math.cos(a)*r,h+Math.sin(a)*r*0.22,u.y+Math.sin(a)*r,a,2*a,0,
        raio*0.07,raio*0.09,raio*0.19);
    }
  }
  quadro(estado:EstadoJogo):void {
    for (const m of Object.values(this.lotes)) m.count=0;
    const tempo = this.disco.uniforms.tempo;
    if (tempo) tempo.value = estado.tick%7200/17;
    for(const u of estado.ultimatesAlquimicas ?? []) if (eter(u)) this.buraco(u,estado.tick);
    for(const b of estado.bombas ?? []) {
      const [cor,segunda] = cores(b);
      const h=this.altura(b.x,b.y)+alturaBomba(b,estado.tick);
      const giro=estado.tick < b.chegada ? (estado.tick-b.desdeTick)/5 : 0;
      const r=b.fragmento?0.13:0.2;
      this.peca(b.fragmento?'faceta':'frasco',cor,b.x,h,b.y,giro,0,0,r);
      this.peca('lacre',segunda,b.x,h+Math.cos(giro)*r,b.y+Math.sin(giro)*r,giro,0,0,r);
      if (!b.presa && !b.fixada && b.captura===undefined && Math.hypot(b.vx,b.vy)>0.02) {
        this.peca('rastro',segunda,b.x-1.4*b.vx,h,b.y-1.4*b.vy,Math.PI/2,Math.atan2(-b.vx,-b.vy),0,r*0.56,0.64,r*0.56);
      }
    }
    for (const r of estado.residuos ?? []) {
      const [cor,segunda]=cores(r);
      const h=this.altura(r.x,r.y)+0.043;
      this.peca('mancha',cor,r.x,h,r.y,-Math.PI/2,0,0,r.raio);
      if (r.b) this.peca('mancha',segunda,r.x,h+0.006,r.y,-Math.PI/2,0,0,r.raio*0.64);
    }
    for(const m of Object.values(this.lotes)) {
      m.visible=m.count>0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate=true;
      if (m.instanceColor) m.instanceColor.needsUpdate=true;
    }
  }
  destruir():void {
    for(const m of Object.values(this.lotes)) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); }
    for(const material of [this.chao,this.brilhante,this.metal,this.disco]) material.dispose();
  }
}
