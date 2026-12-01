import * as T from 'three';
import { escudosEAljavas } from './escudos-e-aljavas';
import { Kit } from './armas3d';
import type { VarianteDeInstrumento } from '../../data/instrumentos';

type Ponto = [number, number, number];
const volta = Math.PI*2;
function tubo(pai: T.Object3D, pontos: Ponto[], raio: number, mat: T.Material) {
  const curva = new T.CatmullRomCurve3(pontos.map(p => new T.Vector3(...p)));
  const malha = new T.Mesh(new T.TubeGeometry(curva,16,raio,7,false),mat);
  pai.add(malha);
  return malha;
}
function grupo(pai: T.Object3D, nome: string, x=0,y=0,z=0) {
  const g = new T.Group();
  g.name=nome;
  g.position.set(x,y,z);
  pai.add(g);
  return g;
}
function disco(k: Kit, raio: number, y: number, mat: T.Material) {
  k.curva(raio,volta,0.004,mat,0,y,0).rotation.x=Math.PI/2;
}

function diapasao(k: Kit) {
  const liga=k.aco(), ouro=k.enfeite(), gelo=k.brilho(0x64e4fa,0.9);
  k.cabo(-0.065,0.028,0.015);
  k.curva(0.026,Math.PI,0.010,ouro,0,-0.065,Math.PI);
  for (const lado of [-1,1]) {
    const braco=grupo(k.g,'haste'+String(lado));
    const lamina=k.perfil([[0,0.022],[0.063,0.075],[0.086,0.208],[0.066,0.239],[0.043,0.093],[0.004,0.061]],0.018,liga);
    const esmalte=k.perfil([[0.049,0.089],[0.064,0.126],[0.070,0.192],[0.062,0.175]],0.003,gelo,0.014);
    braco.add(lamina,esmalte);
    braco.scale.x=lado;
  }
  const cristal=k.add(new T.Mesh(new T.OctahedronGeometry(0.042),gelo),0,0.13);
  cristal.scale.set(0.62,1.25,0.65);
  cristal.name='ressonador';
}
function ampulheta(k: Kit) {
  const ouro=k.enfeite(), sombra=k.mat(0x322848), areia=k.brilho(0xffc66f,0.9);
  const vidro=k.mat(0x8abfcf,{transparent:true,opacity:0.32,roughness:0.13,depthWrite:false});
  const miolo=grupo(k.g,'relogio',0,0.103);
  for (const lado of [-1,1]) {
    const copo=new T.Mesh(new T.LatheGeometry([new T.Vector2(0.009,0),new T.Vector2(0.011,0.018),new T.Vector2(0.051,0.065),new T.Vector2(0.048,0.08)],24),vidro);
    copo.rotation.z=lado<0?Math.PI:0;
    miolo.add(copo);
    const prato=new T.Mesh(new T.CylinderGeometry(0.062,0.058,0.014,8),ouro);
    prato.position.y=lado*0.087;
    miolo.add(prato);
    const monte=new T.Mesh(new T.ConeGeometry(0.033,0.03,16),areia);
    monte.position.y=lado*0.056;
    miolo.add(monte);
  }
  const fio=new T.Mesh(new T.CylinderGeometry(0.003,0.003,0.102,6),areia);
  miolo.add(fio);
  for(const lado of [-1,1]) {
    tubo(k.g,[[0,-0.035,0],[lado*0.092,0.025,0],[lado*0.077,0.106,0],[lado*0.082,0.149,0]],0.009,ouro);
    k.bola(0.015,sombra,lado*0.073,0.105);
  }
  k.cabo(-0.085,-0.03,0.014);
}
function turibulo(k: Kit) {
  const bronze=k.enfeite(), patina=k.mat(0x495c48,{metalness:0.46}), brasa=k.brilho(0xa9d968,1.1);
  k.curva(0.033,volta,0.006,bronze,0,0.011,0);
  const vaso=grupo(k.g,'pendulo',0,-0.014);
  for(let i=0;i<3;i++) {
    const a=i*volta/3;
    const x=Math.cos(a)*0.063,z=Math.sin(a)*0.063;
    for(let elo=0;elo<7;elo++){
      const t=(elo+0.5)/7;
      const corrente=new T.Mesh(new T.TorusGeometry(0.011,0.0025,5,10),bronze);
      corrente.position.set(x*t,-0.125*t,z*t);
      corrente.rotation.y=a+(elo%2)*1.05;
      vaso.add(corrente);
    }
  }
  const bacia=k.cil(0.024,-0.195,-0.133,patina,0,0,0.070);
  const aro=k.cil(0.072,-0.142,-0.126,bronze);
  vaso.add(bacia,aro);
  for(let i=0;i<8;i++){
    const a=i*volta/8;
    tubo(vaso,[[Math.cos(a)*0.062,-0.13,Math.sin(a)*0.062],[Math.cos(a)*0.044,-0.105,Math.sin(a)*0.044],[0,-0.098,0]],0.0045,bronze);
  }
  vaso.add(k.bola(0.037,brasa,0,-0.123));
  for(let i=0;i<3;i++) {
    const f=grupo(vaso,'fumaca'+String(i));
    f.visible=false;
    tubo(f,[[0,0,0],[0.013,0.017,0.004],[-0.004,0.036,0.01],[0.007,0.05,0]],0.003,brasa);
    f.position.set((i-1)*0.016,-0.106,0);
  }
}
function regente(k: Kit) {
  const osso=k.mat(0xe5d3b4), ferro=k.aco(0x564756), rubi=k.brilho(0xe35865,0.82);
  k.caixa(0.22,0.016,0.02,ferro,0,0);
  k.caixa(0.016,0.016,0.12,ferro,0,0);
  const boneco=grupo(k.g,'marionete');
  for (const x of [-0.10, 0.10]) k.cil(0.012,-0.009,0.009,k.enfeite(),x);
  const cranio=k.bola(0.030,osso,0,-0.079);
  cranio.scale.set(0.89,0.97,0.81);
  boneco.add(cranio,k.caixa(0.029,0.016,0.028,osso,0,-0.105,0.004));
  for(const lado of [-1,1]){
    tubo(boneco,[[lado*0.095,-0.006,0],[lado*0.086,-0.068,0],[lado*0.080,-0.102,0]],0.0025,rubi);
    tubo(boneco,[[lado*0.03,-0.12,0],[lado*0.052,-0.146,0],[lado*0.080,-0.104,0]],0.007,osso);
    tubo(boneco,[[lado*0.016,-0.183,0],[lado*0.03,-0.215,0.007],[lado*0.027,-0.252,0]],0.008,osso);
    for(let j=0;j<3;j++) tubo(boneco,[[0,-0.123-j*0.013,0],[lado*(0.041-j*0.006),-0.133-j*0.013,0],[lado*0.008,-0.144-j*0.012,0.014]],0.0045,osso);
    boneco.add(k.bola(0.009,ferro,lado*0.011,-0.083,0.021));
    boneco.add(k.bola(0.0035,rubi,lado*0.011,-0.082,0.029));
    boneco.add(k.caixa(0.016,0.009,0.025,osso,lado*0.027,-0.250,0.006));
  }
  boneco.add(k.cil(0.007,-0.182,-0.112,ferro),k.caixa(0.044,0.018,0.025,osso,0,-0.181));
}
function laco(k: Kit) {
  const corda=k.mat(0xb99365), couro=k.mat(0x754a34), cobre=k.enfeite(), pedra=k.aco(0x697981);
  k.curva(0.029,volta,0.006,couro,0,0.015,0);
  for(let i=0;i<3;i++){
    const fio=grupo(k.g,'ramal'+String(i));
    const x=(i-1)*0.073,y=-0.145-(i===1?0.055:0);
    tubo(fio,[[0,0,0],[x*0.36,-0.072,0.014],[x,y,0]],0.004,corda);
    const peso=k.bola(0.031,pedra,x,y-0.018);
    peso.scale.y=1.22;
    const cinta=k.curva(0.031,volta,0.0045,cobre,x,y-0.018,0);
    cinta.rotation.x=Math.PI/2;
    fio.add(peso,cinta);
  }
}
function trompa(k: Kit) {
  const marfim=k.mat(0xe1c89a), ouro=k.enfeite(), couro=k.mat(0x78452e), interior=k.mat(0x493424);
  // Sino oco: as secções crescem ao longo da curva, inclusive a parede interna do bocal.
  const secao=new T.LatheGeometry([new T.Vector2(0.012,0),new T.Vector2(0.013,0.025),new T.Vector2(0.026,0.085),new T.Vector2(0.046,0.145),new T.Vector2(0.071,0.191),new T.Vector2(0.064,0.191),new T.Vector2(0.034,0.14),new T.Vector2(0.012,0.075)],32);
  const pos=secao.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i), t=y/0.191, a=t*1.65, x=pos.getX(i);
    pos.setXYZ(i,0.14*(1-Math.cos(a))+x*Math.cos(a),0.14*Math.sin(a)-x*Math.sin(a),pos.getZ(i));
  }
  secao.computeVertexNormals();
  const corpo=k.add(new T.Mesh(secao,marfim));
  corpo.rotation.z=-0.18;
  const campana=grupo(k.g,'campana',0.169,0.107);
  campana.rotation.z=-1.83;
  const aro=k.curva(0.069,volta,0.006,ouro,0,0,0);
  aro.rotation.x=Math.PI/2;
  campana.add(aro);
  campana.add(k.cil(0.04,-0.030,-0.028,interior));
  disco(k,0.014,0.009,ouro);
  tubo(k.g,[[0,0.02,0],[0.01,-0.048,0.014],[0.09,-0.032,0.015],[0.13,0.073,0]],0.005,couro);
  for(let i=0;i<3;i++){
    const onda=k.curva(0.062,volta*0.79,0.0028,k.brilho(0xf5d076,0.75),0,0,0);
    onda.name='som'+String(i);
    onda.rotation.x=Math.PI/2;
    onda.visible=false;
    campana.add(onda);
  }
}

const construtores = {...escudosEAljavas, diapasao_de_geada:diapasao, ampulheta_da_imobilidade:ampulheta, turibulo_de_cicuta:turibulo, regente_do_ossuario:regente, laco_das_tres_luas:laco, trompa_da_alvorada:trompa};
export function construirReliquia(id: VarianteDeInstrumento): T.Group {
  const k=new Kit(['paves_do_campanario','aljava_do_eclipse','ampulheta_da_imobilidade','regente_do_ossuario','trompa_da_alvorada'].includes(id)?4:3,0xc3a768);
  construtores[id](k);
  k.g.userData.variante=id;
  return k.g;
}
