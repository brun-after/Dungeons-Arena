import * as T from 'three';
import { tecidos } from './skin-guia-tecidos';
import type { PedidoVivo } from './classes-vivas';

// Em metros, no espaço local do mago. A posição da raiz no palco é a vaga
// no atlas e não tem relação com o deslocamento do jogador pelo mapa.
const COL = 23, LIN = 27, N = COL*LIN, DT = 1/60;
const { clamp } = T.MathUtils;
const vetor = () => new T.Vector3();
const pontos = () => Array.from({length:N},vetor);
const indice = (i: number,j: number) => j*COL+i;
const faixa = (i: number) => 2*i/(COL-1)-1;
const costura = (x: number) => .024*Math.cos(4*Math.PI*x);
const queda = (v: number,x: number) => (1.167+.062*x**4)*v;
const largura = (v: number) => .185+.222*v;
const molde = pontos();
for (const [k,p] of molde.entries()) {
  const x=faixa(k%COL), v=Math.floor(k/COL)/(LIN-1);
  p.set(x*largura(v),-queda(v,x),costura(x)*(.52+.68*v));
}

// Ligações estruturais (urdume e trama), diagonais contra cisalhamento e
// ligações de segundo vizinho, mais flexíveis, para limitar as dobras.
const fios: {a:number;b:number;resto:number;rigidez:number}[]=[];
for (let j=0;j<LIN;j++) for(let i=0;i<COL;i++) {
  const a=indice(i,j);
  for (const [di,dj,rigidez] of [[0,1,1],[1,0,.89],[1,1,.48],[-1,1,.48],[0,2,.38],[2,0,.23]] as const) {
    if (i+di<0 || i+di>=COL || j+dj>=LIN || j+dj===0) continue;
    const b=indice(i+di,j+dj);
    fios.push({a,b,resto:(molde[a] as T.Vector3).distanceTo(molde[b] as T.Vector3),rigidez});
  }
}

/** Limite traseiro de uma cápsula no ponto (x,y). Projetar sempre para o
 * lado das costas evita que um joelho que dá um salto entre poses empurre
 * a capa para a frente do corpo. */
export class CapsulaGuia {
  readonly inicio=vetor();
  readonly eixo=vetor();
  private xy=0;
  private inclinacao=0;
  private x0=0; private x1=0; private y0=0; private y1=0;
  constructor(readonly raio:number) {}

  mover(a:T.Vector3,b:T.Vector3) {
    this.inicio.copy(a);
    const d=this.eixo.subVectors(b,a);
    this.xy=d.x*d.x+d.y*d.y;
    this.inclinacao=this.xy>1e-12 ? d.z/Math.sqrt(this.xy*d.lengthSq()) : 0;
    this.x0=Math.min(a.x,b.x)-this.raio; this.x1=Math.max(a.x,b.x)+this.raio;
    this.y0=Math.min(a.y,b.y)-this.raio; this.y1=Math.max(a.y,b.y)+this.raio;
  }

  limite(x:number,y:number) {
    if (x<this.x0 || x>this.x1 || y<this.y0 || y>this.y1) return Infinity;
    const a=this.inicio,d=this.eixo, px=x-a.x, py=y-a.y;
    let t=d.z<0?1:0;
    if (this.xy>1e-12) {
      const centro=(px*d.x+py*d.y)/this.xy;
      const h2=this.raio*this.raio-(px-centro*d.x)**2-(py-centro*d.y)**2;
      if (h2<0) return Infinity;
      t=clamp(centro-this.inclinacao*Math.sqrt(h2),0,1);
    }
    const r2=this.raio*this.raio-(px-t*d.x)**2-(py-t*d.y)**2;
    return r2<0 ? Infinity : a.z+d.z*t-Math.sqrt(r2);
  }
}

const volumes = [
  ['neck_01','spine_03',.18],['spine_03','spine_01',.20],
  ['spine_03','spine_03',.218],
  // A fivela, o cinto e a bainha rígida da casaca ultrapassam a bacia.
  ['spine_01','pelvis',.221],['thigh_l','thigh_r',.164],
  ['upperarm_r','upperarm_l',.122],
  ...['l','r'].flatMap(l=>[
    ['upperarm_'+l,'lowerarm_'+l,.09],['lowerarm_'+l,'hand_'+l,.077],
    ['thigh_'+l,'calf_'+l,.122],['calf_'+l,'calf_'+l,.133],
    ['calf_'+l,'foot_'+l,.119],['foot_'+l,'ball_'+l,.137],
  ] as const),
] as const;

function painel() {
  const geo=new T.BufferGeometry();
  const uv:number[]=[], indices:number[]=[];
  for(let lado=0;lado<2;lado++) for(let j=0;j<LIN;j++) for(let i=0;i<COL;i++) {
    const k=indice(i,j)+lado*N;
    uv.push(i/(COL-1),(1-lado)*.5+.001+.498*(1-j/(LIN-1)));
    if (!i || !j) continue;
    if (!lado) indices.push(k-COL-1,k-COL,k, k-COL-1,k,k-1);
    else indices.push(k-COL-1,k,k-COL, k-COL-1,k-1,k);
  }
  geo.setIndex(indices);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  for(const nome of ['position','normal']) {
    geo.setAttribute(nome,new T.BufferAttribute(new Float32Array(6*N),3).setUsage(T.DynamicDrawUsage));
  }
  return geo;
}

export class CapaGuia {
  readonly pontos=pontos();
  private readonly anteriores=pontos();
  private readonly fixos=Array.from({length:COL},vetor);
  private readonly inversa=new T.Matrix4();
  private readonly ossos=new Map<string,{osso:T.Bone;p:T.Vector3}>();
  private readonly colisores: {a:T.Vector3;b:T.Vector3;forma:CapsulaGuia}[];
  private readonly eixoX=vetor();
  private readonly eixoZ=vetor();
  private readonly de=vetor();
  private readonly ate=vetor();
  private readonly ombro=vetor();
  private readonly lateral=vetor();
  private readonly costas=vetor();
  private readonly vertical=vetor();
  private readonly anterior=vetor();
  private readonly velocidade=vetor();
  private readonly deslocamento=vetor();
  private tempo=-1;
  private acumulado=0;
  private giro=0;
  private giroPendente=0;
  private anguloDoTronco=0;
  readonly geometria=painel();

  constructor(private readonly raiz:T.Object3D, esqueleto:T.Skeleton) {
    const posicao=(nome:string)=>{
      const guardado=this.ossos.get(nome);
      if (guardado) return guardado.p;
      const osso=esqueleto.getBoneByName(nome);
      if (!osso) throw new Error('Osso ausente na capa do Guia: '+nome);
      const p=vetor();
      this.ossos.set(nome,{osso,p});
      return p;
    };
    this.colisores=volumes.map(([a,b,r])=>({a:posicao(a),b:posicao(b),forma:new CapsulaGuia(r)}));
  }

  private noTronco(destino:T.Vector3,p:T.Vector3) {
    return destino.set(p.dot(this.eixoX),p.y,p.dot(this.eixoZ));
  }

  private pose() {
    this.raiz.updateWorldMatrix(true,true);
    this.inversa.copy(this.raiz.matrixWorld).invert();
    for(const {osso,p} of this.ossos.values()) p.setFromMatrixPosition(osso.matrixWorld).applyMatrix4(this.inversa);
    const osso=(nome:string)=>(this.ossos.get(nome) as {p:T.Vector3}).p;
    const l=osso('upperarm_l'), r=osso('upperarm_r');
    this.vertical.subVectors(osso('neck_01'),osso('spine_03')).normalize();
    this.lateral.subVectors(l,r).normalize();
    this.costas.crossVectors(this.vertical,this.lateral).normalize();
    this.lateral.crossVectors(this.costas,this.vertical).normalize();
    // Um só sentido de saída para todos os contatos, mesmo quando o tronco
    // gira contra as pernas. A gravidade continua vertical se o mago se curva.
    this.eixoX.set(this.lateral.x,0,this.lateral.z);
    if (this.eixoX.lengthSq()<1e-6) this.eixoX.set(Math.cos(this.anguloDoTronco),0,-Math.sin(this.anguloDoTronco));
    this.eixoX.normalize();
    this.eixoZ.set(-this.eixoX.z,0,this.eixoX.x);
    for(const {a,b,forma} of this.colisores) forma.mover(this.noTronco(this.de,a),this.noTronco(this.ate,b));
    this.ombro.lerpVectors(l,r,.5).addScaledVector(this.vertical,.028);
    for(const [i,p] of this.fixos.entries()) {
      const x=faixa(i);
      p.copy(this.ombro).addScaledVector(this.lateral,.185*x)
        .addScaledVector(this.costas,.145-.064*x*x-.012*Math.cos(4*Math.PI*x));
    }
  }

  private limite(x:number,y:number) {
    let z=Infinity;
    for(const {forma} of this.colisores) z=Math.min(z,forma.limite(x,y));
    return z;
  }

  private colidir() {
    for(let k=COL;k<N;k++) {
      const p=this.pontos[k] as T.Vector3;
      const ant=this.anteriores[k] as T.Vector3;
      if (p.y<.018) p.y=ant.y=.018;
      const local=this.noTronco(this.de,p);
      const d=this.limite(local.x,local.y)-local.z;
      if (d>=0) continue;
      // Contato inelástico. Não transformar a correção de penetração em impulso.
      p.addScaledVector(this.eixoZ,d);
      ant.addScaledVector(this.eixoZ,d).lerp(p,.18);
    }
  }

  private relaxar() {
    for(let it=0;it<5;it++) {
      for(let n=0;n<fios.length;n++) {
        const f=fios[it%2 ? fios.length-1-n : n] as typeof fios[number];
        const a=this.pontos[f.a] as T.Vector3,b=this.pontos[f.b] as T.Vector3;
        const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
        const d=Math.sqrt(x*x+y*y+z*z);
        if(d<1e-8) continue;
        const escala=(1-f.resto/d)*f.rigidez*(f.a<COL?1:.5);
        if(f.a>=COL) { a.x+=x*escala; a.y+=y*escala; a.z+=z*escala; }
        b.x-=x*escala; b.y-=y*escala; b.z-=z*escala;
      }
      // Resistência transversal das pregas. Sem ela as bordas podem dobrar
      // para dentro e ficar enroladas uma na outra após um giro completo.
      if (it===3) {
        for(let j=1;j<LIN;j++) {
          const larguraMinima=largura(j/(LIN-1))*1.52;
          for(let i=0;i<Math.floor(COL/2);i++) {
            const a=this.pontos[indice(i,j)] as T.Vector3;
            const b=this.pontos[indice(COL-1-i,j)] as T.Vector3;
            const falta=larguraMinima*(-faixa(i))-this.de.subVectors(b,a).dot(this.lateral);
            if (falta>0) { a.addScaledVector(this.lateral,-.014*falta); b.addScaledVector(this.lateral,.014*falta); }
          }
        }
      }
      if (it===1 || it===4) this.colidir();
    }
  }

  private passo(giro:number,arrastoX:number,arrastoZ:number) {
    const sen=Math.sin(giro),cos=Math.cos(giro);
    for(let k=COL;k<N;k++) {
      const p=this.pontos[k] as T.Vector3, ant=this.anteriores[k] as T.Vector3;
      const x=p.x, y=p.y, z=p.z;
      const vx=clamp((x-ant.x)*.953,-.073,.073);
      const vy=clamp((y-ant.y)*.953,-.073,.073);
      const vz=clamp((z-ant.z)*.953,-.073,.073);
      // Inércia no referencial que gira com o personagem. O ar atua no pano
      // livre e cessa ao parar. A gravidade permanece em todas as poses.
      ant.set(x*cos-z*sen,y,z*cos+x*sen);
      p.set(ant.x+vx*cos-vz*sen+arrastoX, y+vy-9.81*DT*DT, ant.z+vz*cos+vx*sen+arrastoZ);
    }
    this.relaxar();
  }

  private iniciar() {
    for (let k=0;k<N;k++) {
      const p=this.pontos[k] as T.Vector3, m=molde[k] as T.Vector3;
      const v=Math.floor(k/COL)/(LIN-1);
      p.copy(this.fixos[k%COL] as T.Vector3).addScaledVector(this.lateral,m.x*v*.222/largura(v));
      p.y+=m.y;
      p.z+=m.z*.45*v-.05*Math.min(1,v*4);
      (this.anteriores[k] as T.Vector3).copy(p);
    }
    this.velocidade.set(0,0,0);
    this.acumulado=0;
    this.giroPendente=0;
    this.colidir();
    for(let i=0;i<12;i++) this.passo(0,0,0);
  }

  atualizar(agora:number,giro:number,movimento:PedidoVivo['movimentoGuia']) {
    this.pose();
    const tronco=Math.atan2(this.eixoZ.x,this.eixoZ.z);
    const dt=(agora-this.tempo)/1000;
    const x=movimento?.x ?? 0, z=movimento?.y ?? 0;
    const dx=x-this.anterior.x,dz=z-this.anterior.z;
    if (this.tempo<0 || dt<0 || dt>.22 || dx*dx+dz*dz>2.25) {
      this.iniciar();
    } else {
      this.acumulado+=dt;
      const passos=Math.min(6,Math.floor(this.acumulado/DT));
      this.acumulado=Math.min(DT,this.acumulado-passos*DT);
      const delta=Math.atan2(Math.sin(giro-this.giro),Math.cos(giro-this.giro));
      this.giroPendente+=clamp(delta,-dt*5,dt*5)*.52;
      const torcao=Math.atan2(Math.sin(tronco-this.anguloDoTronco),Math.cos(tronco-this.anguloDoTronco));
      // A costura transmite parte da rotação dos ombros ao tecido. Um golpe
      // muito rápido carrega mais pano para evitar que a dobra vire do avesso.
      this.giroPendente-=clamp(torcao,-.48,.48)*clamp(Math.abs(torcao)*3,.45,1);
      if(dt>0) {
        const escala=1/Math.max(dt*this.raiz.scale.y,.001);
        this.velocidade.lerp(this.deslocamento.set(dx*escala,0,dz*escala).clampLength(0,6),1-Math.exp(-14*dt));
      }
      const {x:vx,z:vz}=this.velocidade;
      const ar=.74*DT*DT;
      const ax=-(vx*Math.cos(giro)-vz*Math.sin(giro))*ar;
      const az=-(vx*Math.sin(giro)+vz*Math.cos(giro))*ar;
      for(let j=0;j<passos;j++) {
        for(const [i,p] of this.fixos.entries()) (this.pontos[i] as T.Vector3).lerp(p,1/(passos-j));
        this.passo(this.giroPendente/passos,ax,az);
      }
      if (passos) this.giroPendente=0;
      if (!passos) {
        for(const [i,p] of this.fixos.entries()) (this.pontos[i] as T.Vector3).copy(p);
        this.colidir();
      }
    }
    this.anterior.set(x,0,z);
    this.tempo=agora;
    this.giro=giro;
    this.anguloDoTronco=tronco;
    const pos=this.geometria.getAttribute('position');
    for (let k=0;k<N;k++) {
      const p=this.pontos[k] as T.Vector3;
      pos.setXYZ(k,p.x,p.y,p.z);
      pos.setXYZ(k+N,p.x,p.y,p.z);
    }
    pos.needsUpdate=true;
    this.geometria.computeVertexNormals();
  }
}

export function montarCapaGuia(raiz:T.Object3D, esqueleto:T.Skeleton) {
  const fisica=new CapaGuia(raiz,esqueleto);
  // O GLB reserva uma faixa para as duas faces da capa. Só o painel simulado
  // usa essa faixa, com a mesma divisão vertical que a tintura do tomo espera.
  const corpo=raiz.getObjectByName('CorpoGuia');
  const inicio: unknown=corpo?.userData.inicioCapa;
  const mapa=corpo instanceof T.Mesh && corpo.material instanceof T.MeshStandardMaterial ? corpo.material.map : null;
  let material: T.MeshStandardMaterial;
  if (mapa && typeof inicio==='number') {
    const uv=fisica.geometria.getAttribute('uv');
    const margem=.004*(1-inicio);
    for (let i=0;i<uv.count;i++) uv.setX(i,inicio+margem+uv.getX(i)*(1-inicio-2*margem));
    material=new T.MeshStandardMaterial({name:'capa',map:mapa,roughness:.75,metalness:0,
      emissiveMap:mapa,emissive:0xffffff,emissiveIntensity:.045});
  } else material=tecidos().capa.clone();
  material.side=T.FrontSide;
  material.addEventListener('dispose',()=>{ fisica.geometria.dispose(); });
  const malha=new T.Mesh(fisica.geometria,material);
  malha.name='Capa forrada';
  malha.frustumCulled=false;
  return {malha,fisica};
}
