import * as T from 'three';
import { tomoDeApoio } from '../../data/instrumentos';
import { TOMOS } from '../equipamento-3d';
import { sorteio } from './sombrio-base';
import { pintar } from './skin-guia-tecidos';
import type { PedidoVivo } from './classes-vivas';
import { montarCapaGuia } from './capa-guia';

export const DURACAO_TOMO = 3000;
const DURACAO_BRASAS = 690;

export function portaTomo(p: PedidoVivo): boolean {
  return TOMOS.has(p.arma?.modelo ?? '') || TOMOS.has(p.secundaria?.modelo ?? '')
    || tomoDeApoio(p.desenhos?.arma_secundaria,p.secundaria?.modelo);
}

export function faseDoTomo(ms: number) {
  return { aberto: ms < DURACAO_TOMO, brasas: (ms - DURACAO_TOMO) / DURACAO_BRASAS };
}

// A tintura usa o material clonado para este ator, nunca a textura
// compartilhada. A metade inferior do mapa UV é o forro. A trama e os bordados permanecem.
function tingirCapa(capa: T.Material, cor: T.Color) {
  capa.customProgramCacheKey = () => 'capa-guia';
  capa.onBeforeCompile = (shader) => {
    shader.uniforms.uGuia = {value:cor};
    shader.fragmentShader = 'uniform vec3 uGuia;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (uGuia.r >= 0.) {
        float forro = 1. - step(.5, vMapUv.y);
        float tecido = 1. - smoothstep(.054, .12, diffuseColor.g);
        float luz = mix(dot(diffuseColor.rgb, vec3(.31,.47,.22))*7.5, diffuseColor.r*2.95, forro);
        diffuseColor.rgb = mix(diffuseColor.rgb, luz*(uGuia + vec3(.048)), tecido);
      }
    `);
  };
}

function iluminura(g: CanvasRenderingContext2D) {
  const r = sorteio(715);
  const base = g.createLinearGradient(0,0,1024,0);
  for (const [t,c] of [[0,'#cca05b'],[.19,'#fff1b7'],[.46,'#ffdfa1'],[.5,'#65382a'],[.54,'#ffd799'],[.8,'#fff0c5'],[1,'#bb854a']] as const) base.addColorStop(t,c);
  g.fillStyle=base; g.fillRect(0,0,1024,1024);
  for (const x of [0,512]) {
    g.lineWidth=8; g.strokeStyle='#834731';
    g.strokeRect(x+35,48,442,928);
    g.strokeStyle='#c5873d'; g.lineWidth=4; g.strokeRect(x+49,67,414,890);
    for (let i=0;i<21;i++) {
      if (x && i>4 && i<16) continue;
      for(let j=0;j<18;j++) {
        const px=x+77+20*j, py=120+39*i;
        g.strokeStyle= i%6===0 ? '#ae3523':'#48303b';
        g.lineWidth=4+r()*4;
        g.beginPath();g.moveTo(px,py);g.lineTo(px+6,py-17*r());g.lineTo(px+15,py+9*r());g.stroke();
      }
    }
  }
  g.save();g.translate(768,512);g.scale(1,1.32);
  g.strokeStyle='#763330';g.lineWidth=8;
  for(const raio of [131,153]) {g.beginPath();g.arc(0,0,raio,0,2*Math.PI);g.stroke();}
  g.beginPath();
  for(let i=0;i<9;i++)g.lineTo(130*Math.cos(i*Math.PI*.75),130*Math.sin(i*Math.PI*.75));
  g.stroke();g.restore();
}

// As folhas se arqueiam da lombada até o corte dourado. Cada lado tem espessura
// e o verso acompanha a curvatura da capa rígida.
function volume() {
  const livro = new T.Group();
  const papel = pintar('páginas do Guia',iluminura,.79,0,.4);
  const couro = pintar('encadernação',g=>{
    g.fillStyle='#27192a';g.fillRect(0,0,1024,1024);
    for(const x of [0,512]) {
      g.strokeStyle='#ddb16b';g.lineWidth=16;g.strokeRect(x+22,26,468,972);
      g.lineWidth=5;g.strokeRect(x+48,60,416,904);
      g.save();
      g.translate(x+256,512);
      g.scale(1,1.46);
      for (const raio of [123,147]) {
        g.beginPath(); g.arc(0,0,raio,0,Math.PI*2); g.stroke();
      }
      g.fillStyle='#f4c379';
      g.fill(new Path2D('M0 -222L29 -40L107 0L29 40L0 222L-29 40L-107 0L-29 -40Z'));
      g.fillStyle='#522233';
      g.fill(new Path2D('M0 -85L17 0L0 85L-17 0Z'));
      g.restore();
    }
  },.43,.24);
  const corte = pintar('folhas douradas',g=>{
    for(let i=0;i<1024;i+=4) {
      g.fillStyle=i%12===0?'#935029':'#e3b26e';g.fillRect(0,i,1024,4);
    }
  },.46,.33);
  for (const capa of [false,true]) {
    const geo = new T.BoxGeometry(1,1,1,72,16,2);
    const p = geo.getAttribute('position');
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i), a=Math.abs(2*x);
      const arco = .047*a + (capa ? 0 : .024*(z+.5)*Math.sin(Math.PI*a)**.7);
      p.setXYZ(i,x*(capa ? .485 : .46),y*(capa ? .324 : .304),arco+(capa ? -.032+z*.014 : z*.052));
    }
    geo.computeVertexNormals();
    const mat = capa?couro:papel;
    livro.add(new T.Mesh(geo,[corte,corte,corte,corte,mat,couro]));
  }
  return livro;
}

function fagulhas() {
  const r = sorteio(941), base = new T.OctahedronGeometry(1);
  const pos: number[] = [], dados: number[] = [];
  const p = base.getAttribute('position');
  for(let i=0;i<160;i++) {
    const x=(r()-.5)*.45, y=(r()-.5)*.28, fase=r(), tamanho=.002+r()**2*.012;
    for(let k=0;k<p.count;k++) {
      pos.push(p.getX(k)*tamanho,p.getY(k)*tamanho*1.6,p.getZ(k)*tamanho);
      dados.push(x,y,fase);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('semente',new T.Float32BufferAttribute(dados,3));
  return geo;
}

let modelo: T.Group | undefined, particulas: T.BufferGeometry | undefined;
function criarTomo(cor: T.Color, materiais: T.Material[]) {
  const grupo=new T.Group(), livro=(modelo ??= volume()).clone();
  const fase={value:0};
  const fogo=new T.ShaderMaterial({
    uniforms:{fase,cor:{value:cor}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 semente;
      uniform float fase;
      varying float brilho;
      void main(){
        float t=clamp(fase*(1.+.55*semente.z),0.,1.);
        float a=semente.z*67.+t*4.;
        vec3 p=vec3(semente.xy,.04+abs(semente.x)*.18);
        p+=t*vec3(.15*sin(a)+semente.x*.65,.14+.22*semente.z,.08*cos(a)+.42);
        brilho=(1.-t)*(.8+.2*cos(23.*t+a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position*sqrt(1.-t),1.);
      }`,
    fragmentShader:`
      uniform vec3 cor;
      varying float brilho;
      void main(){
        gl_FragColor=vec4(cor*1.55+vec3(.015),brilho);
        #include <colorspace_fragment>
      }`,
  });
  const brasas=new T.Mesh(particulas ??= fagulhas(),fogo);
  brasas.frustumCulled=false;
  const fio = new T.MeshBasicMaterial({color:cor,transparent:true,depthWrite:false});
  const halo = new T.Mesh(aureola,fio);
  halo.position.z=.025;
  materiais.push(fogo,fio);
  grupo.add(livro,brasas,halo);
  grupo.scale.setScalar(.81);
  grupo.name='tomo-flutuante';
  return {grupo,livro,brasas,halo,fase};
}
const aureola=new T.TorusGeometry(.27,.0035,6,80);
interface Ator {
  raiz: T.Object3D;
  esqueleto: T.Skeleton;
  extras: T.Object3D[];
  panos: T.Material[];
}

export function orientarTomo(rotacao: T.Euler, t: number) {
  // +Z é a face escrita e +Y o topo da página. O topo se afasta do leitor.
  rotacao.set(-Math.PI+1.04+.04*Math.sin(t*2),.09*Math.sin(t),Math.PI+.02);
}

export function vestirGuia(a: Ator,p: PedidoVivo) {
  const cor = new T.Color(-1,-1,-1);
  const {malha,fisica}=montarCapaGuia(a.raiz,a.esqueleto);
  tingirCapa(malha.material,cor);
  a.raiz.add(malha);
  a.extras.push(malha);
  a.panos.push(malha.material);
  const tomo = portaTomo(p) ? criarTomo(cor,a.panos) : null;
  if (tomo) {
    a.raiz.add(tomo.grupo);
    a.extras.push(tomo.grupo);
  }
  return (pedido: PedidoVivo, agora: number, giro: number) => {
    fisica.atualizar(agora,giro,pedido.movimentoGuia);
    const pulso = pedido.estado==='morte' ? undefined : pedido.guia;
    if (pulso) cor.setHex(pulso.cor);
    else cor.setRGB(-1,-1,-1);
    if (!tomo) return;
    const {grupo,livro,brasas,halo,fase}=tomo;
    grupo.visible=!!pulso;
    if (!pulso) return;
    const t=pulso.tempoMs/1000, f=faseDoTomo(pulso.desdeMs);
    grupo.visible=f.brasas<1;
    if (!grupo.visible) return;
    grupo.position.set(.035*Math.sin(t*1.7),1.08+.035*Math.sin(t*3.4),.49);
    orientarTomo(grupo.rotation,t);
    livro.visible=halo.visible=f.aberto;
    halo.material.color.copy(cor);
    halo.material.opacity=.68+.26*Math.sin(t*4);
    brasas.visible=!f.aberto;
    fase.value=f.brasas;
  };
}
