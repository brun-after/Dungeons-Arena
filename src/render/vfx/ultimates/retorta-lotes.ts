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
  for (const [r,h] of [[0.37,0.75],[0.37,0.87],[0.53,0.9],[0.53,1.11],[0.36,1.12],[0.33,1.41],[0,1.41]] as const)
    pontos.push(new THREE.Vector2(r,h));
  return new THREE.LatheGeometry(pontos, f==='cristal'?5:f==='fulminato'?8:14);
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

/** Uma única luz de leitura em espaço da câmera. Continua legível na caverna sem criar luzes por mistura. */
function material(modo: number) {
  const vidro = modo===1 || modo===2 || modo===6;
  return new THREE.ShaderMaterial({
    transparent:vidro, depthWrite:!vidro,
    uniforms:{ tempo:{ value:0 }, modo:{ value:modo } },
    vertexShader:`
      attribute vec3 secundario;
      varying vec3 n, local, a, b;
      void main(){
        a=instanceColor;
        b=secundario;
        local=position;
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        n=normalize(transformedNormal);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n, local, a, b;
      uniform float tempo, modo;
      void main(){
        vec3 normal=normalize(n);
        float borda=1.-abs(normal.z);
        float luz=dot(normal,vec3(-.48,.69,.54))*.5+.5;
        float ponto=max(0.,dot(normal,vec3(-.46,.49,.74)));
        float reflexo=pow(ponto,26.)+pow(max(0.,dot(normal,vec3(.82,-.24,.52))),48.)*.85;
        float brilho=pow(borda,2.);
        float y=local.y;
        float m=sin(y*9.+tempo*3.+local.z*3.);
        vec3 cor=mix(a,b,smoothstep(-.35,.7,y));
        float op=1.;
        if (modo==1.) {
          // O menisco ondula dentro da ampola. A gola de latão e a rolha são sólidas.
          float nivel=y+.085*sin(tempo*5.+local.x*3.)+.08*local.z;
          cor=mix(a,b,smoothstep(-.18,.03,nivel));
          if (nivel>.4) { cor=mix(cor*.25,vec3(.27,.43,.55),.7); op=.32+.62*borda; }
          else cor*=.64+1.1*pow(abs(nivel+.2),1.5);
          if (abs(nivel-.4)<.044) cor+=vec3(.26);
          if (y>.87 || abs(y+.74)<.072 || abs(y-.53)<.044) {
            op=1.;
            cor=y>1.121 ? vec3(.25,.085,.024) : vec3(.87,.42,.095);
          }
          cor=cor*(.14+luz*.72)+reflexo*.9+brilho*.25;
        } else if (modo==2.) {
          // Poças irregulares, com espessura e reflexo da película.
          float vinco=sin(local.z*9.+m+local.x*4.-tempo*1.8);
          cor=mix(a,b,.5+.36*vinco)*(.10+.35*luz)+reflexo*.28+brilho*.22;
          op=.59+.26*brilho;
        } else if (modo==6.) {
          vec2 q=vec2(local.x-local.z,local.x+local.z)*.707107;
          float raio=length(q);
          float ang=atan(q.y,q.x)-tempo*4./raio;
          float textura=.48*sin(42.*raio+3.*ang)+.31*sin(77.*raio-2.*ang)+.21*cos(14.*raio+ang);
          float quente=pow(max(0.,1.-abs(raio-1.2)*3.),1.5);
          cor=mix(mix(a,b,.6+textura*.34),vec3(1.,.72,.32),quente)*(.48+.43*textura+quente);
          op=(.88+.25*textura)*smoothstep(.93,1.08,raio)*(1.-smoothstep(1.31,1.97,raio));
        } else if (modo==3.) {
          float r=length(normal.xy);
          float lume=smoothstep(.82,1.,r);
          float fio=sin(atan(normal.y,normal.x)*5.+tempo*4.+r*42.);
          cor=vec3(.003,.001,.009)+mix(a,b,.45+.45*fio)*(.18*lume+pow(lume,5.)*1.7);
          cor+=vec3(.85,.55,.33)*smoothstep(.979,.998,r);
        } else if (modo==4.) {
          cor=cor*(.48+.54*luz)+.22*brilho+.19*reflexo;
        } else if (modo==5.) {
          cor=cor*(.15+.98*luz*luz)+reflexo*.88+.14*brilho;
        } else {
          cor=cor*(.09+.58*luz)+reflexo*.72+.14*brilho;
        }
        gl_FragColor=vec4(cor,op);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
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

const vertical = new THREE.Vector3(0,1,0);
export class LotesAlquimicos {
  private readonly opaco=material(0);
  private readonly vidro=material(1);
  private readonly filme=material(2);
  private readonly sombra=material(3);
  private readonly lume=material(4);
  private readonly metal=material(5);
  private readonly plasma=material(6);
  private readonly materiais=[this.plasma,this.opaco,this.vidro,this.filme,this.sombra,this.lume,this.metal];
  private readonly lotes={
    eter:lote(frasco('eter'),this.vidro,32),
    resina:lote(frasco('resina'),this.vidro,32),
    fulminato:lote(frasco('fulminato'),this.vidro,32),
    mercurio:lote(frasco('mercurio'),this.vidro,32),
    cristal:lote(frasco('cristal'),this.vidro,32),
    oleo:lote(frasco('oleo'),this.vidro,32),
    enxofre:lote(frasco('enxofre'),this.vidro,32),
    gota:lote(new THREE.SphereGeometry(1,10,7),this.opaco,384),
    liquido:lote(new THREE.SphereGeometry(1,12,6),this.filme,192),
    caco:lote(new THREE.OctahedronGeometry(),this.opaco,480),
    pedra:lote(new THREE.DodecahedronGeometry(),this.metal,168),
    brilho:lote(new THREE.IcosahedronGeometry(1,0),this.lume,512),
    haste:lote(new THREE.CylinderGeometry(1,1,1,6),this.opaco,440),
    fita:lote(new THREE.CylinderGeometry(.96,1,1,5),this.lume,1400),
    faisca:lote(new THREE.ConeGeometry(1,1,5),this.lume,256),
    plasma:lote(plasma(),this.plasma,8),
    nucleo:lote(new THREE.SphereGeometry(1,40,24),this.sombra,12),
  };
  private readonly grupos=Object.entries(this.lotes);
  private readonly objeto=new THREE.Object3D();
  private readonly tinta=new THREE.Color();
  private readonly vetor=new THREE.Vector3();

  constructor(cena: THREE.Scene, readonly altura: Altura) {
    for (const [nome,{mesh}] of this.grupos) {
      mesh.name='retorta-'+nome;
      mesh.visible=false;
      cena.add(mesh);
    }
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
  finalizar() {
    for (const [, {mesh,cores}] of this.grupos) {
      mesh.visible=mesh.count>0;
      if (!mesh.visible) continue;
      for (const atributo of [mesh.instanceMatrix,mesh.instanceColor,cores]) if (atributo) {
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
